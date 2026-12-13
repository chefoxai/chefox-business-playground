import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Menu, X, ArrowUpRight, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";
import { useSession } from "./session-provider";

const nav = [
  { label: "Home", to: "/" },
  { label: "Features", to: "/features" },
  { label: "How it works", to: "/how-it-works" },
  { label: "Pricing", to: "/pricing" },
  { label: "About us", to: "/about" },
  { label: "Contact", to: "/contact" },
] as const;

export function SiteShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { session, user, signOut: endSession } = useSession();
  const navigate = useNavigate();

  async function signOut() {
    await endSession();
    await navigate({ to: "/login", replace: true, search: {} });
  }

  return (
    <>
      <header className="site-header">
        <div className="site-width flex items-center justify-between gap-5">
          <Brand />
          <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} className={`nav-link ${path === n.to ? "active" : ""}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            {session ? (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex text-xs">
                  <Link to="/account">My account</Link>
                </Button>
                {user?.role === "admin" && <Button asChild variant="ghost" className="hidden sm:inline-flex text-xs"><Link to="/admin">Admin</Link></Button>}
                <Button variant="ghost" size="icon" aria-label="Log out" title="Log out" onClick={() => void signOut()}>
                  <LogOut />
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex text-xs">
                  <Link to="/login" search={{}}>Log in</Link>
                </Button>
                <Button asChild className="text-xs">
                  <Link to="/signup">Get started <ArrowUpRight /></Link>
                </Button>
              </>
            )}
            <Button size="icon" variant="ghost" className="lg:hidden" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {open && (
          <nav className="absolute top-full left-0 w-full border-b bg-background px-6 py-5 flex flex-col gap-5 lg:hidden" aria-label="Mobile navigation">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="nav-link">{n.label}</Link>
            ))}
            {session ? (
              <>
                <Link to="/account" className="nav-link" onClick={() => setOpen(false)}>My account</Link>
                <button className="nav-link text-left" onClick={() => void signOut()}>Log out</button>
              </>
            ) : <Link to="/login" search={{}} className="nav-link">Log in</Link>}
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="site-footer border-t">
        <div className="site-width footer-row">
          <Brand />
          <p>© 2026 Chefox AI. Built for smarter commerce.</p>
          <div className="flex gap-5">
            <Link to="/about" className="nav-link">About us</Link>
            <Link to="/contact" className="nav-link">Contact</Link>
            <Link to="/privacy" className="nav-link">Privacy</Link>
            <Link to="/terms" className="nav-link">Terms</Link>
            <Link to="/data-deletion" className="nav-link">Data deletion</Link>
            <Link to="/dashboard" className="nav-link">Explore demo ↗</Link>
          </div>
        </div>
      </footer>
    </>
  );
}

export function PageTitle({ kicker, title, description }: { kicker: string; title: string; description: string }) {
  return (
    <div className="page-title">
      <span className="kicker">{kicker}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}
