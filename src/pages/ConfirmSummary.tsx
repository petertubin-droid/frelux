/**
 * Landing page for the double opt-in link.
 *
 * Opening the link is what authorises the summary email, so this page does one
 * thing: hand the token to the server and report exactly what happened.
 */
import { UpgradeLink } from "@/components/app/UpgradeLink";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { confirmSummaryEmail } from "@/lib/documents/document-lead";

// One request per token per page load. Opening the link sends the email, so a
// second request (React StrictMode re-running the effect, or a re-render that
// hands back a new params object) would find the row already sent and tell the
// visitor "Already sent" for the email we just sent.
const confirmations = new Map<string, ReturnType<typeof confirmSummaryEmail>>();

function confirmOnce(token: string) {
  let pending = confirmations.get(token);
  if (!pending) {
    pending = confirmSummaryEmail(token).then((result) => {
      // A failure on our side may be retried ("Try the link again").
      if (!result.ok && !FINAL_REASONS.has(result.reason ?? ""))
        confirmations.delete(token);
      return result;
    });
    confirmations.set(token, pending);
  }
  return pending;
}

const FINAL_REASONS = new Set([
  "already_sent",
  "expired",
  "not_found",
  "invalid",
]);

type State = "checking" | "sent" | "already" | "expired" | "invalid" | "failed";

const COPY: Record<State, { title: string; body: string }> = {
  checking: {
    title: "Sending your summary",
    body: "One moment while we confirm this link.",
  },
  sent: {
    title: "Summary sent",
    body: "Check your inbox. The summary of your document is on its way.",
  },
  already: {
    title: "Already sent",
    body: "This link was used before. If the email is missing, check spam, then request a new one from the document.",
  },
  expired: {
    title: "This link expired",
    body: "Links are valid for 24 hours. Request a fresh summary from the document page.",
  },
  invalid: {
    title: "This link is not valid",
    body: "The link looks incomplete. Copy it from the email again, or request a new one.",
  },
  failed: {
    title: "We could not send it",
    body: "Something went wrong on our side. Try the link again in a moment.",
  },
};

export default function ConfirmSummary() {
  const [params] = useSearchParams();
  const [state, setState] = useState<State>("checking");
  const token = params.get("token") ?? "";

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await confirmOnce(token);
      if (cancelled) return;
      if (result.ok) return setState("sent");
      if (result.reason === "already_sent") return setState("already");
      if (result.reason === "expired") return setState("expired");
      if (result.reason === "not_found" || result.reason === "invalid")
        return setState("invalid");
      setState("failed");
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const copy = COPY[state];

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="mb-4">
        {state === "checking" ? (
          <Loader2
            className="h-10 w-10 animate-spin text-brand-purple"
            aria-hidden="true"
          />
        ) : state === "sent" ? (
          <CheckCircle2
            className="h-10 w-10 text-accent-green"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="h-10 w-10 text-amber-500"
            aria-hidden="true"
          />
        )}
      </div>
      <h1 className="text-xl font-bold text-foreground">{copy.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{copy.body}</p>
      <UpgradeLink
        to="/pricing"
        className="mt-6 inline-flex items-center justify-center rounded-xl bg-brand-purple px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-purple/90"
      >
        See what a subscription adds
      </UpgradeLink>
    </main>
  );
}
