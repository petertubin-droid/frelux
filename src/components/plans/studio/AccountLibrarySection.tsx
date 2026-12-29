/**
 * The account library: plans saved to the visitor's account, opened on any device. Moved out of src/pages/PlanStudio.tsx.
 */
import type * as React from "react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import {
  accountLibraryAvailable,
  saveAccountPreset,
  deleteAccountPreset,
  type AccountCursor,
  type AccountPreset,
} from "@/lib/plans/preset-library";
import { Link } from "react-router-dom";
import { Save, Trash2 } from "lucide-react";
import { type BoardView } from "@/lib/plans/use-board-view";
import { type PresetDocument } from "@/lib/plans/preset-document";
import { type User } from "@supabase/supabase-js";

export interface AccountLibrarySectionProps {
  accountBusy: boolean;
  accountCursor: AccountCursor | null;
  accountLoadingMore: boolean;
  accountPresetId: string | null;
  accountPresets: AccountPreset[];
  boardView: BoardView;
  document: PresetDocument;
  drawingGeneration: React.MutableRefObject<number>;
  loadDrawing: (next: PresetDocument, label?: string) => void;
  loadMoreAccountPresets: () => Promise<void>;
  setAccountBusy: React.Dispatch<React.SetStateAction<boolean>>;
  setAccountPresetId: React.Dispatch<React.SetStateAction<string | null>>;
  setAccountPresets: React.Dispatch<React.SetStateAction<AccountPreset[]>>;
  setStatus: React.Dispatch<React.SetStateAction<string | null>>;
  user: User | null;
}

export function AccountLibrarySection({
  accountBusy,
  accountCursor,
  accountLoadingMore,
  accountPresetId,
  accountPresets,
  boardView,
  document,
  drawingGeneration,
  loadDrawing,
  loadMoreAccountPresets,
  setAccountBusy,
  setAccountPresetId,
  setAccountPresets,
  setStatus,
  user,
}: AccountLibrarySectionProps) {
  return (
    <section className={drawerSectionClass(boardView.viewport)}>
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Saved to your account
      </h2>
      {!accountLibraryAvailable() ? (
        <p className="mt-2 text-sm text-muted-foreground">
          The account library is not available on this build. Saving in this
          browser still works.
        </p>
      ) : !user ? (
        <p className="mt-2 text-sm text-muted-foreground">
          <Link to="/login" className="text-primary underline">
            Sign in
          </Link>{" "}
          to keep presets on your account and open them on any device. Until
          then, saving in this browser still works.
        </p>
      ) : (
        <div className="mt-2 space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                accountBusy ||
                (document.rooms.length === 0 &&
                  (document.partitions?.length ?? 0) === 0)
              }
              onClick={async () => {
                setAccountBusy(true);
                // The drawing this save is for. If another drawing
                // is loaded before the save comes back, the saved
                // preset is not linked to it, so the next save
                // cannot overwrite this one with a different plan.
                const savingGeneration = drawingGeneration.current;
                try {
                  const saved = await saveAccountPreset(
                    user.id,
                    document,
                    accountPresetId,
                  );
                  if (drawingGeneration.current === savingGeneration) {
                    setAccountPresetId(saved.id);
                  }
                  setAccountPresets((entries) => [
                    saved,
                    ...entries.filter((entry) => entry.id !== saved.id),
                  ]);
                  setStatus(
                    accountPresetId
                      ? `Updated "${saved.name}" in your library.`
                      : `Saved "${saved.name}" to your library.`,
                  );
                } catch {
                  setStatus("Could not save to your library.");
                } finally {
                  setAccountBusy(false);
                }
              }}
              className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" aria-hidden />
              {accountPresetId ? "Update in library" : "Save to library"}
            </button>
            {accountPresetId && (
              <button
                type="button"
                onClick={() => {
                  setAccountPresetId(null);
                  setStatus("The next save will create a new preset.");
                }}
                className="rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-accent"
              >
                Save as new
              </button>
            )}
          </div>
          {accountPresets.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No presets on your account yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {accountPresets.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      loadDrawing(entry.document);
                      setAccountPresetId(entry.id);
                      setStatus(`Opened "${entry.name}" from your library.`);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate font-medium text-foreground">
                      {entry.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {entry.floors} {entry.floors === 1 ? "floor" : "floors"} ·{" "}
                      {new Date(entry.updatedAt).toLocaleDateString()}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${entry.name} from your library`}
                    onClick={async () => {
                      try {
                        await deleteAccountPreset(user.id, entry.id);
                        setAccountPresets((entries) =>
                          entries.filter((item) => item.id !== entry.id),
                        );
                        if (accountPresetId === entry.id) {
                          setAccountPresetId(null);
                        }
                        setStatus(`Deleted "${entry.name}".`);
                      } catch {
                        setStatus("Could not delete that preset.");
                      }
                    }}
                    className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {accountCursor && (
            <button
              type="button"
              disabled={accountLoadingMore}
              onClick={loadMoreAccountPresets}
              className="w-full rounded border border-border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
            >
              {accountLoadingMore
                ? "Loading more plans…"
                : "Show more saved plans"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
