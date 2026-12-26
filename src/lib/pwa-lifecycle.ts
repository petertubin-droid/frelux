/**
 * Installed-app lifecycle around the offline worker (/app-sw.js):
 *  - asks it to save every calculator for offline use (installed app only,
 *    never on Data Saver or with no connection), and
 *  - offers a "Reload" notice when a newly published version takes over an
 *    open page, so a long-lived app window does not keep running old code.
 */
import { isInstalledApp } from "@/lib/app-mode";

export interface WarmConditions {
  installed: boolean;
  online: boolean;
  saveData: boolean;
}

/** Pre-saving downloads several MB, so only the installed app does it. */
export function shouldWarmOffline({ installed, online, saveData }: WarmConditions): boolean {
  return installed && online && !saveData;
}

function currentConditions(): WarmConditions {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return {
    installed: isInstalledApp(),
    online: navigator.onLine !== false,
    saveData: Boolean(connection?.saveData),
  };
}

/** Posts WARM_OFFLINE to the active worker; resolves with what it saved. */
export function requestOfflineBundle(
  worker: ServiceWorker | null | undefined,
  conditions: WarmConditions = currentConditions(),
): Promise<{ saved: number; total: number } | null> {
  if (!worker || !shouldWarmOffline(conditions)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => {
      const data = event.data as { type?: string; saved?: number; total?: number };
      resolve(data?.type === "OFFLINE_READY" ? { saved: data.saved ?? 0, total: data.total ?? 0 } : null);
    };
    worker.postMessage({ type: "WARM_OFFLINE" }, [channel.port2]);
  });
}

/**
 * Shows "update ready, reload" when a new worker takes control of a page that
 * already had one. The first install (no previous controller) shows nothing.
 */
export function watchForUpdates(
  container: ServiceWorkerContainer,
  notify: () => void,
): () => void {
  let hadController = Boolean(container.controller);
  let shown = false;
  const onChange = () => {
    if (hadController && !shown) {
      shown = true;
      notify();
    }
    hadController = true;
  };
  container.addEventListener("controllerchange", onChange);
  return () => container.removeEventListener("controllerchange", onChange);
}

export function showUpdateNotice(): void {
  void import("sonner").then(({ toast }) =>
    toast("A new version of FRELUX is ready", {
      description: "Reload to use it. Your saved work stays on this device.",
      duration: Infinity,
      action: { label: "Reload", onClick: () => window.location.reload() },
    }),
  );
}

/** Wires both behaviours to the registered offline worker. */
export function startPwaLifecycle(registration: ServiceWorkerRegistration): void {
  watchForUpdates(navigator.serviceWorker, showUpdateNotice);
  const warm = () => {
    void navigator.serviceWorker.ready.then((reg) => requestOfflineBundle(reg.active ?? registration.active));
  };
  warm();
  window.addEventListener("online", warm);
}
