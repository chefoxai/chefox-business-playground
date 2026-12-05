import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, KeyRound, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { signInWithIdentifier } from "@/lib/chefox/account.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteShell, PageTitle } from "./site-shell";
import { useSession } from "./session-provider";

export function AuthPage({ signup = false }: { signup?: boolean }) {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { redirect?: string };
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirmedEmail, setConfirmedEmail] = useState("");

  if (!loading && session) return <Navigate to="/account" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    try {
      if (signup) {
        const email = String(form.get("email") ?? "").trim().toLowerCase();
        const username = String(form.get("username") ?? "").trim().toLowerCase();
        const fullName = String(form.get("fullName") ?? "").trim();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username, full_name: fullName },
            emailRedirectTo: `${window.location.origin}/login`,
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setConfirmedEmail(email);
          return;
        }
      } else {
        const tokens = await signInWithIdentifier({
          data: {
            identifier: String(form.get("identifier") ?? ""),
            password,
          },
        });
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken,
        });
        if (sessionError) throw sessionError;
      }
      const destination = search.redirect?.startsWith("/") && !search.redirect.startsWith("//")
        ? search.redirect
        : "/account";
      await navigate({ href: destination });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to continue. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <SiteShell>
      <PageTitle
        kicker="Your business. At a glance."
        title={signup ? "Your smarter business starts here." : "Welcome back."}
        description={signup ? "Create your secure Chefox AI customer account." : "Log in with your username or email and password."}
      />
      <div className="form-panel">
        <div className="flex justify-center mb-5"><Sparkles className="text-primary w-8 h-8" /></div>
        {confirmedEmail ? (
          <div role="status" className="text-center py-5">
            <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-4" />
            <h2 className="text-xl font-bold">Confirm your email</h2>
            <p className="text-sm text-muted-foreground mt-3 leading-6">
              We sent a confirmation link to <b>{confirmedEmail}</b>. Confirm it, then log in with your username or email.
            </p>
            <Button asChild className="mt-6"><Link to="/login">Go to log in</Link></Button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h2 className="font-bold text-xl text-center mb-6">{signup ? "Create your account" : "Open your account"}</h2>
            {signup && (
              <>
                <label className="form-label" htmlFor="fullName">Full name</label>
                <Input id="fullName" name="fullName" autoComplete="name" required minLength={2} maxLength={80} className="mb-4" />
                <label className="form-label" htmlFor="username">Username</label>
                <Input id="username" name="username" autoComplete="username" required pattern="[a-z0-9_]{3,24}" title="3–24 lowercase letters, numbers or underscores" className="mb-4" />
                <label className="form-label" htmlFor="email">Email</label>
                <Input id="email" name="email" type="email" autoComplete="email" required className="mb-4" />
              </>
            )}
            {!signup && (
              <>
                <label className="form-label" htmlFor="identifier">Username or email</label>
                <Input id="identifier" name="identifier" autoComplete="username" required className="mb-4" />
              </>
            )}
            <label className="form-label" htmlFor="password">Password</label>
            <Input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={8} className="mb-4" />
            {error && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
            <Button type="submit" className="w-full h-11" disabled={pending || loading}>
              {pending ? "Please wait…" : signup ? "Create account" : "Log in"}<ArrowRight />
            </Button>
            {!signup && <Link to="/forgot-password" className="block text-center text-xs text-primary mt-4">Forgot password?</Link>}
          </form>
        )}
        <p className="text-center text-xs text-muted-foreground mt-6">
          {signup ? "Already have an account?" : "New to Chefox AI?"}{" "}
          <Link to={signup ? "/login" : "/signup"} className="text-primary">{signup ? "Log in" : "Get started"}</Link>
        </p>
      </div>
    </SiteShell>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (resetError) setError(resetError.message);
    else setSent(true);
  }
  return (
    <SiteShell>
      <PageTitle kicker="Account recovery" title="Reset your password." description="We’ll email you a secure password reset link." />
      <form className="form-panel" onSubmit={submit}>
        {sent ? <p role="status" className="text-sm leading-7 text-center">Check your email for the reset link, then choose a new password.</p> : <>
          <label className="form-label" htmlFor="reset-email">Account email</label>
          <Input id="reset-email" name="email" type="email" required className="mb-5" />
          {error && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
          <Button className="w-full" type="submit">Send reset link <ArrowRight /></Button>
        </>}
      </form>
    </SiteShell>
  );
}

export function ResetPasswordPage() {
  const [valid, setValid] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setValid(window.location.hash.includes("type=recovery")), []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) setError(updateError.message);
    else setDone(true);
  }
  return (
    <SiteShell>
      <PageTitle kicker="Account recovery" title="Choose a new password." description="Use at least eight characters for your new password." />
      <form className="form-panel" onSubmit={submit}>
        {done ? <div role="status" className="text-center"><CheckCircle2 className="text-success mx-auto mb-4" /><p>Your password is updated.</p><Button asChild className="mt-5"><Link to="/account">Open my account</Link></Button></div> : valid ? <>
          <label className="form-label" htmlFor="new-password">New password</label>
          <Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required className="mb-5" />
          {error && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
          <Button className="w-full" type="submit"><KeyRound /> Update password</Button>
        </> : <p className="text-sm text-muted-foreground text-center">Open this page from the secure link in your reset email.</p>}
      </form>
    </SiteShell>
  );
}
