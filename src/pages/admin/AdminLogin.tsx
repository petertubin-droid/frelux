import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { LogIn, AlertCircle, Lock, Mail, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import Logo from "@/components/brand/Logo";
import { useSeo } from "@/lib/seo";
import { AdminButton, AdminInput } from "@/components/admin/AdminUi";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import { getSafeAuthRedirect } from "@/lib/auth-redirect";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Where an admin goes after signing in: an /admin path only. */
function adminTarget(pathname: string, redirect: string | null): string {
  // RequireAdmin renders this form in place on a deep admin link
  // (/admin/users): stay there. On /admin/login, honour a safe ?redirect.
  const here = pathname.replace(/\/+$/, "");
  const candidate =
    here && here !== "/admin" && here !== "/admin/login" && here.startsWith("/admin")
      ? pathname
      : getSafeAuthRedirect(redirect, "/admin/");
  return candidate.startsWith("/admin") && !candidate.startsWith("/admin/login")
    ? candidate
    : "/admin/";
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function AdminLogin() {
  const { t } = useLanguage();
  const { signIn, signInWithGoogle, signOut, user, isAdmin, configured, loading: authLoading } =
    useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const target = adminTarget(location.pathname, searchParams.get("redirect"));
  useSeo({ title: "FRELUX", description: "FRELUX", noIndex: true });
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [signedUp, setSignedUp] = useState<{ email: string; confirm: boolean } | null>(null);
  const busy = useRef(false);

  if (user && isAdmin) return <Navigate to={target} replace />;

  function check(): boolean {
    const next: { email?: string; password?: string } = {};
    const e = email.trim();
    if (!e) next.email = "Enter your email address.";
    else if (!EMAIL_RE.test(e)) next.email = "Enter a valid email address.";
    if (!password) next.password = "Enter your password.";
    else if (mode === "signup" && password.length < 6)
      next.password = "Use at least 6 characters.";
    setFieldErrors(next);
    const first = next.email ? "admin-email" : next.password ? "admin-password" : null;
    if (first) document.getElementById(first)?.focus();
    return !next.email && !next.password;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    setError(null);
    if (!check()) return;
    busy.current = true;
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          setError(error.message);
          return;
        }
        // With email confirmation on, Supabase answers an existing address
        // with a user that has no identities instead of an error.
        if (!data.user || (Array.isArray(data.user.identities) && data.user.identities.length === 0)) {
          setError("An account with this email already exists. Sign in instead.");
          return;
        }
        setPassword("");
        setSignedUp({ email: email.trim(), confirm: !data.session });
        return;
      }
      const { error: signInError, isAdmin: adminOk } = await signIn(
        email.trim(),
        password,
      );
      if (signInError) {
        setError(signInError);
        return;
      }
      if (!adminOk) {
        setPassword("");
        setError(
          "Your account doesn't have admin access. Contact an administrator if you believe this is a mistake.",
        );
      }
    } catch {
      setError("We could not reach the sign-in service. Check your connection and try again.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (busy.current) return;
    setError(null);
    busy.current = true;
    setGoogleLoading(true);
    try {
      // Without a target, Google sign-in returned admins to /dashboard.
      const { error } = await signInWithGoogle(undefined, target);
      if (error) {
        setError(error);
        setGoogleLoading(false);
        busy.current = false;
      }
    } catch {
      setError("We could not start Google sign-in. Try again.");
      setGoogleLoading(false);
      busy.current = false;
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted px-4 py-10 dark:bg-background">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
          <h1 className="text-xl font-bold text-foreground dark:text-primary-foreground">
            {mode === "signin" ? "Admin sign in" : "Create admin account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">
            {mode === "signin"
              ? "Sign in with an authorized admin account to manage the platform."
              : "Create an account, then ask an existing admin to grant you admin access."}
          </p>
          {!configured && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-accent-yellow/30 bg-accent-yellow/10 p-3 text-xs text-card-foreground dark:text-muted-foreground/60">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-yellow" />
              <p>
                Supabase isn't configured. Set VITE_SUPABASE_URL and
                VITE_SUPABASE_ANON_KEY to enable admin access.
              </p>
            </div>
          )}
          {user && !isAdmin && !authLoading && !error && !signedUp && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-accent-yellow/30 bg-accent-yellow/10 p-3 text-sm text-card-foreground"
            >
              <p>
                You are signed in as{" "}
                <span className="font-semibold">{user.email}</span>, which does
                not have admin access.
              </p>
              <AdminButton
                variant="link"
                type="button"
                onClick={() => signOut()}
                className="mt-1 text-xs font-semibold"
              >
                {t("Sign out")}
              </AdminButton>
            </div>
          )}
          {signedUp ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-lg border border-accent-green/30 bg-accent-green/10 p-4 text-sm text-card-foreground dark:text-muted-foreground/60">
                <p className="font-semibold text-accent-green">
                  {t("Account created")}
                </p>
                <p className="mt-1">
                  Your account{" "}
                  <span className="font-semibold">{signedUp.email}</span> has
                  been registered. New accounts start as a regular user. To get
                  admin access, an existing admin needs to update your role to{" "}
                  <span className="font-semibold">admin</span> in the profiles
                  table.
                </p>
                {signedUp.confirm && (
                  <p className="mt-2">
                    Check your inbox and confirm your email before signing in.
                  </p>
                )}
              </div>
              <AdminButton
                variant="secondary"
                onClick={() => {
                  setSignedUp(null);
                  setMode("signin");
                }}
                className="w-full px-5 py-2.5"
              >
                {t("Sign in")}
              </AdminButton>
            </div>
          ) : (
            <>
              {/* Google Sign-In */}
              <Button
                variant="ghost"
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading || !configured}
                className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold text-card-foreground shadow-sm transition-all hover:bg-muted/50 hover:shadow-md active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed dark:border-white/10 dark:bg-background dark:text-muted-foreground/60 dark:hover:bg-white/5"
              >
                <GoogleIcon />
                {googleLoading ? "Connecting..." : "Continue with Google"}
              </Button>

              {/* Divider */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-muted dark:bg-white/10" />
                <span className="text-xs font-medium text-muted-foreground dark:text-muted-foreground">
                  or
                </span>
                <div className="h-px flex-1 bg-muted dark:bg-white/10" />
              </div>

              <form onSubmit={onSubmit} className="space-y-4" noValidate>
                <label className="block">
                  <span className="block text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
                    {t("Email")}
                  </span>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <AdminInput
                      id="admin-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
                      }}
                      aria-invalid={fieldErrors.email ? true : undefined}
                      aria-describedby={fieldErrors.email ? "admin-email-error" : undefined}
                      className="pl-9"
                      placeholder="admin@example.com"
                      autoComplete="email"
                      required
                    />
                  </div>
                </label>
                {fieldErrors.email && (
                  <p id="admin-email-error" role="alert" className="-mt-2 text-xs text-red-600">
                    {fieldErrors.email}
                  </p>
                )}
                <label className="block">
                  <span className="block text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
                    {t("Password")}
                  </span>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <AdminInput
                      id="admin-password"
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
                      }}
                      aria-invalid={fieldErrors.password ? true : undefined}
                      aria-describedby={fieldErrors.password ? "admin-password-error" : undefined}
                      className="pl-9"
                      placeholder="--------"
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
                      }
                      minLength={6}
                      required
                    />
                  </div>
                </label>
                {fieldErrors.password && (
                  <p id="admin-password-error" role="alert" className="-mt-2 text-xs text-red-600">
                    {fieldErrors.password}
                  </p>
                )}
                {error && (
                  <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{error}</p>
                  </div>
                )}
                <AdminButton
                  type="submit"
                  disabled={loading || googleLoading || !configured}
                  className="w-full px-5 py-2.5"
                >
                  {mode === "signin" ? (
                    <LogIn className="h-4 w-4" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  {loading
                    ? "Please wait..."
                    : mode === "signin"
                      ? "Sign in"
                      : "Create account"}
                </AdminButton>
                <div className="text-center">
                  <AdminButton
                    variant="link"
                    type="button"
                    onClick={() => {
                      setMode(mode === "signin" ? "signup" : "signin");
                      setError(null);
                      setFieldErrors({});
                    }}
                    className="text-xs font-semibold"
                  >
                    {mode === "signin"
                      ? "Need an account? Sign up"
                      : "Already have an account? Sign in"}
                  </AdminButton>
                </div>
              </form>
            </>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground dark:text-muted-foreground">
          <Link
            to="/"
            className="inline-flex min-h-8 items-center hover:text-brand-purple"
          >
            {t("Back to website")}
          </Link>
        </p>
      </div>
    </div>
  );
}
