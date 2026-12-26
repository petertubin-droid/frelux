import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { requestOfflineBundle, shouldWarmOffline, watchForUpdates } from "./pwa-lifecycle";

const template = readFileSync("public/sw-template.js", "utf8");

describe("offline pre-saving", () => {
  it("only runs in the installed app, online, without Data Saver", () => {
    expect(shouldWarmOffline({ installed: true, online: true, saveData: false })).toBe(true);
    expect(shouldWarmOffline({ installed: false, online: true, saveData: false })).toBe(false);
    expect(shouldWarmOffline({ installed: true, online: false, saveData: false })).toBe(false);
    expect(shouldWarmOffline({ installed: true, online: true, saveData: true })).toBe(false);
  });

  it("posts WARM_OFFLINE and resolves with the worker's reply", async () => {
    const worker = {
      postMessage: vi.fn((message: unknown, ports: MessagePort[]) => {
        expect(message).toEqual({ type: "WARM_OFFLINE" });
        ports[0].postMessage({ type: "OFFLINE_READY", saved: 12, total: 12 });
      }),
    } as unknown as ServiceWorker;
    await expect(
      requestOfflineBundle(worker, { installed: true, online: true, saveData: false }),
    ).resolves.toEqual({ saved: 12, total: 12 });
  });

  it("does not contact the worker in a browser tab", async () => {
    const worker = { postMessage: vi.fn() } as unknown as ServiceWorker;
    await expect(
      requestOfflineBundle(worker, { installed: false, online: true, saveData: false }),
    ).resolves.toBeNull();
    expect(worker.postMessage).not.toHaveBeenCalled();
  });
});

describe("update notice", () => {
  function container(controller: object | null) {
    const target = new EventTarget() as EventTarget & { controller: object | null };
    target.controller = controller;
    return target as unknown as ServiceWorkerContainer;
  }

  it("shows once when a new version replaces a running one", () => {
    const notify = vi.fn();
    const c = container({});
    watchForUpdates(c, notify);
    c.dispatchEvent(new Event("controllerchange"));
    c.dispatchEvent(new Event("controllerchange"));
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("stays silent on the first install", () => {
    const notify = vi.fn();
    const c = container(null);
    watchForUpdates(c, notify);
    c.dispatchEvent(new Event("controllerchange"));
    expect(notify).not.toHaveBeenCalled();
  });
});

describe("offline worker template", () => {
  it("handles notifications itself, so turning them on keeps offline mode", () => {
    for (const event of ["push", "notificationclick", "pushsubscriptionchange"]) {
      expect(template).toContain(`self.addEventListener("${event}"`);
    }
    const client = readFileSync("src/lib/push-notifications.ts", "utf8");
    expect(client).toMatch(/PROD \? "\/app-sw\.js" : "\/sw-push\.js"/);
    expect(readFileSync("src/lib/workflow/push.ts", "utf8")).not.toContain('register("/sw-push.js")');
  });

  it("caps runtime caching and serves pre-saved calculators offline", () => {
    expect(template).toMatch(/MAX_RUNTIME_ENTRIES = \d+/);
    expect(template).toContain("trimRuntimeCache");
    expect(template).toContain("OFFLINE_CACHE");
    expect(template).toContain("/offline-bundle.json");
  });
});
