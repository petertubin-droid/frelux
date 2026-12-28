/**
 * Every keyboard shortcut of the studio on one sheet, opened with ? or the
 * status bar's Shortcuts button (2026-12-28). Escape closes the sheet only;
 * it does not also leave the workspace.
 */
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { studioShortcuts } from "./studio-helpers";

export function StudioShortcutsSheet({
  mod,
  onClose,
}: {
  mod: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "?") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      previous?.focus?.();
    };
  }, []);
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        data-studio-shortcuts
        className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-border bg-card p-5 text-foreground shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Keyboard shortcuts</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="rounded-md p-1.5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
          {studioShortcuts(mod).map((section) => (
            <section key={section.group}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {section.group}
              </h3>
              <dl className="space-y-1.5 text-sm">
                {section.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <dt className="shrink-0">
                      <kbd className="whitespace-nowrap rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
                        {item.keys}
                      </kbd>
                    </dt>
                    <dd className="text-right text-muted-foreground">
                      {item.does}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
