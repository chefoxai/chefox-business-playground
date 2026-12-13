import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Archive, PackagePlus, RefreshCw, Search, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/chefox/api";

type Product = {
  id: string;
  name: string;
  sku: string | null;
  category: string;
  description: string | null;
  price: number | string;
  cost_price: number | string;
  stock: number;
};

type OrderItem = {
  id?: string;
  productId?: string;
  productName: string;
  quantity: number;
  unitPrice: number | string;
  unitCost: number | string;
  lineTotal: number | string;
};

type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  channel: "manual" | "messenger" | "website";
  status: "Pending" | "Processing" | "Delivered" | "Cancelled" | "Returned";
  subtotal: number | string;
  delivery_fee: number | string;
  total: number | string;
  created_at: string;
  items: OrderItem[];
};

const money = (value: number | string) =>
  new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 2 }).format(Number(value || 0));

function PageTitle({ title, description }: { title: string; description: string }) {
  return <div className="dashboard-title-row mb-6"><div><h1>{title}</h1><p>{description}</p></div></div>;
}

export function LiveProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", sku: "", category: "", price: "", costPrice: "", stock: "" });
  const [form, setForm] = useState({ name: "", sku: "", category: "General", price: "", costPrice: "0", stock: "0" });

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest<{ products: Product[] }>("/api/products");
      setProducts(result.products);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadProducts(); }, []);

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/products", {
        method: "POST",
        body: JSON.stringify({ ...form, price: Number(form.price), costPrice: Number(form.costPrice), stock: Number(form.stock) }),
      });
      setForm({ name: "", sku: "", category: "General", price: "", costPrice: "0", stock: "0" });
      setNotice("Product saved to your catalog.");
      await loadProducts();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the product.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(product: Product) {
    setEditingId(product.id);
    setEditForm({ name: product.name, sku: product.sku || "", category: product.category, price: String(product.price), costPrice: String(product.cost_price), stock: String(product.stock) });
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, productId: string) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/products/" + encodeURIComponent(productId), {
        method: "PATCH",
        body: JSON.stringify({ ...editForm, price: Number(editForm.price), costPrice: Number(editForm.costPrice), stock: Number(editForm.stock) }),
      });
      setEditingId(null);
      setNotice("Product details updated.");
      await loadProducts();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update the product.");
    } finally {
      setSaving(false);
    }
  }

  async function restock(product: Product) {
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/products/" + encodeURIComponent(product.id), {
        method: "PATCH",
        body: JSON.stringify({ stock: product.stock + 10 }),
      });
      setNotice(product.name + " restocked by 10 units.");
      await loadProducts();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update stock.");
    }
  }

  async function archive(product: Product) {
    if (!window.confirm("Archive " + product.name + "? Existing order history will be kept.")) return;
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/products/" + encodeURIComponent(product.id), { method: "DELETE" });
      setNotice("Product archived.");
      await loadProducts();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not archive the product.");
    }
  }

  const filtered = useMemo(() => products.filter((product) =>
    [product.name, product.sku || "", product.category].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [products, query]);

  return (
    <>
      <PageTitle title="Products & inventory" description="Manage your own catalog and live stock levels." />
      <form onSubmit={addProduct} className="chart-panel mb-6">
        <h2 className="font-semibold mb-4 flex items-center gap-2"><PackagePlus className="w-4 h-4 text-primary" /> Add a product</h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3">
          <label className="text-xs">Product name<Input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="text-xs">SKU (optional)<Input maxLength={80} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></label>
          <label className="text-xs">Category<Input maxLength={80} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
          <label className="text-xs">Selling price (BDT)<Input required type="number" min="0.01" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
          <label className="text-xs">Unit cost (BDT)<Input required type="number" min="0" step="0.01" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} /></label>
          <label className="text-xs">Opening stock<Input required type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
        </div>
        <Button type="submit" disabled={saving} className="mt-4">{saving ? "Saving…" : "Save product"}</Button>
      </form>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-48"><Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" /><Input aria-label="Search products" placeholder="Search your catalog…" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <Button variant="outline" onClick={() => void loadProducts()} disabled={loading}><RefreshCw className="w-4 h-4" /> Refresh</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      {notice && <p role="status" className="text-sm text-success mb-4">{notice}</p>}
      {loading ? <p className="text-sm text-muted-foreground">Loading your catalog…</p> : filtered.length === 0 ? <div className="chart-panel text-center text-sm text-muted-foreground">{query ? "No matching products." : "Your catalog is empty. Add your first product above."}</div> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((product) => (
            <article className="feature-card" key={product.id}>
              {editingId === product.id ? (
                <form onSubmit={(event) => void saveEdit(event,product.id)} className="space-y-3">
                  <label className="text-xs">Product name<Input required maxLength={120} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name:e.target.value })} /></label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs">SKU<Input maxLength={80} value={editForm.sku} onChange={(e) => setEditForm({ ...editForm, sku:e.target.value })} /></label>
                    <label className="text-xs">Category<Input maxLength={80} value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category:e.target.value })} /></label>
                    <label className="text-xs">Selling price<Input required type="number" min="0.01" step="0.01" value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price:e.target.value })} /></label>
                    <label className="text-xs">Unit cost<Input required type="number" min="0" step="0.01" value={editForm.costPrice} onChange={(e) => setEditForm({ ...editForm, costPrice:e.target.value })} /></label>
                    <label className="text-xs">Stock<Input required type="number" min="0" step="1" value={editForm.stock} onChange={(e) => setEditForm({ ...editForm, stock:e.target.value })} /></label>
                  </div>
                  <div className="flex gap-2"><Button type="submit" size="sm" disabled={saving}>Save changes</Button><Button type="button" size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button></div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3"><div><span className="text-xs text-muted-foreground">{product.category}</span><h3 className="mt-1">{product.name}</h3></div><span className={product.stock > 0 ? "status" : "status Cancelled"}>{product.stock} in stock</span></div>
                  {product.sku && <p className="text-xs text-muted-foreground mt-2">SKU: {product.sku}</p>}
                  <p className="text-lg font-bold mt-5">{money(product.price)}</p><p className="text-xs text-muted-foreground mt-1">Unit cost: {money(product.cost_price)}</p>
                  <div className="flex gap-2 mt-5"><Button variant="outline" className="flex-1" onClick={() => startEdit(product)}>Edit</Button><Button variant="outline" className="flex-1" onClick={() => void restock(product)}>Restock +10</Button><Button variant="ghost" onClick={() => void archive(product)} aria-label={"Archive " + product.name}><Archive className="w-4 h-4" /></Button></div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground mt-5">Your catalog is private to your Chefox account. Orders reduce stock automatically.</p>
    </>
  );
}

export function LiveOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ customerName: "", customerPhone: "", deliveryAddress: "", productId: "", quantity: "1" });

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [orderResult, productResult] = await Promise.all([
        apiRequest<{ orders: Order[] }>("/api/orders"),
        apiRequest<{ products: Product[] }>("/api/products"),
      ]);
      setOrders(orderResult.orders);
      setProducts(productResult.products);
      setForm((current) => ({ ...current, productId: current.productId || productResult.products[0]?.id || "" }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your orders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadData(); }, []);

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ order: Order }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          deliveryAddress: form.deliveryAddress,
          channel: "manual",
          items: [{ productId: form.productId, quantity: Number(form.quantity) }],
        }),
      });
      setNotice("Order " + result.order.order_number + " created. Inventory has been updated.");
      setForm({ customerName: "", customerPhone: "", deliveryAddress: "", productId: products[0]?.id || "", quantity: "1" });
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the order.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(order: Order, nextStatus: Order["status"]) {
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/orders/" + encodeURIComponent(order.id), {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice("Order status updated.");
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update order status.");
    }
  }

  const filtered = useMemo(() => orders.filter((order) =>
    (statusFilter === "All" || order.status === statusFilter) &&
    [order.order_number, order.customer_name, order.customer_phone, ...order.items.map((item) => item.productName)].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [orders, query, statusFilter]);

  return (
    <>
      <PageTitle title="Orders" description="Create and track real orders stored in your account." />
      <form onSubmit={createOrder} className="chart-panel mb-6">
        <h2 className="font-semibold mb-4 flex items-center gap-2"><ShoppingCart className="w-4 h-4 text-primary" /> Create an order</h2>
        {products.length === 0 ? <p className="text-sm text-muted-foreground">Add a product in Products & inventory before creating an order.</p> : (
          <>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs">Customer name<Input required maxLength={120} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} /></label>
              <label className="text-xs">Customer mobile<Input required inputMode="numeric" pattern="01[3-9][0-9]{8}" placeholder="01XXXXXXXXX" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} /></label>
              <label className="text-xs sm:col-span-2">Delivery address<Input required minLength={5} maxLength={500} value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} /></label>
              <label className="text-xs">Product<select className="field-select w-full mt-1" required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {money(product.price)} · stock {product.stock}</option>)}</select></label>
              <label className="text-xs">Quantity<Input required type="number" min="1" step="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></label>
            </div>
            <Button type="submit" disabled={saving || !form.productId} className="mt-4">{saving ? "Creating…" : "Create order"}</Button>
          </>
        )}
      </form>
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="flex-1 min-w-48"><Input aria-label="Search orders" placeholder="Search order, customer or product…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select aria-label="Filter order status" className="field-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>{["All","Pending","Processing","Delivered","Cancelled","Returned"].map((status) => <option key={status}>{status}</option>)}</select>
        <Button variant="outline" onClick={() => void loadData()} disabled={loading}><RefreshCw className="w-4 h-4" /> Refresh</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      {notice && <p role="status" className="text-sm text-success mb-4">{notice}</p>}
      <div className="chart-panel !p-0">
        {loading ? <p className="p-5 text-sm text-muted-foreground">Loading your orders…</p> : filtered.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No orders found.</p> : (
          <div className="table-scroll"><table className="data-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th><th>DATE</th></tr></thead><tbody>
            {filtered.map((order) => <tr key={order.id}><td className="text-primary">#{order.order_number}</td><td><b>{order.customer_name}</b><div className="text-xs text-muted-foreground">{order.customer_phone}</div></td><td>{order.items.map((item) => item.productName + " × " + item.quantity).join(", ")}</td><td className="font-semibold">{money(order.total)}</td><td><select aria-label={"Status for " + order.order_number} className="field-select" value={order.status} onChange={(e) => void changeStatus(order, e.target.value as Order["status"])}>{["Pending","Processing","Delivered","Cancelled","Returned"].map((status) => <option key={status}>{status}</option>)}</select></td><td className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString("en-BD")}</td></tr>)}
          </tbody></table></div>
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-4">{filtered.length} orders shown · Records are private to your account.</p>
    </>
  );
}

export function LiveOverviewPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ orders: Order[] }>("/api/orders"),
      apiRequest<{ products: Product[] }>("/api/products"),
    ]).then(([orderResult, productResult]) => {
      if (!active) return;
      setOrders(orderResult.orders);
      setProducts(productResult.products);
    }).catch((caught) => {
      if (active) setError(caught instanceof Error ? caught.message : "Could not load your workspace.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const pending = orders.filter((order) => order.status === "Pending" || order.status === "Processing").length;
  const delivered = orders.filter((order) => order.status === "Delivered").length;
  const grossOrderValue = orders.filter((order) => order.status !== "Cancelled" && order.status !== "Returned").reduce((sum, order) => sum + Number(order.total), 0);
  const deliveredValue = orders.filter((order) => order.status === "Delivered").reduce((sum, order) => sum + Number(order.total), 0);
  // Gross profit is calculated only from delivered order line items, using the
  // unit cost snapshot saved with each order rather than today's product cost.
  const deliveredGrossProfit = orders
    .filter((order) => order.status === "Delivered")
    .reduce((orderTotal, order) => orderTotal + order.items.reduce(
      (itemTotal, item) => itemTotal + Number(item.lineTotal) - Number(item.unitCost) * item.quantity,
      0,
    ), 0);
  const lowStock = products.filter((product) => product.stock <= 5).length;
  const metrics = [
    { label: "Total orders", value: orders.length.toLocaleString("en-BD") },
    { label: "Gross order value", value: money(grossOrderValue) },
    { label: "Delivered orders", value: delivered.toLocaleString("en-BD") },
    { label: "Delivered value", value: money(deliveredValue) },
    { label: "Delivered gross profit", value: money(deliveredGrossProfit) },
    { label: "Pending / processing", value: pending.toLocaleString("en-BD") },
    { label: "Products in catalog", value: products.length.toLocaleString("en-BD") },
    { label: "Low-stock products", value: lowStock.toLocaleString("en-BD") },
  ];

  return (
    <>
      <PageTitle title="Your business overview" description="Live totals from your saved orders and product catalog." />
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      {loading ? <p className="text-sm text-muted-foreground">Loading your business data…</p> : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-3">
            {metrics.map((metric) => <div className="metric" key={metric.label}><div className="metric-label">{metric.label}</div><div className="metric-value">{metric.value}</div></div>)}
          </div>
          <p className="text-xs text-muted-foreground mb-6">Gross profit uses the saved product cost on delivered orders. It excludes delivery expenses, payment fees, advertising and other operating costs.</p>
          <div className="chart-panel !p-0">
            <div className="chart-title !mb-0 p-5"><h2>Recent orders</h2><Button asChild variant="link" size="sm"><Link to="/dashboard/orders">View all orders <ShoppingCart className="w-4 h-4" /></Link></Button></div>
            {orders.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No orders yet. Add products and create your first order.</p> : (
              <div className="table-scroll"><table className="data-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>TOTAL</th><th>STATUS</th></tr></thead><tbody>
                {orders.slice(0, 6).map((order) => <tr key={order.id}><td className="text-primary">#{order.order_number}</td><td>{order.customer_name}</td><td className="font-semibold">{money(order.total)}</td><td><span className="status">{order.status}</span></td></tr>)}
              </tbody></table></div>
            )}
          </div>
          <div className="chart-panel mt-6">
            <div className="chart-title"><h2>Inventory watch</h2><Button asChild variant="link" size="sm"><Link to="/dashboard/products">Manage products</Link></Button></div>
            {products.length === 0 ? <p className="text-sm text-muted-foreground">Your product catalog is empty.</p> : products.slice(0, 5).map((product) => <div key={product.id} className="flex items-center justify-between gap-3 py-3 border-b last:border-0"><div><p className="text-sm font-semibold">{product.name}</p><p className="text-xs text-muted-foreground">{money(product.price)}</p></div><span className={product.stock <= 5 ? "status Cancelled" : "status"}>{product.stock} in stock</span></div>)}
          </div>
        </>
      )}
    </>
  );
}

type InboxEvent = {
  message_id: string;
  sender_id: string;
  message_text: string;
  status: "received" | "forwarded" | "failed" | "pending";
  received_at: string;
  processed_at: string | null;
  page_name: string;
  page_id: string;
};

export function LiveInboxPage() {
  const [events, setEvents] = useState<InboxEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState<string | null>(null);

  async function retryEvent(messageId: string) {
    setRetrying(messageId);
    setError("");
    try {
      await apiRequest("/api/inbox/events/" + encodeURIComponent(messageId) + "/retry", { method: "POST" });
      const result = await apiRequest<{ events: InboxEvent[] }>("/api/inbox/events");
      setEvents(result.events);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not retry Messenger event.");
    } finally {
      setRetrying(null);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest<{ events: InboxEvent[] }>("/api/inbox/events")
      .then((result) => { if (active) setEvents(result.events); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load Messenger activity."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <>
      <PageTitle title="Messenger activity" description="Verified incoming messages received by your connected Facebook Pages." />
      <div className="demo-notice mb-5">This is an incoming-message activity log. Live two-way conversation controls and human handover are not available in this release. AI replies require the shared n8n workflow to be imported and activated.</div>
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      <div className="chart-panel !p-0">
        {loading ? <p className="p-5 text-sm text-muted-foreground">Loading Messenger activity…</p> : events.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No verified Messenger messages have arrived yet. Connect a Facebook Page and configure its Meta webhook.</p> : (
          <div className="divide-y divide-border">
            {events.map((event) => <article key={event.message_id} className="p-5">
              <div className="flex flex-wrap justify-between gap-3 mb-3">
                <div><p className="font-semibold text-sm">{event.page_name}</p><p className="text-xs text-muted-foreground mt-1">Sender ID: {event.sender_id}</p></div>
                <div className="text-right"><span className="status">{event.status}</span><p className="text-[10px] text-muted-foreground mt-2">{new Date(event.received_at).toLocaleString("en-BD")}</p></div>
              </div>
              <p className="text-sm whitespace-pre-wrap">{event.message_text}</p>
              <div className="flex flex-wrap items-center justify-between gap-3 mt-3"><p className="text-[10px] text-muted-foreground">Message ID: {event.message_id}</p>{["failed","pending","received"].includes(event.status) && <Button size="sm" variant="outline" disabled={retrying === event.message_id} onClick={() => void retryEvent(event.message_id)}>{retrying === event.message_id ? "Retrying…" : "Retry automation"}</Button>}</div>
            </article>)}
          </div>
        )}
      </div>
    </>
  );
}

type SubscriptionSummary = {
  id: string;
  status: string;
  amount_bdt: number;
  billing_cycle: string;
  current_period_end: string | null;
  plans?: { name: string };
};

export function LiveSubscriptionPage() {
  const [subscriptions, setSubscriptions] = useState<SubscriptionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    apiRequest<{ subscriptions: SubscriptionSummary[] }>("/api/account/overview")
      .then((result) => { if (active) setSubscriptions(result.subscriptions); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load subscription details."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const current = subscriptions.find((item) => item.status === "active");
  return (
    <>
      <PageTitle title="Subscription & billing" description="Review your package and payment approval status." />
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      <div className="chart-panel mb-6">
        {loading ? <p className="text-sm text-muted-foreground">Loading subscription…</p> : current ? (
          <>
            <span className="status">Active package</span>
            <h2 className="text-2xl font-bold mt-3">{current.plans?.name || "Chefox package"}</h2>
            <p className="text-sm text-muted-foreground mt-2">{money(current.amount_bdt)} · {current.billing_cycle}</p>
            {current.current_period_end && <p className="text-sm mt-4">Valid until {new Date(current.current_period_end).toLocaleDateString("en-BD")}</p>}
          </>
        ) : <><h2 className="font-semibold text-lg">No active package</h2><p className="text-sm text-muted-foreground mt-2">Choose a package and submit your bKash or Nagad transaction for admin review.</p></>}
        <Button asChild className="mt-5"><Link to="/account">Manage package and payments</Link></Button>
      </div>
      <div className="chart-panel !p-0">
        <div className="p-5 border-b"><h2 className="font-semibold">Payment history</h2></div>
        {loading ? <p className="p-5 text-sm text-muted-foreground">Loading payment history…</p> : subscriptions.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No payment submissions yet.</p> : (
          <div className="table-scroll"><table className="data-table"><thead><tr><th>PACKAGE</th><th>AMOUNT</th><th>BILLING</th><th>STATUS</th><th>VALID UNTIL</th></tr></thead><tbody>
            {subscriptions.map((item) => <tr key={item.id}><td>{item.plans?.name || "Package"}</td><td>{money(item.amount_bdt)}</td><td>{item.billing_cycle}</td><td><span className="status">{item.status.replaceAll("_", " ")}</span></td><td>{item.current_period_end ? new Date(item.current_period_end).toLocaleDateString("en-BD") : "—"}</td></tr>)}
          </tbody></table></div>
        )}
      </div>
    </>
  );
}

export function LiveAnalyticsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    apiRequest<{ orders: Order[] }>("/api/orders")
      .then((result) => { if (active) setOrders(result.orders); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load sales analytics."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const statuses = ["Pending","Processing","Delivered","Cancelled","Returned"] as const;
  const topProducts = new Map<string,{ quantity:number; sales:number }>();
  for (const order of orders) {
    if (order.status === "Cancelled" || order.status === "Returned") continue;
    for (const item of order.items) {
      const current = topProducts.get(item.productName) || { quantity:0,sales:0 };
      current.quantity += Number(item.quantity);
      current.sales += Number(item.lineTotal);
      topProducts.set(item.productName,current);
    }
  }
  return (
    <>
      <PageTitle title="Sales analytics" description="Live order performance from your customer workspace." />
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      {loading ? <p className="text-sm text-muted-foreground">Loading sales analytics…</p> : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-5 gap-3 mb-6">
            {statuses.map((status) => <div className="metric" key={status}><div className="metric-label">{status} orders</div><div className="metric-value">{orders.filter((order) => order.status === status).length}</div></div>)}
          </div>
          <div className="chart-panel mb-6"><h2 className="font-semibold mb-4">Order value by status</h2>{statuses.map((status) => {
            const total = orders.filter((order) => order.status === status).reduce((sum, order) => sum + Number(order.total),0);
            return <div key={status} className="flex items-center justify-between gap-4 py-3 border-b last:border-0"><span className="text-sm">{status}</span><b className="text-sm">{money(total)}</b></div>;
          })}</div>
          <div className="chart-panel"><h2 className="font-semibold mb-4">Best-selling products</h2>{[...topProducts.entries()].sort((a,b)=>b[1].quantity-a[1].quantity).slice(0,10).map(([name,data])=><div key={name} className="flex items-center justify-between gap-4 py-3 border-b last:border-0"><div><p className="text-sm font-semibold">{name}</p><p className="text-xs text-muted-foreground">{data.quantity} units</p></div><b className="text-sm">{money(data.sales)}</b></div>)}{topProducts.size===0 && <p className="text-sm text-muted-foreground">Product sales will appear after your first order.</p>}</div>
        </>
      )}
    </>
  );
}

export function LiveProfitPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    apiRequest<{ orders: Order[] }>("/api/orders")
      .then((result) => { if (active) setOrders(result.orders); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load profit data."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const delivered = orders.filter((order) => order.status === "Delivered");
  const revenue = delivered.reduce((sum,order)=>sum+Number(order.subtotal),0);
  const cost = delivered.reduce((sum,order)=>sum+order.items.reduce((itemSum,item)=>itemSum+Number(item.unitCost||0)*Number(item.quantity),0),0);
  const grossProfit = revenue-cost;
  return (
    <>
      <PageTitle title="Gross profit" description="Delivered sales minus the product cost snapshots saved with each order." />
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      {loading ? <p className="text-sm text-muted-foreground">Calculating gross profit…</p> : (
        <>
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
            <div className="metric"><div className="metric-label">Delivered sales</div><div className="metric-value">{money(revenue)}</div></div>
            <div className="metric"><div className="metric-label">Product cost</div><div className="metric-value">{money(cost)}</div></div>
            <div className="metric"><div className="metric-label">Gross profit</div><div className="metric-value">{money(grossProfit)}</div></div>
            <div className="metric"><div className="metric-label">Gross margin</div><div className="metric-value">{revenue > 0 ? ((grossProfit/revenue)*100).toFixed(1) : "0.0"}%</div></div>
          </div>
          <div className="demo-notice">This is gross profit only. Delivery expenses, payment fees, advertising, rent, salaries and return losses are not included yet. Set a realistic unit cost on every product for accurate reporting.</div>
        </>
      )}
    </>
  );
}

type SettingsSummary = {
  profile: { full_name: string; username: string; email: string };
  subscriptions: SubscriptionSummary[];
  pages: { id:string; page_name:string; status:string; webhook_subscribed:boolean }[];
  plans: { slug:string; max_pages:number; max_products:number; monthly_ai_messages:number }[];
  usage: { products:number; pages:number; monthly_ai_messages:number };
  storeSettings: { delivery_fee_bdt:number|string; free_delivery_threshold_bdt:number|string|null };
};

export function LiveSettingsPage() {
  const [data, setData] = useState<SettingsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliveryForm, setDeliveryForm] = useState({ fee: "0", freeThreshold: "" });
  useEffect(() => {
    let active = true;
    Promise.all([apiRequest<Omit<SettingsSummary,"storeSettings">>("/api/account/overview"),apiRequest<{ settings: SettingsSummary["storeSettings"] }>("/api/store/settings")])
      .then(([account,store]) => { if (active) { setData({ ...account, storeSettings:store.settings }); setDeliveryForm({ fee:String(store.settings.delivery_fee_bdt ?? 0), freeThreshold:store.settings.free_delivery_threshold_bdt === null ? "" : String(store.settings.free_delivery_threshold_bdt) }); } })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load account settings."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function saveDeliverySettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingDelivery(true);
    setError("");
    try {
      const result = await apiRequest<{ settings: SettingsSummary["storeSettings"] }>("/api/store/settings", {
        method: "PATCH",
        body: JSON.stringify({ deliveryFee:Number(deliveryForm.fee), freeDeliveryThreshold:deliveryForm.freeThreshold === "" ? null : Number(deliveryForm.freeThreshold) }),
      });
      setData((current) => current ? { ...current, storeSettings:result.settings } : current);
      setDeliveryForm({ fee:String(result.settings.delivery_fee_bdt), freeThreshold:result.settings.free_delivery_threshold_bdt === null ? "" : String(result.settings.free_delivery_threshold_bdt) });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save delivery settings.");
    } finally {
      setSavingDelivery(false);
    }
  }

  return (
    <>
      <PageTitle title="Account & integrations" description="Review your profile, active package and connected Pages." />
      {error && <p role="alert" className="text-sm text-destructive mb-4">{error}</p>}
      {loading ? <p className="text-sm text-muted-foreground">Loading account settings…</p> : data && (
        <>
        <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 mb-5">
          <div className="metric"><div className="metric-label">Products used</div><div className="metric-value">{data.usage.products}</div></div>
          <div className="metric"><div className="metric-label">Facebook Pages connected</div><div className="metric-value">{data.usage.pages}</div></div>
          <div className="metric"><div className="metric-label">AI messages this month</div><div className="metric-value">{data.usage.monthly_ai_messages}</div></div>
        </div>
        <div className="chart-panel mb-5">
          <h2 className="font-semibold mb-2">Delivery pricing</h2>
          <p className="text-xs text-muted-foreground mb-4">Set the flat delivery charge for manual and Messenger-created orders. Leave the free-delivery threshold blank to always charge the flat fee.</p>
          <form onSubmit={(event) => void saveDeliverySettings(event)} className="grid sm:grid-cols-3 gap-3 items-end">
            <label className="text-xs">Delivery fee (BDT)<Input required type="number" min="0" max="100000" step="0.01" value={deliveryForm.fee} onChange={(event) => setDeliveryForm({ ...deliveryForm, fee:event.target.value })} /></label>
            <label className="text-xs">Free delivery from (BDT)<Input type="number" min="0.01" max="10000000" step="0.01" placeholder="No free delivery" value={deliveryForm.freeThreshold} onChange={(event) => setDeliveryForm({ ...deliveryForm, freeThreshold:event.target.value })} /></label>
            <Button type="submit" disabled={savingDelivery}>{savingDelivery ? "Saving…" : "Save delivery pricing"}</Button>
          </form>
        </div>
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="chart-panel"><h2 className="font-semibold mb-4">Account profile</h2><div className="py-3 border-b"><p className="text-xs text-muted-foreground">Name</p><p className="text-sm mt-1">{data.profile.full_name}</p></div><div className="py-3 border-b"><p className="text-xs text-muted-foreground">Username</p><p className="text-sm mt-1">@{data.profile.username}</p></div><div className="py-3"><p className="text-xs text-muted-foreground">Email</p><p className="text-sm mt-1">{data.profile.email}</p></div><Button asChild className="mt-4"><Link to="/account">Manage account and payments</Link></Button></div>
          <div className="chart-panel"><h2 className="font-semibold mb-4">Connected Facebook Pages</h2>{data.pages.length ? data.pages.map((page)=><div key={page.id} className="py-3 border-b last:border-0"><p className="text-sm font-semibold">{page.page_name}</p><p className="text-xs text-muted-foreground mt-1">{page.status} · {page.webhook_subscribed ? "Webhook subscribed" : "Webhook needs setup"}</p></div>) : <p className="text-sm text-muted-foreground">No Pages connected yet.</p>}<Button asChild variant="outline" className="mt-4"><Link to="/account">Connect Facebook Page</Link></Button></div>
        </div>
        </>
      )}
    </>
  );
}

export function LiveCourierPage() {
  return (
    <>
      <PageTitle title="Courier integrations" description="Connect delivery providers when your merchant accounts are ready." />
      <div className="chart-panel max-w-2xl">
        <span className="status">Not connected</span>
        <h2 className="text-xl font-bold mt-4">No courier booking is active</h2>
        <p className="text-sm text-muted-foreground leading-7 mt-3">Steadfast, Pathao Courier and other delivery APIs are not connected to this workspace yet. Chefox will not claim a shipment has been booked or invent a tracking number.</p>
        <p className="text-sm mt-4">Your orders and delivery addresses remain available in the Orders section while courier integration is pending.</p>
        <Button asChild variant="outline" className="mt-5"><Link to="/dashboard/orders">View orders</Link></Button>
      </div>
    </>
  );
}
