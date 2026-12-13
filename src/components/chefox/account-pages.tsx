import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Facebook, Package, ShieldCheck, UserRound, Trash2 } from "lucide-react";
import { getAccountOverview, getAdminOverview, reviewSubscription, startFacebookConnection, submitPurchase, updatePageAutomation, disconnectFacebookPage, retryFacebookPageWebhook, updateSupportRequest, deleteCustomerAccount } from "@/lib/chefox/account.functions";
import { bdt } from "@/lib/chefox/plans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteShell, PageTitle } from "./site-shell";

export const accountQueryOptions = queryOptions({
  queryKey: ["account-overview"],
  queryFn: () => getAccountOverview(),
});
export const adminQueryOptions = queryOptions({
  queryKey: ["admin-overview"],
  queryFn: () => getAdminOverview(),
});

const statusLabel: Record<string, string> = {
  pending_review: "Payment under review",
  active: "Active",
  rejected: "Needs attention",
  expired: "Expired",
  connected: "Connected",
  automation_active: "Automation active",
  paused: "Paused",
  webhook_pending: "Webhook setup required",
};

export function AccountPage() {
  const { data, refetch } = useSuspenseQuery(accountQueryOptions);
  const queryClient = useQueryClient();
  const search = useSearch({ strict: false }) as { facebook?: string };
  const [pending, setPending] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(data.plans[0]?.id || "");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const selectedPlan = data.plans.find((plan) => plan.id === selectedPlanId) || data.plans[0];
  const selectedAmount = selectedPlan ? (billingCycle === "yearly" ? selectedPlan.yearly_price_bdt : selectedPlan.monthly_price_bdt) : 0;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const activePackage = data.subscriptions.find((subscription) => subscription.status === "active" && (!subscription.current_period_end || new Date(subscription.current_period_end).getTime() > Date.now()));
  useEffect(() => {
    if (!search.facebook) return;
    const messages: Record<string,string> = {
      connected: "Facebook Page connection completed. Check each Page's webhook status below.",
      page_limit_reached: "Your package Page limit was reached. Upgrade your package to connect more Pages.",
      page_already_connected: "This Facebook Page is already connected to another Chefox account. Disconnect it there before connecting it here.",
      identity_already_linked: "This Facebook account is already linked to another Chefox account. Sign in to that account or contact support.",
      connected_with_skipped_pages: "Some Pages were connected, but at least one is already linked to another Chefox account. Review the connected Pages below.",
      no_pages: "No Facebook Pages were available for this account.",
      subscription_expired: "Your package is not active. Submit a payment and wait for admin approval before connecting a Page.",
      invalid_state: "The Facebook connection expired. Please start the connection again.",
      connection_failed: "Facebook connection could not be completed. Check the Meta app configuration and try again.",
    };
    const value = messages[search.facebook];
    if (value) {
      if (search.facebook === "connection_failed" || search.facebook === "invalid_state" || search.facebook === "page_already_connected") setError(value);
      else setMessage(value);
      if (search.facebook === "connected" || search.facebook === "connected_with_skipped_pages") void queryClient.invalidateQueries({ queryKey: ["account-overview"] });
    }
  }, [search.facebook, queryClient]);



  async function purchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await submitPurchase({ data: {
        planId: String(form.get("planId")),
        billingCycle: String(form.get("billingCycle")) as "monthly" | "yearly",
        paymentMethod: String(form.get("paymentMethod")) as "bkash" | "nagad",
        senderNumber: String(form.get("senderNumber")),
        transactionId: String(form.get("transactionId")),
      } });
      setMessage("Payment submitted. You can connect Facebook after the admin approves it.");
      await queryClient.invalidateQueries({ queryKey: ["account-overview"] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not submit payment");
    } finally {
      setPending(false);
    }
  }

  async function disconnectPage(pageId: string, pageName: string) {
    if (!window.confirm("Disconnect " + pageName + "? Chefox will delete its stored Page token and Messenger activity history from this workspace.")) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await disconnectFacebookPage(pageId);
      setMessage(pageName + " has been disconnected.");
      await queryClient.invalidateQueries({ queryKey: ["account-overview"] });
      await refetch();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not disconnect Facebook Page");
    } finally {
      setPending(false);
    }
  }

  async function retryPageWebhook(pageId: string, pageName: string) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      await retryFacebookPageWebhook(pageId);
      setMessage(pageName + " webhook subscription is active.");
      await queryClient.invalidateQueries({ queryKey: ["account-overview"] });
      await refetch();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not subscribe the Page webhook");
    } finally {
      setPending(false);
    }
  }

  async function deleteMyAccount() {
    if (!window.confirm("Permanently delete your Chefox AI account, connected Page credentials, products, orders and workspace data? This cannot be undone.")) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await deleteCustomerAccount(deletePassword);
      queryClient.clear();
      window.location.assign("/login?account=deleted");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete your account");
      setPending(false);
    }
  }

  async function connectFacebook() {
    setPending(true);
    setError("");
    try {
      const result = await startFacebookConnection();
      window.location.assign(result.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start Facebook connection");
      setPending(false);
    }
  }

  return (
    <SiteShell>
      <div className="site-width py-12">
        <PageTitle kicker={`Welcome, @${data.profile.username}`} title="Your automation setup." description="Choose a package, submit your payment, then connect your Facebook Page securely." />
        {data.isAdmin && <div className="mb-6"><Button asChild variant="outline"><Link to="/admin"><ShieldCheck /> Open admin panel</Link></Button></div>}
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          {[
            { icon: UserRound, step: "01", title: "Account created", copy: data.profile.email, done: true },
            { icon: Package, step: "02", title: activePackage ? "Package active" : "Choose your package", copy: activePackage?.plans?.name ?? "Monthly or yearly billing in BDT", done: Boolean(activePackage) },
            { icon: Facebook, step: "03", title: "Connect Facebook", copy: "Official Meta login — never share your password", done: data.pages.length > 0 },
          ].map((item) => <article className="feature-card" key={item.step}>
            <div className="flex justify-between"><item.icon className="text-primary" /><span className={item.done ? "text-success" : "text-muted-foreground"}><Check /></span></div>
            <span className="step-number">{item.step}</span><h3>{item.title}</h3><p>{item.copy}</p>
          </article>)}
        </div>

        {search.facebook && <p role="status" className="demo-notice mb-6">Facebook connection status: {search.facebook.replaceAll("_", " ")}. Refresh this page if your pages are not visible yet.</p>}
        {message && <p role="status" className="text-success text-sm mb-5">{message}</p>}
        {error && <p role="alert" className="text-destructive text-sm mb-5">{error}</p>}

        <div className="grid lg:grid-cols-2 gap-6">
          <form className="chart-panel" onSubmit={purchase}>
            <h2 className="font-semibold text-lg mb-2">Buy a package</h2>
            <p className="text-xs text-muted-foreground mb-4">Send the exact package amount using the payment method and transfer type shown below, then submit your transaction details for manual review.</p>
            <div className="rounded-xl border border-border bg-muted/30 p-4 mb-6 text-sm">
              <p className="font-semibold mb-2">Chefox AI payment instructions</p>
              <p>bKash {data.paymentModes?.bkash === "send_money" ? "(Send Money)" : "(Merchant Payment)"}: <span className="font-semibold tabular-nums">{data.paymentNumbers?.bkash || "Not configured"}</span></p>
              <p>Nagad: <span className="font-semibold tabular-nums">{data.paymentNumbers?.nagad || "Not configured"}</span></p>
              {data.paymentNumbers?.bkash && data.paymentModes?.bkash === "send_money" && <div className="text-xs text-muted-foreground mt-2 space-y-1"><p>Select Send Money in bKash and send to this number. Do not use Merchant Payment for this destination. Keep your transaction ID for verification.</p><p>Business collection eligibility depends on your bKash account type. Confirm this use with bKash before accepting customer payments; its Personal Retail Account is designed for small-business collections.</p></div>}
              {!data.paymentNumbers?.bkash && !data.paymentNumbers?.nagad && <p className="text-xs text-muted-foreground mt-2">Payment destinations are not configured yet. Please contact Chefox AI support before sending money.</p>}
            </div>
            <label className="form-label" htmlFor="planId">Package</label>
            <select id="planId" name="planId" className="field-select w-full mb-4" required value={selectedPlanId} onChange={(event) => setSelectedPlanId(event.target.value)}>
              {data.plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} — {bdt(plan.monthly_price_bdt)}/month · {bdt(plan.yearly_price_bdt)}/year · {plan.max_pages} Pages · {plan.max_products} products · {plan.monthly_ai_messages} AI messages/month</option>)}
            </select>
            <label className="form-label" htmlFor="billingCycle">Billing</label>
            <select id="billingCycle" name="billingCycle" className="field-select w-full mb-4" value={billingCycle} onChange={(event) => setBillingCycle(event.target.value as "monthly" | "yearly")}><option value="monthly">Monthly</option><option value="yearly">Yearly — save 20%</option></select>
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 mb-4">
              <p className="text-xs text-muted-foreground">Amount to pay</p>
              <p className="text-2xl font-bold tabular-nums">{bdt(selectedAmount)} <span className="text-xs font-normal text-muted-foreground">BDT / {billingCycle === "yearly" ? "year" : "month"}</span></p>
            </div>
            <label className="form-label" htmlFor="paymentMethod">Payment method</label>
            <select id="paymentMethod" name="paymentMethod" className="field-select w-full mb-4" required>
              {data.paymentNumbers?.bkash && <option value="bkash">bKash — {data.paymentModes?.bkash === "send_money" ? "Send Money" : "Merchant Payment"}</option>}
              {data.paymentNumbers?.nagad && <option value="nagad">Nagad</option>}
              {!data.paymentNumbers?.bkash && !data.paymentNumbers?.nagad && <option value="">No payment method configured</option>}
            </select>
            <label className="form-label" htmlFor="senderNumber">Your bKash/Nagad number</label>
            <Input id="senderNumber" name="senderNumber" inputMode="numeric" placeholder="01XXXXXXXXX" pattern="01[3-9][0-9]{8}" required className="mb-4" />
            <label className="form-label" htmlFor="transactionId">Transaction ID</label>
            <Input id="transactionId" name="transactionId" minLength={4} maxLength={40} required className="mb-5" />
            <Button type="submit" disabled={pending || (!data.paymentNumbers?.bkash && !data.paymentNumbers?.nagad)}>Submit payment for review <ArrowRight /></Button>
          </form>

          <div className="chart-panel">
            <h2 className="font-semibold text-lg mb-2">Facebook Page connection</h2>
            <p className="text-xs text-muted-foreground leading-6 mb-6">You’ll sign in on Facebook’s official website and choose which pages to share. Chefox AI never receives your Facebook password. Access tokens stay private on the server.</p>
            <div className="demo-notice mb-6">{activePackage ? `${activePackage.plans?.name ?? "Package"} is active. You can connect your pages now.` : "Your package must be approved and active before Facebook connection."}</div>
            <Button onClick={connectFacebook} disabled={!activePackage || pending}><Facebook /> Continue with Facebook</Button>
          </div>
        </div>

        <section className="chart-panel mt-6 !p-0 overflow-hidden">
          <div className="p-5 border-b"><h2 className="font-semibold">Your purchases</h2></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>PACKAGE</th><th>AMOUNT</th><th>PAYMENT</th><th>TRANSACTION</th><th>STATUS</th></tr></thead><tbody>
            {data.subscriptions.map((subscription) => <tr key={subscription.id}><td>{subscription.plans?.name}<br /><span className="text-muted-foreground">{subscription.billing_cycle}</span>{subscription.current_period_end && <small className="block mt-1 text-muted-foreground">Valid until {new Date(subscription.current_period_end).toLocaleDateString("en-BD")}</small>}</td><td>{bdt(subscription.amount_bdt)}</td><td>{subscription.payment_method}<br /><span className="text-muted-foreground">{subscription.sender_number}</span></td><td>{subscription.transaction_id}</td><td><span className="status">{statusLabel[subscription.status]}</span>{subscription.admin_note && <small className="block mt-2 text-muted-foreground">{subscription.admin_note}</small>}</td></tr>)}
            {!data.subscriptions.length && <tr><td colSpan={5}>No package purchases yet.</td></tr>}
          </tbody></table></div>
        </section>

        <section className="chart-panel mt-6 !p-0 overflow-hidden">
          <div className="p-5 border-b"><h2 className="font-semibold">Your Facebook Pages</h2></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>PAGE</th><th>PAGE ID</th><th>AUTOMATION</th><th>ACTION</th></tr></thead><tbody>
            {data.pages.map((page) => <tr key={page.id}><td>{page.page_url ? <a className="text-primary" href={page.page_url} target="_blank" rel="noreferrer">{page.page_name}</a> : page.page_name}</td><td>{page.page_id}</td><td><span className="status">{statusLabel[page.status]}</span>{!page.webhook_subscribed && <small className="block mt-2 text-muted-foreground">{statusLabel.webhook_pending}</small>}</td><td className="flex flex-wrap gap-2">{!page.webhook_subscribed && <Button size="sm" variant="outline" disabled={pending} onClick={() => void retryPageWebhook(page.id,page.page_name)}>Retry webhook</Button>}<Button size="sm" variant="outline" disabled={pending} onClick={() => void disconnectPage(page.id,page.page_name)}>Disconnect</Button></td></tr>)}
            {!data.pages.length && <tr><td colSpan={4}>No Facebook Pages connected yet.</td></tr>}
          </tbody></table></div>
        </section>
        <section className="chart-panel mt-6 border-destructive/30">
          <h2 className="font-semibold text-lg text-destructive mb-2">Delete Chefox account</h2>
          <p className="text-xs text-muted-foreground leading-6 mb-4">This permanently removes your Chefox workspace, connected Page credentials, products, orders and account data from the active database. Enter your current password to confirm. Backup copies may remain until normal rotation.</p>
          <label className="form-label" htmlFor="delete-account-password">Current password</label>
          <Input id="delete-account-password" type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} className="mb-4 max-w-md" />
          <Button type="button" variant="destructive" disabled={pending || deletePassword.length < 8} onClick={() => void deleteMyAccount()}><Trash2 /> Permanently delete my account</Button>
        </section>
        <Button variant="ghost" className="mt-5" onClick={() => void refetch()}>Refresh account</Button>
      </div>
    </SiteShell>
  );
}

export function AdminPage() {
  const { data } = useSuspenseQuery(adminQueryOptions);
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState("");
  const [actionError, setActionError] = useState("");
  if (data.forbidden) return <SiteShell><div className="site-width py-20"><PageTitle kicker="Admin only" title="This area is protected." description="Your account does not have admin access." /></div></SiteShell>;
  const customerName = (userId: string) => {
    const profile = data.profiles.find((item) => item.id === userId);
    return profile ? `${profile.full_name} (@${profile.username})` : userId;
  };
  async function review(id: string, status: "active" | "rejected") {
    setPendingId(id);
    setActionError("");
    try {
      await reviewSubscription({ data: { id, status } });
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Could not update the subscription.");
    } finally {
      setPendingId("");
    }
  }
  async function supportStatus(id: string, status: "open" | "in_progress" | "resolved") {
    setPendingId(id);
    setActionError("");
    try {
      await updateSupportRequest(id,status);
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Could not update the support request.");
    } finally {
      setPendingId("");
    }
  }
  async function automation(id: string, status: "connected" | "automation_active" | "paused") {
    setPendingId(id);
    setActionError("");
    try {
      await updatePageAutomation({ data: { id, status } });
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Could not update the Page automation status.");
    } finally {
      setPendingId("");
    }
  }
  return (
    <SiteShell>
      <div className="site-width py-12">
        <PageTitle kicker="Chefox AI operations" title="Customer automation admin." description="Review BDT payments, activate packages and manage each customer’s Facebook Page automation." />
        {actionError && <p role="alert" className="text-destructive text-sm mb-5">{actionError}</p>}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-7">
          {[{ label: "Customers", value: data.profiles.length }, { label: "Pending payments", value: data.subscriptions.filter((item) => item.status === "pending_review").length }, { label: "Connected pages", value: data.pages.length }, { label: "Open support requests", value: (data.supportRequests || []).filter((item) => item.status !== "resolved").length }].map((metric) => <div className="metric" key={metric.label}><div className="metric-label">{metric.label}</div><div className="metric-value">{metric.value}</div></div>)}
        </div>
        <section className="chart-panel !p-0 overflow-hidden mb-6"><div className="p-5 border-b"><h2 className="font-semibold">Package payments</h2></div><div className="table-scroll"><table className="data-table"><thead><tr><th>CUSTOMER</th><th>PACKAGE</th><th>PAYMENT</th><th>TRANSACTION</th><th>STATUS / ACTION</th></tr></thead><tbody>
          {data.subscriptions.map((subscription) => <tr key={subscription.id}><td>{customerName(subscription.user_id)}</td><td>{subscription.plans?.name}<br />{bdt(subscription.amount_bdt)} · {subscription.billing_cycle}</td><td>{subscription.payment_method}<br />{subscription.sender_number}</td><td>{subscription.transaction_id}</td><td><span className="status">{statusLabel[subscription.status]}</span>{subscription.status === "pending_review" && <div className="flex gap-2 mt-3"><Button size="sm" disabled={pendingId === subscription.id} onClick={() => void review(subscription.id, "active")}>Approve</Button><Button size="sm" variant="outline" disabled={pendingId === subscription.id} onClick={() => void review(subscription.id, "rejected")}>Reject</Button></div>}</td></tr>)}
          {!data.subscriptions.length && <tr><td colSpan={5}>No payment submissions yet.</td></tr>}
        </tbody></table></div></section>
        <section className="chart-panel !p-0 overflow-hidden mb-6"><div className="p-5 border-b"><h2 className="font-semibold">Customer support requests</h2><p className="text-xs text-muted-foreground mt-2">Replies are not sent automatically. Use the customer's email to respond.</p></div><div className="table-scroll"><table className="data-table"><thead><tr><th>REQUEST</th><th>CATEGORY</th><th>MESSAGE</th><th>STATUS / ACTION</th></tr></thead><tbody>
          {(data.supportRequests || []).map((ticket) => <tr key={ticket.id}><td><b>{ticket.subject}</b><br /><a className="text-primary underline" href={"mailto:" + ticket.email}>{ticket.name} · {ticket.email}</a><br /><small>{new Date(ticket.created_at).toLocaleString("en-BD")}</small></td><td>{ticket.category.replaceAll("_"," ")}</td><td className="max-w-sm whitespace-pre-wrap">{ticket.message}</td><td><span className="status">{ticket.status}</span><div className="flex flex-wrap gap-2 mt-3">{ticket.status !== "in_progress" && <Button size="sm" variant="outline" disabled={pendingId === ticket.id} onClick={() => void supportStatus(ticket.id,"in_progress")}>In progress</Button>}{ticket.status !== "resolved" && <Button size="sm" disabled={pendingId === ticket.id} onClick={() => void supportStatus(ticket.id,"resolved")}>Resolve</Button>}</div></td></tr>)}
          {!(data.supportRequests || []).length && <tr><td colSpan={4}>No support requests yet.</td></tr>}
        </tbody></table></div></section>
        <section className="chart-panel !p-0 overflow-hidden"><div className="p-5 border-b"><h2 className="font-semibold">Facebook Page automation</h2><p className="text-xs text-muted-foreground mt-2">Page access tokens are never displayed in this panel.</p></div><div className="table-scroll"><table className="data-table"><thead><tr><th>CUSTOMER</th><th>PAGE</th><th>PAGE ID</th><th>AUTOMATION</th></tr></thead><tbody>
          {data.pages.map((page) => <tr key={page.id}><td>{customerName(page.user_id)}</td><td>{page.page_name}</td><td>{page.page_id}</td><td><select aria-label={`Automation for ${page.page_name}`} className="field-select" value={page.status} disabled={pendingId === page.id} onChange={(event) => void automation(page.id, event.target.value as "connected" | "automation_active" | "paused")}><option value="connected">Connected</option><option value="automation_active">Automation active</option><option value="paused">Paused</option></select></td></tr>)}
          {!data.pages.length && <tr><td colSpan={4}>No Facebook Pages connected yet.</td></tr>}
        </tbody></table></div></section>
      </div>
    </SiteShell>
  );
}
