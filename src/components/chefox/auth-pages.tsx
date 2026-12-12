import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, KeyRound, Sparkles } from "lucide-react";
import { requestPasswordReset, resendVerification, resetPassword, signInWithIdentifier, signUpAccount, verifyEmail } from "@/lib/chefox/account.functions";
import { setAccessToken } from "@/lib/chefox/api";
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
  const [verificationSent, setVerificationSent] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [signupMessage, setSignupMessage] = useState("");
  if (!loading && session) return <Navigate to="/account" replace />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    try {
      if (signup) {
        const email = String(form.get("email") ?? "").trim().toLowerCase();
        const result = await signUpAccount({ fullName: String(form.get("fullName") ?? "").trim(), username: String(form.get("username") ?? "").trim().toLowerCase(), email, password, termsAccepted: form.get("termsAccepted") === "on" });
        setSignupEmail(result.email || email);
        setSignupMessage(result.message);
        setVerificationSent(true);
        return;
      }
      await signInWithIdentifier({ data: { identifier: String(form.get("identifier") ?? ""), password } });
      setAccessToken(null);
      const destination = search.redirect?.startsWith("/") && !search.redirect.startsWith("//") ? search.redirect : "/account";
      await navigate({ href: destination });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to continue. Please try again.");
    } finally { setPending(false); }
  }
  return <SiteShell>
    <PageTitle kicker="Your business. At a glance." title={signup ? "Your smarter business starts here." : "Welcome back."} description={signup ? "Create your secure Chefox AI customer account." : "Log in with your username or email and password."} />
    <div className="form-panel">
      <div className="flex justify-center mb-5"><Sparkles className="text-primary w-8 h-8" /></div>
      {verificationSent ? <div className="text-center">
        <CheckCircle2 className="mx-auto mb-4 text-primary w-9 h-9" />
        <h2 className="font-bold text-xl mb-3">Check your email</h2>
        <p className="text-sm text-muted-foreground">{signupMessage} <b>{signupEmail}</b></p>
        <Button asChild className="w-full mt-5"><Link to="/verify-email">Resend verification email</Link></Button>
        <Button asChild variant="outline" className="w-full mt-3"><Link to="/login">Back to log in</Link></Button>
      </div> : <form onSubmit={submit}>
        <h2 className="font-bold text-xl text-center mb-6">{signup ? "Create your account" : "Open your account"}</h2>
        {signup && <>
          <label className="form-label" htmlFor="fullName">Full name</label><Input id="fullName" name="fullName" autoComplete="name" required minLength={2} maxLength={80} className="mb-4" />
          <label className="form-label" htmlFor="username">Username</label><Input id="username" name="username" autoComplete="username" required pattern="[a-z0-9_]{3,24}" title="3–24 lowercase letters, numbers or underscores" className="mb-4" />
          <label className="form-label" htmlFor="email">Email</label><Input id="email" name="email" type="email" autoComplete="email" required className="mb-4" />
          <label className="flex items-start gap-2 text-xs text-muted-foreground mb-5">
            <input type="checkbox" name="termsAccepted" required className="mt-0.5 accent-primary" />
            <span>I agree to the <Link to="/terms" className="text-primary underline">Terms of Service</Link> and <Link to="/privacy" className="text-primary underline">Privacy Policy</Link>.</span>
          </label>
        </>}
        {!signup && <><label className="form-label" htmlFor="identifier">Username or email</label><Input id="identifier" name="identifier" autoComplete="username" required className="mb-4" /></>}
        <label className="form-label" htmlFor="password">Password</label><Input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={8} className="mb-4" />
        {error && <p role="alert" className="text-destructive text-xs mb-4">{error}{!signup && error.toLowerCase().includes("verify your email") && <> <Link to="/verify-email" className="underline">Resend verification email</Link></>}</p>}
        <Button type="submit" className="w-full h-11" disabled={pending || loading}>{pending ? "Please wait…" : signup ? "Create account" : "Log in"}<ArrowRight /></Button>
        {!signup && <Link to="/forgot-password" className="block text-center text-xs text-primary mt-4">Forgot password?</Link>}
      </form>}
      {!verificationSent && <p className="text-center text-xs text-muted-foreground mt-6">{signup ? "Already have an account?" : "New to Chefox AI?"}{" "}<Link to={signup ? "/login" : "/signup"} className="text-primary">{signup ? "Log in" : "Get started"}</Link></p>}
    </div>
  </SiteShell>;
}
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await requestPasswordReset(email.trim().toLowerCase());
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not request a password reset.");
    } finally {
      setPending(false);
    }
  }
  return <SiteShell>
    <PageTitle kicker="Account recovery" title="Reset your password." description="Enter your account email. If it matches a Chefox AI account, we will send a one-time reset link." />
    <div className="form-panel">
      <KeyRound className="mx-auto mb-5 text-primary w-8 h-8" />
      {sent ? <div className="text-center"><CheckCircle2 className="mx-auto mb-3 text-primary" /><p className="text-sm text-muted-foreground">If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.</p></div> : <form onSubmit={(event) => void submit(event)}>
        <label className="form-label" htmlFor="reset-email">Email</label>
        <Input id="reset-email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mb-4" />
        {error && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
        <Button type="submit" className="w-full h-11" disabled={pending}>{pending ? "Sending…" : "Send reset link"}<ArrowRight /></Button>
      </form>}
      <Button asChild variant="outline" className="w-full mt-5"><Link to="/login">Back to log in</Link></Button>
    </div>
  </SiteShell>;
}
export function ResetPasswordPage() {
  const search = useSearch({ strict: false }) as { token?: string };
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!search.token) { setError("This password reset link is missing or invalid."); return; }
    if (password !== confirmPassword) { setError("The passwords do not match."); return; }
    setPending(true);
    try {
      await resetPassword(search.token, password);
      setDone(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "This reset link may have expired. Request a new one.");
    } finally {
      setPending(false);
    }
  }
  return <SiteShell>
    <PageTitle kicker="Account recovery" title="Choose a new password." description="Use at least 8 characters. This one-time link expires after 30 minutes." />
    <div className="form-panel">
      <KeyRound className="mx-auto mb-5 text-primary w-8 h-8" />
      {done ? <div className="text-center"><CheckCircle2 className="mx-auto mb-3 text-primary" /><p className="text-sm text-muted-foreground">Your password has been reset. All previous sessions have been signed out.</p><Button asChild className="w-full mt-5"><Link to="/login">Log in with new password</Link></Button></div> : <form onSubmit={(event) => void submit(event)}>
        <label className="form-label" htmlFor="new-password">New password</label>
        <Input id="new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={200} value={password} onChange={(event) => setPassword(event.target.value)} className="mb-4" />
        <label className="form-label" htmlFor="confirm-password">Confirm new password</label>
        <Input id="confirm-password" type="password" autoComplete="new-password" required minLength={8} maxLength={200} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mb-4" />
        {error && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
        <Button type="submit" className="w-full h-11" disabled={pending || !search.token}>{pending ? "Updating…" : "Reset password"}<ArrowRight /></Button>
      </form>}
      {!done && <Button asChild variant="outline" className="w-full mt-4"><Link to="/forgot-password">Request a new reset link</Link></Button>}
      <Button asChild variant="ghost" className="w-full mt-2"><Link to="/login">Back to log in</Link></Button>
    </div>
  </SiteShell>;
}

export function VerifyEmailPage() {
  const search = useSearch({ strict: false }) as { token?: string };
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!search.token) return;
    setPending(true);
    setError("");
    try {
      await verifyEmail(search.token);
      setVerified(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "This verification link may have expired.");
    } finally {
      setPending(false);
    }
  }
  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await resendVerification(email.trim().toLowerCase());
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not resend the verification email.");
    } finally {
      setPending(false);
    }
  }
  return <SiteShell>
    <PageTitle kicker="Email verification" title="Verify your email address." description="Verified email keeps account recovery and important account notices secure." />
    <div className="form-panel">
      {verified ? <div className="text-center">
        <CheckCircle2 className="mx-auto mb-4 text-primary w-9 h-9" />
        <h2 className="font-bold text-xl mb-3">Email verified</h2>
        <p className="text-sm text-muted-foreground">Your Chefox AI account is ready. You can now log in.</p>
        <Button asChild className="w-full mt-5"><Link to="/login">Go to login</Link></Button>
      </div> : <>
        {search.token ? <form onSubmit={(event) => void verify(event)}>
          <p className="text-sm text-muted-foreground mb-5">Use the one-time link to verify your email. It expires after 24 hours.</p>
          {error && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending}>{pending ? "Verifying…" : "Verify email address"}</Button>
        </form> : <div className="text-center mb-5">
          <KeyRound className="mx-auto mb-3 text-primary w-8 h-8" />
          <p className="text-sm text-muted-foreground">{sent ? "If your account needs verification, a new link has been sent. Check your inbox and spam folder." : "If you have not received your verification email, request a new link below."}</p>
        </div>}
        {(!search.token || error) && !sent && <form onSubmit={(event) => void resend(event)}>
          <label className="form-label" htmlFor="verification-email">Account email</label>
          <Input id="verification-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mb-4" />
          {error && !search.token && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
          <Button type="submit" variant="outline" className="w-full" disabled={pending}>{pending ? "Sending…" : "Resend verification email"}</Button>
        </form>}
        <Button asChild variant="ghost" className="w-full mt-4"><Link to="/login">Back to log in</Link></Button>
      </>}
    </div>
  </SiteShell>;
}
