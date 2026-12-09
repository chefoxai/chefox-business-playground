import { ShieldCheck, Languages, Wallet, Headphones, Quote } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const reasons = [
  { icon: Languages, title: "Bangla & English", copy: "AI replies in the language your customers write in." },
  { icon: Wallet, title: "Priced in BDT", copy: "Simple monthly packages, paid with bKash or Nagad." },
  { icon: ShieldCheck, title: "Official Meta login", copy: "Pages connect through Facebook — we never ask for your password." },
  { icon: Headphones, title: "Local support", copy: "A team that understands how Bangladeshi online shops work." },
];

const faqs = [
  { q: "Do I need to share my Facebook password?", a: "No. You connect your Page through Facebook’s official login, and you can disconnect it at any time." },
  { q: "How do I pay for a package?", a: "Send the package price by bKash or Nagad and submit the transaction ID. Your package activates once our team verifies the payment." },
  { q: "Can the AI reply in Bangla?", a: "Yes. The assistant is designed to answer in Bangla or English based on the customer’s message." },
  { q: "Can I change my package later?", a: "Yes. You can move to a bigger package whenever your business needs more Pages or AI usage." },
  { q: "Is there a contract?", a: "No. Packages are billed monthly or yearly and you can stop renewing at any time." },
];

const testimonials = [
  { name: "Sample fashion store", copy: "Customers get answers about sizes and delivery charges right away, even late at night." },
  { name: "Sample gadget shop", copy: "Orders from Messenger land in one list instead of scattered notes and screenshots." },
  { name: "Sample home-food seller", copy: "Seeing profit after delivery and returns makes pricing decisions much easier." },
];

export function WhyChoose() {
  return (
    <section className="section border-t">
      <div className="site-width">
        <div className="section-heading">
          <span className="kicker">WHY CHEFOX AI</span>
          <h2>Built for online businesses in Bangladesh.</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {reasons.map((r) => (
            <article key={r.title} className="feature-card">
              <div className="feature-icon"><r.icon /></div>
              <h3>{r.title}</h3>
              <p>{r.copy}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Testimonials() {
  return (
    <section className="section">
      <div className="site-width">
        <div className="section-heading">
          <span className="kicker">WHAT SELLERS NEED</span>
          <h2>Stories we’re building for.</h2>
          <p>Illustrative examples — not reviews from real customers.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {testimonials.map((t) => (
            <figure key={t.name} className="feature-card">
              <Quote className="text-primary w-6 h-6" />
              <blockquote className="mt-4 text-sm leading-7">{t.copy}</blockquote>
              <figcaption className="mt-5 text-xs text-muted-foreground">{t.name} · Sample</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="section border-t">
      <div className="site-width max-w-3xl">
        <div className="section-heading">
          <span className="kicker">FAQ</span>
          <h2>Frequently asked questions</h2>
        </div>
        <Accordion type="single" collapsible>
          {faqs.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger>{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
