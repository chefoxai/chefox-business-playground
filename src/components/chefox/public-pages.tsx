import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Mail, ShieldCheck, Globe, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteShell, PageTitle } from "./site-shell";
import { FeatureGrid } from "./features";
import { bdt, monthlyEquivalent, planCatalog } from "@/lib/chefox/plans";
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
export function PricingCards() {
  const [yearly, setYearly] = useState(false);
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
        {planCatalog.map((p) => (
          <article key={p.name} className={`pricing-card ${p.featured ? "featured" : ""}`}>
            {p.featured && <span className="popular-tag">MOST POPULAR</span>}
            <h3 className="font-bold text-xl">{p.name}</h3>
            <p className="text-xs text-muted-foreground mt-3">{p.copy}</p>
            <div className="price">
              {bdt(yearly ? monthlyEquivalent(p.yearly) : p.monthly)}
              <small> / month</small>
            </div>
            <p className="text-xs text-muted-foreground mb-5">
              {yearly ? `${bdt(p.yearly)} billed annually` : "Billed monthly"} · BDT
            </p>
            <Button asChild variant={p.featured ? "default" : "outline"} className="w-full">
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
        ))}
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
  const [sent, setSent] = useState(false);
  return (
    <SiteShell>
      <PageTitle
        kicker="Let’s connect"
        title="Good conversations start here."
        description="Questions, ideas, or a business ready for its next chapter?"
      />
      <form
        className="form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          setSent(true);
        }}
      >
        {sent ? (
          <div role="status" className="text-center py-8">
            <Mail className="mx-auto text-primary w-9 h-9 mb-5" />
            <h2 className="text-xl font-bold">Demo message received</h2>
            <p className="text-muted-foreground text-sm mt-4">
              This preview doesn’t send emails or store your message.
            </p>
            <Button className="mt-6" variant="outline" onClick={() => setSent(false)}>
              Back to form
            </Button>
          </div>
        ) : (
          <>
            <div className="demo-notice mb-6">
              Demo contact form — use fictional details. No message is sent or saved.
            </div>
            <label className="form-label" htmlFor="contact-name">
              Name
            </label>
            <Input id="contact-name" required placeholder="Alex Morgan" className="mb-5" />
            <label className="form-label" htmlFor="contact-email">
              Email
            </label>
            <Input
              id="contact-email"
              type="email"
              required
              placeholder="alex@example.com"
              className="mb-5"
            />
            <label className="form-label" htmlFor="contact-message">
              Message
            </label>
            <textarea
              id="contact-message"
              required
              rows={4}
              className="w-full bg-background border rounded-md p-3 text-sm mb-5"
              placeholder="Tell us what’s on your mind…"
            />
            <Button type="submit" className="w-full">
              Preview message <ArrowRight />
            </Button>
          </>
        )}
      </form>
    </SiteShell>
  );
}
