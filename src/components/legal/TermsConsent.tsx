/**
 * The "I agree" checkbox used on the sign-up forms. Links open in a new tab so
 * a half-filled form is not lost.
 */
import { Check } from "lucide-react";
import { classNames } from "@/lib/utils";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | null;
  id?: string;
};

export function TermsConsent({
  checked,
  onChange,
  error,
  id = "terms-consent",
}: Props) {
  const errorId = `${id}-error`;
  return (
    <div>
      <label
        htmlFor={id}
        className={classNames(
          "group flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors",
          error
            ? "border-destructive/60 bg-destructive/5"
            : checked
              ? "border-brand-purple/40 bg-brand-purple/5"
              : "border-border bg-muted/30 hover:border-brand-purple/30 dark:border-white/10",
        )}
      >
        <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0">
          <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="peer absolute inset-0 h-5 w-5 cursor-pointer appearance-none rounded-md border-2 border-muted-foreground/40 bg-background transition-colors checked:border-brand-purple checked:bg-brand-purple focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2"
          />
          <Check
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-auto h-3.5 w-3.5 text-white opacity-0 transition-opacity peer-checked:opacity-100"
            strokeWidth={3}
          />
        </span>
        <span className="leading-relaxed text-foreground/90">
          I have read and agree to the FRELUX{" "}
          <a
            href="/terms"
            target="_blank"
            rel="noopener"
            className="font-semibold text-brand-purple underline-offset-2 hover:underline"
          >
            Terms of Service
          </a>{" "}
          and{" "}
          <a
            href="/privacy-policy"
            target="_blank"
            rel="noopener"
            className="font-semibold text-brand-purple underline-offset-2 hover:underline"
          >
            Privacy Policy
          </a>
          , including how my personal and identity details are used.
        </span>
      </label>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-xs text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export const TERMS_CONSENT_REQUIRED =
  "Please agree to the Terms of Service and Privacy Policy to continue.";
