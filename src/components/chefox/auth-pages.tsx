import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, KeyRound, Sparkles } from "lucide-react";
import { signInWithIdentifier, signUpAccount } from "@/lib/chefox/account.functions";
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
  if (!loading && session) return <Navigate to="/account" replace />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    try {
      const result = signup
        ? await signUpAccount({ fullName: String(form.get("fullName") ?? "").trim(), username: String(form.get("username") ?? "").trim().toLowerCase(), email: String(form.get("email") ?? "").trim().toLowerCase(), password })
        : await signInWithIdentifier({ data: { identifier: String(form.get("identifier") ?? ""), password } });
      setAccessToken(result.accessToken);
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
      <form onSubmit={submit}>
        <h2 className="font-bold text-xl text-center mb-6">{signup ? "Create your account" : "Open your account"}</h2>
        {signup && <>
          <label className="form-label" htmlFor="fullName">Full name</label><Input id="fullName" name="fullName" autoComplete="name" required minLength={2} maxLength={80} className="mb-4" />
          <label className="form-label" htmlFor="username">Username</label><Input id="username" name="username" autoComplete="username" required pattern="[a-z0-9_]{3,24}" title="3–24 lowercase letters, numbers or underscores" className="mb-4" />
          <label className="form-label" htmlFor="email">Email</label><Input id="email" name="email" type="email" autoComplete="email" required className="mb-4" />
        </>}
        {!signup && <><label className="form-label" htmlFor="identifier">Username or email</label><Input id="identifier" name="identifier" autoComplete="username" required className="mb-4" /></>}
        <label className="form-label" htmlFor="password">Password</label><Input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={8} className="mb-4" />
        {error && <p role="alert" className="text-destructive text-xs mb-4">{error}</p>}
        <Button type="submit" className="w-full h-11" disabled={pending || loading}>{pending ? "Please wait…" : signup ? "Create account" : "Log in"}<ArrowRight /></Button>
        {!signup && <Link to="/forgot-password" className="block text-center text-xs text-primary mt-4">Forgot password?</Link>}
      </form>
      <p className="text-center text-xs text-muted-foreground mt-6">{signup ? "Already have an account?" : "New to Chefox AI?"}{" "}<Link to={signup ? "/login" : "/signup"} className="text-primary">{signup ? "Log in" : "Get started"}</Link></p>
    </div>
  </SiteShell>;
}
export function ForgotPasswordPage() {
  return <SiteShell><PageTitle kicker="Account recovery" title="Password recovery is coming soon." description="For now, contact Chefox AI support to reset your password securely." /><div className="form-panel text-center"><KeyRound className="mx-auto mb-4 text-primary" /><p className="text-sm text-muted-foreground">Email-based password reset will be enabled after the email delivery service is configured.</p><Button asChild className="mt-6"><Link to="/login">Back to log in</Link></Button></div></SiteShell>;
}
export function ResetPasswordPage() {
  return <SiteShell><PageTitle kicker="Account recovery" title="Password reset is not available yet." description="The local account system does not send reset emails yet." /><div className="form-panel text-center"><CheckCircle2 className="mx-auto mb-4 text-primary" /><p className="text-sm text-muted-foreground">Please contact support for account recovery until secure email delivery is configured.</p><Button asChild className="mt-6"><Link to="/login">Back to log in</Link></Button></div></SiteShell>;
}
