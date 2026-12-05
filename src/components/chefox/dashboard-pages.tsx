import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  DollarSign,
  ShoppingBag,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Wallet,
  TrendingUp,
  ArrowUpRight,
  Download,
  Search,
  Sparkles,
  Send,
  ShoppingBasket,
  Headphones,
  Shirt,
  Coffee,
  Plus,
  Truck,
  SlidersHorizontal,
  Bot,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  demoOrders,
  products,
  money,
  initialProfit,
  calculateProfit,
  exportOrders,
  type ProfitInputs,
  type Order,
} from "@/lib/chefox/demo";
import { RevenueChart, StatusChart } from "./charts";
import { PricingCards } from "./public-pages";
function Title({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="dashboard-title-row">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
function OrderTable({
  orders,
  change,
}: {
  orders: Order[];
  change?: (id: string, status: Order["status"]) => void;
}) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>ORDER ID</th>
            <th>CUSTOMER</th>
            <th>PRODUCT</th>
            <th>AMOUNT</th>
            <th>STATUS</th>
            <th>CHANNEL</th>
            {change && <th>ACTION</th>}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="text-primary">#{o.id}</td>
              <td>
                <div className="flex items-center gap-2">
                  <span className="avatar !w-6 !h-6 !text-[8px]">{o.initials}</span>
                  {o.customer}
                </div>
              </td>
              <td>{o.product}</td>
              <td className="font-semibold">{money(o.amount)}</td>
              <td>
                <span className={`status ৳{o.status}`}>{o.status}</span>
              </td>
              <td className="text-muted-foreground">{o.channel}</td>
              {change && (
                <td>
                  <select
                    aria-label={`Status for ৳{o.id}`}
                    className="field-select"
                    value={o.status}
                    onChange={(e) => change(o.id, e.target.value as Order["status"])}
                  >
                    {["Pending", "Processing", "Delivered", "Cancelled", "Returned"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {orders.length === 0 && <p className="empty-note">No orders match your search.</p>}
    </div>
  );
}
function ChartPanel({ period = "month" }: { period?: string }) {
  return (
    <div className="chart-panel">
      <div className="chart-title">
        <div>
          <h3>Revenue overview</h3>
          <p className="mt-1">Your business growth over time</p>
        </div>
        <div className="chart-legend">
          <span>
            <i className="legend-dot" />
            Revenue
          </span>
          <span>
            <i className="legend-dot expenses" />
            Expenses
          </span>
        </div>
      </div>
      <RevenueChart period={period} />
    </div>
  );
}
export function OverviewPage() {
  const [period, setPeriod] = useState("month");
  const metrics = [
    { label: "Total revenue", value: "৳28,450", change: "+18.6%", icon: DollarSign },
    { label: "Total orders", value: "1,248", change: "+12.8%", icon: ShoppingBag },
    { label: "Delivered orders", value: "849", change: "+16.2%", icon: CheckCircle2 },
    { label: "Net profit", value: "৳12,936", change: "+24.2%", icon: TrendingUp },
    { label: "Pending orders", value: "225", change: "18.0% of orders", icon: Clock },
    { label: "Cancelled orders", value: "100", change: "8.0% of orders", icon: XCircle },
    { label: "Returned orders", value: "74", change: "5.9% of orders", icon: RotateCcw },
    { label: "Total expenses", value: "৳15,514", change: "All costs included", icon: Wallet },
  ];
  return (
    <>
      <Title
        title="A good day to grow, Alex ✦"
        description="Here’s what’s happening with your business today."
      >
        <select
          className="field-select"
          aria-label="Report period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="month">This month</option>
          <option value="week">This week</option>
        </select>
        <Button variant="outline" onClick={() => exportOrders(demoOrders)}>
          <Download />
          <span className="hidden sm:inline">Export report</span>
        </Button>
      </Title>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
        {metrics.map((m) => (
          <div className="metric" key={m.label}>
            <div className="metric-label">
              {m.label}
              <m.icon className="text-primary" />
            </div>
            <div className="metric-value">{m.value}</div>
            <div className="metric-change">
              <span>{m.change}</span>
              {m.change.startsWith("+") ? "vs. last month" : ""}
            </div>
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-[1fr_280px] gap-5 mb-6">
        <ChartPanel period={period} />
        <div className="chart-panel">
          <div className="chart-title">
            <h3>Order status</h3>
            <span className="text-xs text-muted-foreground">This month</span>
          </div>
          <StatusChart />
        </div>
      </div>
      <div className="chart-panel !p-0 mb-6">
        <div className="chart-title !mb-0 p-5">
          <h3>Recent orders</h3>
          <Button asChild variant="link" size="sm">
            <Link to="/dashboard/orders">
              View all orders <ArrowUpRight />
            </Link>
          </Button>
        </div>
        <OrderTable orders={demoOrders.slice(0, 4)} />
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="chart-panel">
          <div className="chart-title">
            <h3>Best-selling products</h3>
            <Link to="/dashboard/products" className="text-xs text-primary">
              View products ↗
            </Link>
          </div>
          <ProductList />
        </div>
        <div className="chart-panel">
          <div className="chart-title">
            <h3 className="flex gap-2 items-center">
              <Sparkles className="w-4 h-4 text-primary" />
              AI automation performance
            </h3>
            <span className="status">Sample</span>
          </div>
          <div className="grid grid-cols-3 gap-3 my-7">
            {[
              { v: "3,842", l: "Conversations" },
              { v: "87%", l: "AI resolution rate" },
              { v: "1.2s", l: "Avg. response" },
            ].map((s) => (
              <div key={s.l}>
                <p className="text-xl font-bold">{s.v}</p>
                <p className="text-[10px] text-muted-foreground mt-2">{s.l}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground leading-6">
            Your sample AI assistant resolved 3,342 conversations and helped collect 286 orders this
            month.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/dashboard/inbox">
              Explore AI inbox <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground mt-6">
        Fictional demo data · December 2026 · No external services connected
      </p>
    </>
  );
}
const productIcons = [ShoppingBasket, Headphones, Shirt, Coffee];
function ProductList() {
  return (
    <div className="grid gap-4">
      {products.map((p, i) => {
        const Icon = productIcons[i] ?? ShoppingBasket;
        return (
          <div className="flex items-center gap-3" key={p.name}>
            <div className="product-thumb">
              <Icon className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold">{p.name}</p>
              <p className="text-[10px] text-muted-foreground mt-1">{p.sold} units sold</p>
            </div>
            <b className="text-xs">{money(p.price * p.sold)}</b>
          </div>
        );
      })}
    </div>
  );
}
export function OrdersPage() {
  const [orders, setOrders] = useState(demoOrders);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const filtered = orders.filter(
    (o) =>
      (status === "All" || o.status === status) &&
      `৳{o.id} ৳{o.customer} ৳{o.product}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <Title title="Orders" description="Every order, from conversation to delivery.">
        <Button variant="outline" onClick={() => exportOrders(filtered)}>
          <Download />
          Export
        </Button>
      </Title>
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-40">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            aria-label="Search orders"
            placeholder="Search orders or customers…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter order status"
          className="field-select"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {["All", "Pending", "Processing", "Delivered", "Cancelled", "Returned"].map((s) => (
            <option key={s} value={s}>
              {s === "All" ? "All statuses" : s}
            </option>
          ))}
        </select>
      </div>
      <div className="chart-panel !p-0">
        <OrderTable
          orders={filtered}
          change={(id, next) =>
            setOrders(orders.map((o) => (o.id === id ? { ...o, status: next } : o)))
          }
        />
      </div>
      <p className="text-xs text-muted-foreground mt-4">
        {filtered.length} sample orders · Changes last only while this page is open.
      </p>
    </>
  );
}
export function ProductsPage() {
  const [catalog, setCatalog] = useState(products);
  const [query, setQuery] = useState("");
  return (
    <>
      <Title
        title="Products & inventory"
        description="Your catalog, organized. Your stock, in sight."
      />
      <Input
        aria-label="Search products"
        placeholder="Search your products…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="max-w-md mb-6"
      />
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        {catalog
          .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
          .map((p) => {
            const Icon =
              productIcons[products.findIndex((x) => x.name === p.name)] ?? ShoppingBasket;
            return (
              <article className="feature-card" key={p.name}>
                <div className="h-32 bg-secondary flex items-center justify-center rounded-md mb-6">
                  <Icon className="w-16 h-16 text-amber" strokeWidth={1} />
                </div>
                <span className="text-[10px] text-muted-foreground">{p.category}</span>
                <h3 className="mt-2">{p.name}</h3>
                <div className="flex justify-between mb-5">
                  <b>{money(p.price)}</b>
                  <span className="text-xs text-success">{p.stock} in stock</span>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    setCatalog(
                      catalog.map((x) => (x.name === p.name ? { ...x, stock: x.stock + 10 } : x)),
                    )
                  }
                >
                  <Plus />
                  Restock 10
                </Button>
              </article>
            );
          })}
      </div>
      <p className="text-xs text-muted-foreground mt-5">
        Fictional products. Restocking updates this demo only.
      </p>
    </>
  );
}
const people = ["Olivia Bennett", "Emma Davis", "Noah Martinez"];
export function InboxPage() {
  const [selected, setSelected] = useState(0);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<{ text: string; ai: boolean }[]>([]);
  const [enabled, setEnabled] = useState(true);
  function send() {
    if (!message.trim()) return;
    setMessages([
      ...messages,
      { text: message, ai: false },
      ...(enabled
        ? [
            {
              text: "Thanks for your message! In this demo, the Everyday tote bag is ৳89 and available in stock. Would you like to add it to a sample order?",
              ai: true,
            },
          ]
        : []),
    ]);
    setMessage("");
  }
  return (
    <>
      <Title title="AI Inbox" description="Good conversations. Better customer experiences.">
        <span className="text-xs text-muted-foreground">Demo AI replies</span>
        <Switch
          aria-label="Enable demo AI replies"
          checked={enabled}
          onCheckedChange={setEnabled}
        />
      </Title>
      <div className="inbox">
        <aside className="conversation-list">
          {people.map((p, i) => (
            <Button
              key={p}
              variant={selected === i ? "secondary" : "ghost"}
              className="conversation"
              onClick={() => {
                setSelected(i);
                setMessages([]);
              }}
            >
              <span className="avatar">
                {p
                  .split(" ")
                  .map((x) => x[0])
                  .join("")}
              </span>
              <span className="text-left">
                <b className="text-xs block">{p}</b>
                <span className="text-[10px] text-muted-foreground block mt-2">
                  Is the tote bag available?
                </span>
              </span>
            </Button>
          ))}
        </aside>
        <div className="flex flex-col min-w-0">
          <div className="border-b p-5 flex justify-between gap-3">
            <div>
              <b className="text-sm">{people[selected]}</b>
              <p className="text-[10px] text-muted-foreground mt-2">
                Messenger · Fictional conversation
              </p>
            </div>
            <Bot className="text-primary w-5 h-5" />
          </div>
          <div className="p-5 flex-1 grid content-start gap-4 max-h-[480px] overflow-auto">
            <div className="chat-bubble">Hi! Is the Everyday tote bag still available?</div>
            <div className="chat-bubble ai">
              Hi there! Yes, the Everyday tote bag is available for ৳89. It’s perfect for your daily
              essentials. Would you like to place an order?
            </div>
            {messages.map((m, i) => (
              <div key={i} className={`chat-bubble ৳{m.ai ? "ai" : ""}`}>
                {m.text}
              </div>
            ))}
          </div>
          <form
            className="p-4 border-t flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <Input
              aria-label="Demo message"
              placeholder="Write a fictional message…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <Button size="icon" type="submit" aria-label="Send demo message">
              <Send />
            </Button>
          </form>
        </div>
      </div>
      <p className="text-xs text-muted-foreground mt-5">
        Replies are scripted demonstrations, not a connected AI or Messenger service.
      </p>
    </>
  );
}
export function CourierPage() {
  const [dispatched, setDispatched] = useState<string[]>([]);
  return (
    <>
      <Title
        title="Courier management"
        description="Keep every delivery moving in the right direction."
      />
      <div className="demo-notice mb-6">
        Courier APIs are not connected. Dispatching below simulates a shipment only.
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {demoOrders
          .filter((o) => o.status === "Pending" || o.status === "Processing")
          .map((o) => (
            <article className="feature-card" key={o.id}>
              <div className="flex justify-between">
                <div className="feature-icon">
                  <Truck />
                </div>
                <span className={`status ৳{dispatched.includes(o.id) ? "Delivered" : "Pending"}`}>
                  {dispatched.includes(o.id) ? "Demo dispatched" : "Awaiting dispatch"}
                </span>
              </div>
              <h3>
                #{o.id} · {o.customer}
              </h3>
              <p>
                {o.product} · {money(o.amount)}
                <br />
                Sample standard delivery · Estimated cost ৳8
              </p>
              <Button
                className="mt-5"
                disabled={dispatched.includes(o.id)}
                onClick={() => setDispatched([...dispatched, o.id])}
              >
                <Truck />
                {dispatched.includes(o.id) ? "Shipment simulated" : "Simulate dispatch"}
              </Button>
            </article>
          ))}
      </div>
    </>
  );
}
export function AnalyticsPage() {
  const [period, setPeriod] = useState("month");
  return (
    <>
      <Title
        title="Business analytics"
        description="Turn your numbers into your next smart decision."
      >
        <select
          className="field-select"
          aria-label="Analytics period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="month">Monthly view</option>
          <option value="week">Weekly view</option>
        </select>
      </Title>
      <ChartPanel period={period} />
      <div className="grid lg:grid-cols-2 gap-5 mt-6">
        <div className="chart-panel">
          <div className="chart-title">
            <h3>Monthly sales report</h3>
            <span className="status">December 2026</span>
          </div>
          <div className="divide-y divide-border">
            {[
              ["Gross revenue", "৳28,450"],
              ["Total orders", "1,248"],
              ["Average order value", "৳22.80"],
              ["AI-assisted orders", "286"],
              ["Returning customers", "32%"],
            ].map(([k, v]) => (
              <div key={k} className="py-4 flex justify-between text-sm">
                <span className="text-muted-foreground">{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="chart-panel">
          <div className="chart-title">
            <h3>Customer insights</h3>
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <p className="text-muted-foreground text-sm leading-7 mb-6">
            In the fictional sample, accessories lead sales and Messenger is the busiest
            conversation channel.
          </p>
          <ProductList />
        </div>
      </div>
    </>
  );
}
export function ProfitPage() {
  const [values, setValues] = useState<ProfitInputs>(initialProfit);
  const fields: { key: keyof ProfitInputs; label: string }[] = [
    { key: "revenue", label: "Revenue" },
    { key: "productCost", label: "Product cost" },
    { key: "deliveryExpenses", label: "Delivery expenses" },
    { key: "paymentFees", label: "Payment fees" },
    { key: "otherExpenses", label: "Other expenses" },
    { key: "returnLosses", label: "Return losses" },
  ];
  const profit = calculateProfit(values);
  return (
    <>
      <Title
        title="Profit & expenses"
        description="Every cost accounted for. Every calculation in the open."
      >
        <Button variant="outline" onClick={() => setValues(initialProfit)}>
          Reset sample
        </Button>
      </Title>
      <div className="grid lg:grid-cols-[1fr_350px] gap-6">
        <div className="chart-panel">
          <h3 className="font-semibold mb-6">Monthly financial inputs</h3>
          <div className="grid sm:grid-cols-2 gap-5">
            {fields.map((f) => (
              <label key={f.key}>
                <span className="form-label">{f.label} (৳)</span>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  aria-label={f.label}
                  value={values[f.key]}
                  onChange={(e) =>
                    setValues({ ...values, [f.key]: Math.max(0, Number(e.target.value)) })
                  }
                />
              </label>
            ))}
          </div>
          <p className="demo-notice mt-6">
            These are sample financial inputs, not connected accounting records.
          </p>
        </div>
        <div className="chart-panel">
          <h3 className="font-semibold mb-5">Your profit breakdown</h3>
          {fields.map((f, i) => (
            <div key={f.key} className="flex justify-between border-b py-3 text-xs">
              <span className="text-muted-foreground">
                {i === 0 ? "" : "− "}
                {f.label}
              </span>
              <span>{money(values[f.key])}</span>
            </div>
          ))}
          <div className="pt-5">
            <p className="text-xs text-muted-foreground">Net profit</p>
            <p
              data-testid="net-profit"
              className={`text-4xl font-bold mt-3 ৳{profit >= 0 ? "text-success" : "text-destructive"}`}
            >
              {money(profit)}
            </p>
            <p className="text-xs text-muted-foreground mt-3">
              {values.revenue > 0 ? ((profit / values.revenue) * 100).toFixed(1) : "0.0"}% profit
              margin
            </p>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground mt-6 leading-6">
        Revenue − Product Cost − Delivery Expenses − Payment Fees − Other Expenses − Return Losses =
        Net Profit
      </p>
    </>
  );
}
export function SubscriptionPage() {
  return (
    <>
      <Title title="Subscription" description="Choose your next chapter of growth." />
      <div className="demo-notice mb-8">
        You’re exploring a free demo workspace. No subscription or payment gateway is connected.
      </div>
      <PricingCards />
    </>
  );
}
export function SettingsPage() {
  const [name, setName] = useState("Bloom & Co.");
  const [saved, setSaved] = useState(false);
  const [toggles, setToggles] = useState([true, true, false]);
  return (
    <>
      <Title title="Workspace settings" description="A workspace that works your way." />
      <div className="max-w-2xl">
        <form
          className="chart-panel mb-6"
          onSubmit={(e) => {
            e.preventDefault();
            setSaved(true);
          }}
        >
          <h3 className="font-semibold mb-6">Business preferences</h3>
          <label className="form-label" htmlFor="business-name">
            Demo business name
          </label>
          <Input
            id="business-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            required
            className="mb-5"
          />
          <label className="form-label" htmlFor="currency">
            Currency
          </label>
          <select id="currency" className="field-select w-full mb-5">
            <option>BDT · Bangladeshi Taka (৳)</option>
          </select>
          <Button type="submit">Apply demo preferences</Button>
          {saved && (
            <p role="status" className="text-success text-xs mt-4">
              Demo preferences applied for this page only.
            </p>
          )}
        </form>
        <div className="chart-panel">
          <h3 className="font-semibold mb-3">Automation preferences</h3>
          {[
            {
              title: "AI reply assistance",
              copy: "Simulate suggested responses to customer messages.",
            },
            {
              title: "Order notifications",
              copy: "Show demo order notifications in your workspace.",
            },
            { title: "Low stock reminders", copy: "Enable sample inventory alerts." },
          ].map((t, i) => (
            <div className="switch-row" key={t.title}>
              <div>
                <h3>{t.title}</h3>
                <p>{t.copy}</p>
              </div>
              <Switch
                aria-label={t.title}
                checked={toggles[i] ?? false}
                onCheckedChange={(v) => setToggles(toggles.map((x, j) => (j === i ? v : x)))}
              />
            </div>
          ))}
        </div>
        <div className="chart-panel mt-6">
          <h3 className="font-semibold mb-4">Integration status</h3>
          {[
            "Secure authentication",
            "Facebook Graph API",
            "n8n automation",
            "Courier APIs",
            "Payment gateway",
            "Instagram",
            "WhatsApp",
          ].map((s) => (
            <div key={s} className="flex justify-between py-3 border-b text-xs">
              <span>{s}</span>
              <span className="text-muted-foreground">Not connected</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
