import {
  MessagesSquare,
  Bot,
  ShoppingBag,
  Package,
  MessageCircle,
  Truck,
  ChartNoAxesCombined,
  Sparkles,
  Instagram,
  Phone,
  Boxes,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
export const features = [
  {
    icon: MessagesSquare,
    title: "AI Messenger automation",
    description:
      "Turn conversations into conversions. Reply instantly, answer questions, and collect orders around the clock.",
  },
  {
    icon: ShoppingBag,
    title: "Smart order management",
    description:
      "From the first message to the final delivery. Collect, organize, and track every order in one place.",
  },
  {
    icon: Bot,
    title: "AI Messenger product replies",
    description:
      "Answer product questions automatically when your connected Page and Chefox workflow are online.",
  },
  {
    icon: Boxes,
    title: "Products & inventory",
    description:
      "Keep your catalog organized and your stock in sync. Know exactly what’s selling and what needs restocking.",
  },
  {
    icon: MessageCircle,
    title: "Facebook post automation",
    description:
      "Plan and publish Page posts, and turn product comments into conversations that lead to orders.",
    future: true,
  },
  {
    icon: ChartNoAxesCombined,
    title: "Analytics that drive growth",
    description:
      "See your revenue, profit, and customer behavior clearly. Turn business data into your next smart decision.",
  },
  {
    icon: Truck,
    title: "Courier management",
    description: "Organize shipments, monitor delivery statuses, and keep return costs visible.",
    future: true,
  },
  {
    icon: Sparkles,
    title: "AI customer insights",
    description: "Discover buying patterns and understand what your customers are looking for.",
    future: true,
  },
  {
    icon: Instagram,
    title: "Instagram automation",
    description: "Bring intelligent replies and order collection to Instagram.",
    future: true,
  },
  {
    icon: Phone,
    title: "WhatsApp automation",
    description: "Reach your customers where they already connect with your business.",
    future: true,
  },
  {
    icon: Package,
    title: "Automatic order collection",
    description: "Available on Business and Premium plans: capture product, quantity, and delivery details from customer conversations.",
  },
];
export function FeatureGrid({ all = false }: { all?: boolean }) {
  return (
    <div className="grid md:grid-cols-3 sm:grid-cols-2 gap-4">
      {(all ? features : features.slice(0, 6)).map((f) => (
        <article key={f.title} className="feature-card">
          <div className="flex justify-between">
            <div className="feature-icon">
              <f.icon />
            </div>
            {f.future && <span className="text-[10px] text-amber">Coming soon</span>}
          </div>
          <h3>{f.title}</h3>
          <p>{f.description}</p>
          <Link to="/features" className="learn">
            Learn more <ArrowUpRight className="w-3 h-3" />
          </Link>
        </article>
      ))}
    </div>
  );
}
