import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Play,
  Check,
  Sparkles,
  ShieldCheck,
  Zap,
  ShoppingBag,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell } from "@/components/chefox/site-shell";
import { DashboardPreview } from "@/components/chefox/preview";
import { FeatureGrid } from "@/components/chefox/features";
import { WhyChoose, Testimonials, Faq } from "@/components/chefox/home-sections";
import { PricingCards } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
import heroAsset from "@/assets/chefox-network.png.asset.json";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Automate your e-commerce business with AI",
      "Manage customer conversations, automate orders, organize products, and grow your business with one intelligent platform.",
      "/",
    ),
  component: Home,
});
function Home() {
  return (
    <SiteShell>
      <section className="hero">
        <img
          className="hero-art"
          src={
            import.meta.env["VITE_STATIC_HOST"] === "true"
              ? `${import.meta.env.BASE_URL}images/chefox-network.png`
              : heroAsset.url
          }
          alt="Connected orange glass shopping and messaging modules"
        />
        <div className="hero-shade" />
        <div className="hero-content">
          <div className="eyebrow">
            <Sparkles className="w-3 h-3" /> YOUR NEXT CHAPTER OF GROWTH STARTS HERE{" "}
            <ArrowUpRight className="w-3 h-3" />
          </div>
          <h1>
            Automate Your E-commerce
            <br />
            <span className="gradient-text">Business with AI</span>
          </h1>
          <p className="hero-description">
            Manage customer conversations, automate orders, organize products, and grow your
            business with one intelligent platform.
          </p>
          <div className="hero-actions">
            <Button asChild>
              <Link to="/signup">
                Start free <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/features">
                <Play className="w-3 h-3" />
                Explore features
              </Link>
            </Button>
          </div>
          <div className="hero-reassurance">
            <span>
              <Check />
              No credit card required
            </span>
            <span>
              <Check />
              Easy to get started
            </span>
            <span>
              <Check />
              Built for your growth
            </span>
          </div>
        </div>
      </section>
      <div className="site-width preview-wrap">
        <DashboardPreview />
      </div>
      <div className="trusted site-width">
        <p>
          Built to work with the tools your business loves{" "}
          <span className="text-muted-foreground">· Integrations planned</span>
        </p>
        <div className="trust-logos">
          <span className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5" />
            shopify
          </span>
          <span>Meta</span>
          <span className="font-normal">WooCommerce</span>
          <span className="font-normal">stripe</span>
          <span className="flex items-center gap-1">
            <Zap className="w-4 h-4" />
            n8n
          </span>
        </div>
      </div>
      <section className="section border-t">
        <div className="site-width">
          <div className="section-heading">
            <span className="kicker">ONE PLATFORM. LIMITLESS POSSIBILITIES.</span>
            <h2>
              Everything you need.
              <br />
              <span className="gradient-text">Nothing holding you back.</span>
            </h2>
            <p>
              From your first customer message to your next growth milestone,
              <br className="hidden sm:block" /> Chefox AI brings your entire business together.
            </p>
          </div>
          <FeatureGrid />
          <div className="text-center mt-8">
            <Button asChild variant="outline">
              <Link to="/features">
                Explore all features <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="site-width">
          <div className="section-heading">
            <span className="kicker">LESS WORK. MORE MOMENTUM.</span>
            <h2>
              Your business doesn’t sleep.
              <br />
              Neither does your AI.
            </h2>
            <p>Keep conversations moving, orders organized, and decisions informed.</p>
          </div>
          <div className="grid grid-cols-3 gap-5 text-center">
            {[
              { value: "24/7", label: "Customer conversations" },
              { value: "One", label: "Connected workspace" },
              { value: "100%", label: "Visibility into your profit" },
            ].map((s) => (
              <div key={s.label}>
                <div className="text-3xl sm:text-5xl font-bold text-primary mb-3">{s.value}</div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <WhyChoose />
      <section className="section border-t">
        <div className="site-width">
          <div className="section-heading">
            <span className="kicker">PRICING IN BDT</span>
            <h2>Simple plans. Smarter growth.</h2>
          </div>
          <PricingCards />
        </div>
      </section>
      <Testimonials />
      <Faq />
      <section className="section">
        <div className="section-heading mb-0 px-5">
          <ShieldCheck className="text-primary w-7 h-7 mx-auto" />
          <h2>Make room for your next big thing.</h2>
          <p>Explore a smarter way to run your ecommerce business.</p>
          <Button asChild className="mt-5">
            <Link to="/dashboard">
              Try the demo workspace <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
    </SiteShell>
  );
}
