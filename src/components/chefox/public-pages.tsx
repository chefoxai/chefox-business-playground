import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Mail, ShieldCheck, Globe, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteShell, PageTitle } from "./site-shell";
import { FeatureGrid } from "./features";
import { bdt, monthlyEquivalent } from "@/lib/chefox/plans";
import { apiRequest } from "@/lib/chefox/api";
export function FeaturesPage() {
  return (
    <SiteShell>
      <PageTitle
        kicker="Your business. Supercharged."
        title="One platform. A smarter business."
        description="Bring conversations, orders, inventory, and insights together."
      />
      <div className="site-width pb-20">
        <FeatureGrid all />
        <p className="demo-notice mt-6">
          Product and order management are available in your workspace. Messenger AI automation requires Meta App Review and the shared n8n workflow to be configured. Instagram and WhatsApp are future integrations.
        </p>
      </div>
    </SiteShell>
  );
}
export function HowPage() {
  return (
    <SiteShell>
      <PageTitle
        kicker="From setup to scale"
        title="Your next chapter starts here."
        description="A simple path from customer conversations to confident growth."
      />
      <div className="site-width pb-20">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              title: "Create your account",
              copy: "Sign up with your name, username and email in under a minute.",
            },
            {
              title: "Connect your Facebook Page",
              copy: "Use Facebook’s official login — we never ask for your password.",
            },
            {
              title: "Add your products",
              copy: "Share your catalog, prices, delivery and payment details so the AI answers correctly.",
            },
            {
              title: "Activate automation",
              copy: "Once Meta permissions and the shared n8n workflow are configured, AI replies and order collection can run alongside your live orders and inventory.",
            },
          ].map((s, i) => (
            <article key={s.title} className="feature-card">
              <div className="step-number">0{i + 1}</div>
              <h3>{s.title}</h3>
              <p>{s.copy}</p>
            </article>
          ))}
        </div>
        <div className="text-center mt-10">
          <Button asChild>
            <Link to="/dashboard">
              Explore the workflow <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </SiteShell>
  );
}
type PublicPlan = {
  id: string;
  slug: string;
  name: string;
  description: string;
  monthly_price_bdt: number;
  yearly_price_bdt: number;
  features: string[];
};

export function PricingCards() {
  const [yearly, setYearly] = useState(false);
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ plans: PublicPlan[] }>("/api/plans")
      .then((result) => {
        if (active) setPlans(result.plans);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Live pricing is temporarily unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="text-center text-sm text-muted-foreground py-12" role="status">Loading current packages…</p>;
  }

  if (error || plans.length === 0) {
    return (
      <p className="demo-notice text-center" role="alert">
        {error || "No packages are currently available."} Please try again shortly or contact Chefox support.
      </p>
    );
  }

  return (
    <>
      <div className="flex justify-center gap-2 mb-10">
        <Button variant={yearly ? "ghost" : "secondary"} onClick={() => setYearly(false)}>
          Monthly
        </Button>
        <Button variant={yearly ? "secondary" : "ghost"} onClick={() => setYearly(true)}>
          Yearly <span className="text-success text-xs">Save 20%</span>
        </Button>
      </div>
      <div className="grid md:grid-cols-3 gap-5">
        {plans.map((p) => {
          const monthly = Number(p.monthly_price_bdt);
          const annual = Number(p.yearly_price_bdt);
          const featured = p.slug === "growth";
          return (
            <article key={p.id} className={`pricing-card ${featured ? "featured" : ""}`}>
              {featured && <span className="popular-tag">MOST POPULAR</span>}
              <h3 className="font-bold text-xl">{p.name}</h3>
              <p className="text-xs text-muted-foreground mt-3">{p.description}</p>
              <div className="price">
                {bdt(yearly ? monthlyEquivalent(annual) : monthly)}
                <small> / month</small>
              </div>
              <p className="text-xs text-muted-foreground mb-5">
                {yearly ? `${bdt(annual)} billed annually` : "Billed monthly"} · BDT
              </p>
              <Button asChild variant={featured ? "default" : "outline"} className="w-full">
                <Link to="/signup">
                  Choose {p.name}
                  <ArrowRight />
                </Link>
              </Button>
              <ul className="grid gap-4 mt-7">
                {p.features.map((item) => (
                  <li key={item} className="flex gap-2 text-xs text-muted-foreground">
                    <Check className="w-4 h-4 text-primary shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <p className="text-center text-xs text-muted-foreground mt-8">
        Manual bKash/Nagad payments are reviewed by Chefox AI before your package is activated.
      </p>
    </>
  );
}
export function PricingPage() {
  return (
    <SiteShell>
      <PageTitle
        kicker="Invest in your next chapter"
        title="Simple plans. Smarter growth."
        description="Explore a plan that fits where your business is headed."
      />
      <div className="site-width pb-20">
        <PricingCards />
      </div>
    </SiteShell>
  );
}
export function AboutPage() {
  return (
    <SiteShell>
      <PageTitle
        kicker="Meet Chefox AI"
        title="Built for the people behind the business."
        description="Less time managing the details. More time building what matters."
      />
      <div className="site-width pb-20">
        <div className="max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl font-bold mb-5">
            Commerce moves fast. You deserve to move smarter.
          </h2>
          <p className="text-muted-foreground leading-8">
            Chefox AI brings a simple idea to ecommerce: technology should take work off your plate,
            not add to it. We’re building a connected workspace where conversations become orders,
            information becomes insight, and business owners can focus on their next big idea.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              icon: Zap,
              title: "Built for momentum",
              copy: "Practical automation for the everyday work of growing a business.",
            },
            {
              icon: ShieldCheck,
              title: "Trust comes first",
              copy: "Clear costs, transparent calculations, and honest integration status.",
            },
            {
              icon: Globe,
              title: "A bigger possibility",
              copy: "An accessible workspace for ecommerce owners at every stage.",
            },
          ].map((v) => (
            <article key={v.title} className="feature-card">
              <div className="feature-icon">
                <v.icon />
              </div>
              <h3>{v.title}</h3>
              <p>{v.copy}</p>
            </article>
          ))}
        </div>
      </div>
    </SiteShell>
  );
}
export function ContactPage() {
  const [form, setForm] = useState({ name:"", email:"", category:"general", subject:"", message:"" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      await apiRequest("/api/support", { method: "POST", body: JSON.stringify(form) });
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your support request.");
    } finally {
      setSending(false);
    }
  }

  return (
    <SiteShell>
      <PageTitle kicker="Let’s connect" title="Good conversations start here." description="Questions, billing issues, technical problems or an account deletion request? Send a message to the Chefox team." />
      <form className="form-panel" onSubmit={(event) => void submit(event)}>
        {sent ? (
          <div role="status" className="text-center py-8">
            <Mail className="mx-auto text-primary w-9 h-9 mb-5" />
            <h2 className="text-xl font-bold">Your request has been saved</h2>
            <p className="text-muted-foreground text-sm mt-4">Chefox support can review it in the admin operations dashboard. Replies are not automatically emailed yet, so keep an eye on the email address you provided.</p>
            <Button type="button" className="mt-6" variant="outline" onClick={() => { setSent(false); setForm({ name:"", email:"", category:"general", subject:"", message:"" }); }}>Send another request</Button>
          </div>
        ) : (
          <>
            <label className="form-label" htmlFor="contact-name">Name</label>
            <Input id="contact-name" required minLength={2} maxLength={120} value={form.name} onChange={(event) => setForm({ ...form,name:event.target.value })} className="mb-5" placeholder="Your name" />
            <label className="form-label" htmlFor="contact-email">Email</label>
            <Input id="contact-email" type="email" required maxLength={254} value={form.email} onChange={(event) => setForm({ ...form,email:event.target.value })} className="mb-5" placeholder="you@example.com" />
            <label className="form-label" htmlFor="contact-category">What do you need help with?</label>
            <select id="contact-category" className="w-full bg-background border rounded-md h-11 px-3 mb-5" value={form.category} onChange={(event) => setForm({ ...form,category:event.target.value })}>
              <option value="general">General question</option>
              <option value="billing">Billing or payment</option>
              <option value="technical">Technical support</option>
              <option value="account_deletion">Account deletion request</option>
            </select>
            <label className="form-label" htmlFor="contact-subject">Subject</label>
            <Input id="contact-subject" required minLength={3} maxLength={160} value={form.subject} onChange={(event) => setForm({ ...form,subject:event.target.value })} className="mb-5" placeholder="How can we help?" />
            <label className="form-label" htmlFor="contact-message">Message</label>
            <textarea id="contact-message" required minLength={10} maxLength={5000} rows={5} className="w-full bg-background border rounded-md p-3 mb-5" value={form.message} onChange={(event) => setForm({ ...form,message:event.target.value })} placeholder="Write your message..." />
            {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
            <Button type="submit" disabled={sending}>{sending ? "Sending…" : "Send request"}</Button>
          </>
        )}
      </form>
    </SiteShell>
  );
}
