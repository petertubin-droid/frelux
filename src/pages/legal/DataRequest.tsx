import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuthSafe } from "@/lib/auth";
import { useSeo } from "@/lib/seo";
import { getSupabase } from "@/lib/supabase-lazy";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";

/**
 * GDPR/CCPA data subject request intake. Requests land in the
 * data_subject_requests table (anon insert; admin reads/resolves).
 * Works without an account - the identity is verified by email
 * before any data is accessed, changed, or deleted.
 */
const REQUEST_TYPES = [
  "Access: send me a copy of my personal data",
  "Deletion: delete my personal data",
  "Correction: fix inaccurate personal data",
  "Portability: export my data in a machine-readable format",
  "Advertising opt-out (CCPA 'sharing' opt-out)",
  "Other",
] as const;

const DELETION_TYPE = REQUEST_TYPES[1];

/** `?type=deletion` or `#delete-account` opens the form on a deletion request. */
function initialRequestType(
  search: string,
  hash: string,
): (typeof REQUEST_TYPES)[number] {
  const wanted = new URLSearchParams(search).get("type");
  if (wanted === "deletion" || hash === "#delete-account") return DELETION_TYPE;
  return REQUEST_TYPES[0];
}

export default function DataRequest() {
  const { t: tr } = useLanguage();
  useSeo({
    title: "Data Subject Request",
    description:
      "Submit a GDPR or CCPA data subject request: access, deletion, correction, portability, or advertising opt-out.",
    canonicalPath: "/data-request",
  });
  const location = useLocation();
  const { user } = useAuthSafe();
  const [email, setEmail] = useState(user?.email ?? "");
  const [type, setType] = useState<(typeof REQUEST_TYPES)[number]>(() =>
    initialRequestType(location.search, location.hash),
  );
  // The session can restore after the first render; fill the email then,
  // unless the visitor has already typed one.
  useEffect(() => {
    if (user?.email) setEmail((current) => current || user.email || "");
  }, [user?.email]);
  const [details, setDetails] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">(
    "idle",
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      const supabase = await getSupabase();
      const { error } = await supabase
        .from("data_subject_requests")
        .insert({ email, request_type: type, details: details || null });
      if (error) throw error;
      setState("done");
    } catch {
      // Table not deployed or network issue: fall back to contact.
      setState("error");
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Legal", path: "/legal" },
          { label: "Data request" },
        ]}
        eyebrow="Privacy"
        title={tr("Data subject request")}
        subtitle={tr(
          "Under the GDPR (EU/EEA) and CCPA/CPRA (California), you can request access to, deletion of, correction of, or a copy of your personal data, and opt out of advertising sharing. We respond within 30 days.",
        )}
      />
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        {/* The account and data deletion page listed in Google Play's Data
            safety form. It has to name the app, give the steps, and say what
            is deleted and what is kept. */}
        <section
          id="delete-account"
          aria-labelledby="delete-account-title"
          className="scroll-mt-28 rounded-2xl border bg-card p-6"
        >
          <h2 id="delete-account-title" className="text-lg font-semibold">
            {tr("Delete your FRELUX account")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {tr(
              "This applies to FRELUX SMART CALC on the web and the FRELUX Android app.",
            )}
          </p>
          <p className="mt-4 text-sm font-medium">
            {tr("Delete it yourself, immediately:")}
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
            <li>{tr("Sign in and open My Profile.")}</li>
            <li>
              {tr("Under “Delete your account”, choose Delete my account.")}
            </li>
            <li>
              {tr(
                "Type DELETE and confirm. Your account is deleted straight away and you're signed out.",
              )}
            </li>
          </ol>
          <p className="mt-3 text-sm">
            {tr(
              "Can't sign in? Enter your account's email below, choose “Deletion: delete my personal data” and submit. We confirm it's your account by email, then delete it within 30 days.",
            )}
          </p>
          <p className="mt-4 text-sm">
            <strong>{tr("What we delete:")}</strong>{" "}
            {tr(
              "your account and sign-in, profile (name, photo, contact details), saved projects, estimates and plans, Pro Connect and marketplace listings, and messages.",
            )}
          </p>
          <p className="mt-2 text-sm">
            <strong>{tr("What we keep:")}</strong>{" "}
            {tr(
              "payment and invoice records we're required by law to keep, for as long as the law requires, and anonymous usage statistics that can't identify you.",
            )}
          </p>
        </section>
        {state === "done" ? (
          <div className="mt-8 rounded-2xl border bg-card p-6" role="status">
            <h2 className="text-lg font-semibold">{tr("Request received")}</h2>
            <p className="mt-2 text-muted-foreground">
              We&apos;ve logged your request and will verify your identity by
              email before processing. You&apos;ll hear from us within 30 days.
            </p>
          </div>
        ) : (
          <form className="mt-8 space-y-4" onSubmit={submit}>
            <div>
              <label htmlFor="dsr-email" className="block text-sm font-medium">
                {tr("Email")}
              </label>
              <input
                id="dsr-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label htmlFor="dsr-type" className="block text-sm font-medium">
                {tr("Request type")}
              </label>
              <select
                id="dsr-type"
                value={type}
                onChange={(e) => setType(e.target.value as typeof type)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2"
              >
                {REQUEST_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="dsr-details"
                className="block text-sm font-medium"
              >
                {tr("Details (optional)")}
              </label>
              <textarea
                id="dsr-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2"
                rows={4}
                placeholder="Anything that helps us locate your data (account email if different, approximate signup date...)"
              />
            </div>
            {state === "error" && (
              <p className="text-sm text-destructive" role="alert">
                We couldn&apos;t log the request automatically. Please use the
                contact page and we&apos;ll process it manually.
              </p>
            )}
            <button
              type="submit"
              disabled={state === "sending"}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {state === "sending" ? "Sending..." : "Submit request"}
            </button>
          </form>
        )}
      </div>
    </>
  );
}
