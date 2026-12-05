import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Sparkles, Mail, ShieldCheck, Globe, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteShell, PageTitle } from "./site-shell";
import { FeatureGrid } from "./features";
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
          Explore these workflows in the demo. External services are not connected; Instagram and
          WhatsApp are future integrations.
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
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              title: "Make it yours",
              copy: "Organize your product catalog, set your preferences, and create a home for your business.",
            },
            {
              title: "Put AI to work",
              copy: "Explore how an AI assistant can answer product questions and help collect customer orders.",
            },
            {
              title: "Grow with clarity",
              copy: "Track orders, monitor deliveries, and understand exactly where your profit comes from.",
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
        {[
          {
            name: "Starter",
            price: 29,
            copy: "A smarter start for growing stores.",
            items: [
              "1 business workspace",
              "500 AI conversations / month",
              "Order & inventory management",
              "Essential business analytics",
            ],
          },
          {
            name: "Growth",
            price: 79,
            copy: "More automation. More possibilities.",
            items: [
              "Everything in Starter",
              "3,000 AI conversations / month",
              "Facebook comment workflows",
              "Profit & customer insights",
              "Priority support",
            ],
            featured: true,
          },
          {
            name: "Scale",
            price: 149,
            copy: "For businesses ready for what’s next.",
            items: [
              "Everything in Growth",
              "10,000 AI conversations / month",
              "Advanced monthly reports",
              "Multi-channel preparation",
              "Dedicated onboarding",
            ],
          },
        ].map((p) => (
          <article key={p.name} className={`pricing-card ${p.featured ? "featured" : ""}`}>
            {p.featured && <span className="popular-tag">MOST POPULAR</span>}
            <h3 className="font-bold text-xl">{p.name}</h3>
            <p className="text-xs text-muted-foreground mt-3">{p.copy}</p>
            <div className="price">
              ${yearly ? Math.round(p.price * 0.8) : p.price}
              <small> / month</small>
            </div>
            <p className="text-xs text-muted-foreground mb-5">
              {yearly ? "Billed annually" : "Billed monthly"} · Proposed demo pricing
            </p>
            <Button asChild variant={p.featured ? "default" : "outline"} className="w-full">
              <Link to="/signup">
                Explore {p.name}
                <ArrowRight />
              </Link>
            </Button>
            <ul className="grid gap-4 mt-7">
              {p.items.map((item) => (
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
        Illustrative plans only. No payment is collected and no subscription is activated.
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
export function AuthPage({ signup = false }: { signup?: boolean }) {
  return (
    <SiteShell>
      <PageTitle
        kicker="Your business. At a glance."
        title={signup ? "Your smarter business starts here." : "Welcome back."}
        description="Explore Chefox AI with a fictional demo workspace."
      />
      <div className="form-panel">
        <div className="flex justify-center mb-5">
          <Sparkles className="text-primary w-8 h-8" />
        </div>
        <h2 className="font-bold text-xl text-center mb-4">
          {signup ? "Try Chefox AI" : "Open your workspace"}
        </h2>
        <div className="demo-notice mb-6">
          Authentication is not connected. No account is created and no personal information is
          collected. Your demo changes reset when you leave.
        </div>
        <Button asChild className="w-full h-11">
          <Link to="/dashboard">
            Enter demo workspace <ArrowRight />
          </Link>
        </Button>
        <p className="text-center text-xs text-muted-foreground mt-6">
          {signup ? "Already exploring?" : "New to Chefox AI?"}{" "}
          <Link to={signup ? "/login" : "/signup"} className="text-primary">
            {signup ? "Log in" : "Get started"}
          </Link>
        </p>
      </div>
    </SiteShell>
  );
}
