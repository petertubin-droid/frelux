import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { supabase, getFunctionErrorMessage } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";

export const DELETE_CONFIRM_WORD = "DELETE";

/**
 * Delete the signed-in account straight away, once the person confirms.
 * Google Play requires an in-app way to delete the account; nothing waits
 * for an email or a review.
 */
export function DeleteAccountSection() {
  const { t } = useLanguage();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmed = typed.trim().toUpperCase() === DELETE_CONFIRM_WORD;

  async function remove() {
    if (!confirmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      // Account deletion shares the client-identity function's slot: the
      // project is at the Free plan's 100-function ceiling, so there is no
      // delete-my-account function of its own.
      const { data, error: fnError } = await supabase.functions.invoke(
        "client-identity",
        {
          body: {
            action: "account_delete",
            confirm: DELETE_CONFIRM_WORD,
          },
        },
      );
      if (fnError) throw new Error(await getFunctionErrorMessage(fnError));
      if (!data?.ok) throw new Error(t("Your account could not be deleted."));
      await signOut().catch(() => undefined);
      navigate("/?account=deleted", { replace: true });
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : t("Your account could not be deleted."),
      );
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="delete-account-title"
      className="mt-8 rounded-2xl border border-border bg-card p-5 dark:border-white/10"
    >
      <h2
        id="delete-account-title"
        className="text-base font-semibold text-foreground"
      >
        {t("Delete your account")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t(
          "Deletes your FRELUX account and the data linked to it immediately. This can't be undone.",
        )}
      </p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 inline-flex min-h-11 items-center rounded-md border border-destructive/40 px-4 text-sm font-semibold text-destructive hover:bg-destructive/10"
        >
          {t("Delete my account")}
        </button>
      ) : (
        <div
          role="group"
          aria-label={t("Confirm account deletion")}
          className="mt-3 space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
        >
          <p className="text-sm text-foreground">
            {t(
              "Your sign-in, profile, saved projects, estimates, plans, listings and messages are deleted as soon as you confirm. Payment records the law requires us to keep are kept without your name or email.",
            )}
          </p>
          <label className="block text-sm font-medium" htmlFor="delete-confirm">
            {t("Type DELETE to confirm")}
          </label>
          <input
            id="delete-confirm"
            value={typed}
            autoComplete="off"
            disabled={busy}
            onChange={(e) => setTyped(e.target.value)}
            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm"
          />
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={remove}
              disabled={!confirmed || busy}
              className="inline-flex min-h-11 items-center rounded-md bg-destructive px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? t("Deleting…") : t("Delete my account permanently")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setTyped("");
                setError(null);
              }}
              className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-semibold"
            >
              {t("Cancel")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
