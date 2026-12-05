import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

const purchaseInput = z.object({
  planId: z.string().uuid(),
  billingCycle: z.enum(["monthly", "yearly"]),
  paymentMethod: z.enum(["bkash", "nagad"]),
  senderNumber: z.string().regex(/^01[3-9][0-9]{8}$/, "Enter a valid Bangladesh mobile number"),
  transactionId: z.string().trim().min(4).max(40),
});

export const getAccountOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, subscriptions, pages, roles, plans] = await Promise.all([
      context.supabase.from("profiles").select("id, full_name, username, email").single(),
      context.supabase
        .from("subscriptions")
        .select("id, billing_cycle, amount_bdt, payment_method, sender_number, transaction_id, status, admin_note, created_at, plans(name, slug)")
        .order("created_at", { ascending: false })
        .limit(30),
      context.supabase
        .from("facebook_pages")
        .select("id, page_id, page_name, page_url, status, connected_at")
        .order("connected_at", { ascending: false })
        .limit(30),
      context.supabase.from("user_roles").select("role").limit(5),
      context.supabase.from("plans").select("id, slug, name, monthly_price_bdt, yearly_price_bdt").eq("active", true).order("monthly_price_bdt"),
    ]);
    if (profile.error) throw profile.error;
    if (subscriptions.error) throw subscriptions.error;
    if (pages.error) throw pages.error;
    if (roles.error) throw roles.error;
    if (plans.error) throw plans.error;
    return {
      profile: profile.data,
      subscriptions: subscriptions.data,
      pages: pages.data,
      plans: plans.data,
      isAdmin: roles.data.some((role) => role.role === "admin"),
    };
  });

export const submitPurchase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => purchaseInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: plan, error: planError } = await context.supabase
      .from("plans")
      .select("id")
      .eq("id", data.planId)
      .eq("active", true)
      .single();
    if (planError || !plan) throw new Error("This package is not available");
    const { error } = await context.supabase.from("subscriptions").insert({
      user_id: context.userId,
      plan_id: data.planId,
      billing_cycle: data.billingCycle,
      amount_bdt: 1,
      payment_method: data.paymentMethod,
      sender_number: data.senderNumber,
      transaction_id: data.transactionId,
    });
    if (error) throw error;
    return { success: true };
  });

export const signInWithIdentifier = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ identifier: z.string().trim().min(3).max(120), password: z.string().min(8).max(200) }).parse(input),
  )
  .handler(async ({ data }) => {
    let email = data.identifier.toLowerCase();
    if (!email.includes("@")) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: profile, error } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("username", email)
        .single();
      if (error || !profile) throw new Error("Invalid username/email or password");
      email = profile.email;
    }
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const client = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    const { data: authData, error } = await client.auth.signInWithPassword({
      email,
      password: data.password,
    });
    if (error || !authData.session) throw new Error("Invalid username/email or password");
    return {
      accessToken: authData.session.access_token,
      refreshToken: authData.session.refresh_token,
    };
  });

export const startFacebookConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { count, error } = await context.supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .eq("status", "active");
    if (error) throw error;
    if (!count) throw new Error("Your package must be active before connecting a Facebook Page");
    const appId = process.env["FACEBOOK_APP_ID"];
    if (!appId) throw new Error("Facebook connection is not configured yet");
    const { getRequest } = await import("@tanstack/react-start/server");
    const origin = new URL(getRequest().url).origin;
    const state = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: stateError } = await supabaseAdmin.from("facebook_oauth_states").insert({
      state,
      user_id: context.userId,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (stateError) throw stateError;
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: `${origin}/api/public/facebook/callback`,
      state,
      scope: "pages_show_list,pages_read_engagement,pages_manage_metadata,pages_messaging",
      response_type: "code",
    });
    return { url: `https://www.facebook.com/v23.0/dialog/oauth?${params.toString()}` };
  });

async function requireAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw error;
  return data === true;
}

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await requireAdmin(context))) return { forbidden: true as const };
    const [profiles, subscriptions, pages] = await Promise.all([
      context.supabase.from("profiles").select("id, full_name, username, email, created_at").order("created_at", { ascending: false }).limit(100),
      context.supabase.from("subscriptions").select("id, user_id, billing_cycle, amount_bdt, payment_method, sender_number, transaction_id, status, admin_note, created_at, plans(name, slug)").order("created_at", { ascending: false }).limit(100),
      context.supabase.from("facebook_pages").select("id, user_id, page_id, page_name, page_url, status, connected_at").order("connected_at", { ascending: false }).limit(100),
    ]);
    if (profiles.error) throw profiles.error;
    if (subscriptions.error) throw subscriptions.error;
    if (pages.error) throw pages.error;
    return {
      forbidden: false as const,
      profiles: profiles.data,
      subscriptions: subscriptions.data,
      pages: pages.data,
    };
  });

export const reviewSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ id: z.string().uuid(), status: z.enum(["active", "rejected"]), adminNote: z.string().trim().max(300).optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (!(await requireAdmin(context))) throw new Error("Forbidden");
    const { error } = await context.supabase
      .from("subscriptions")
      .update({ status: data.status, admin_note: data.adminNote ?? null, reviewed_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw error;
    return { success: true };
  });

export const updatePageAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ id: z.string().uuid(), status: z.enum(["connected", "automation_active", "paused"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (!(await requireAdmin(context))) throw new Error("Forbidden");
    const { error } = await context.supabase
      .from("facebook_pages")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw error;
    return { success: true };
  });
