import { createFileRoute } from "@tanstack/react-router";

function accountRedirect(origin: string, result: string) {
  return Response.redirect(`${origin}/account?facebook=${result}`, 302);
}

export const Route = createFileRoute("/api/public/facebook/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const origin = url.origin;
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        if (url.searchParams.get("error") || !code || !state) return accountRedirect(origin, "cancelled");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: oauthState } = await supabaseAdmin
          .from("facebook_oauth_states")
          .select("state, user_id, expires_at")
          .eq("state", state)
          .gt("expires_at", new Date().toISOString())
          .single();
        await supabaseAdmin.from("facebook_oauth_states").delete().eq("state", state);
        if (!oauthState) return accountRedirect(origin, "invalid_state");

        const appId = process.env["FACEBOOK_APP_ID"];
        const appSecret = process.env["FACEBOOK_APP_SECRET"];
        if (!appId || !appSecret) return accountRedirect(origin, "not_configured");
        const redirectUri = `${origin}/api/public/facebook/callback`;
        const tokenParams = new URLSearchParams({
          client_id: appId,
          client_secret: appSecret,
          redirect_uri: redirectUri,
          code,
        });
        const tokenResponse = await fetch(`https://graph.facebook.com/v23.0/oauth/access_token?${tokenParams}`, { redirect: "manual" });
        if (!tokenResponse.ok) return accountRedirect(origin, "failed");
        const tokenData = (await tokenResponse.json()) as { access_token?: string };
        if (!tokenData.access_token) return accountRedirect(origin, "failed");

        const exchangeParams = new URLSearchParams({
          grant_type: "fb_exchange_token",
          client_id: appId,
          client_secret: appSecret,
          fb_exchange_token: tokenData.access_token,
        });
        const exchangeResponse = await fetch(`https://graph.facebook.com/v23.0/oauth/access_token?${exchangeParams}`, { redirect: "manual" });
        const exchangeData = exchangeResponse.ok
          ? ((await exchangeResponse.json()) as { access_token?: string })
          : { access_token: tokenData.access_token };
        const userToken = exchangeData.access_token ?? tokenData.access_token;
        const pagesParams = new URLSearchParams({
          fields: "id,name,access_token",
          limit: "100",
          access_token: userToken,
        });
        const pagesResponse = await fetch(`https://graph.facebook.com/v23.0/me/accounts?${pagesParams}`, { redirect: "manual" });
        if (!pagesResponse.ok) return accountRedirect(origin, "failed");
        const pagesData = (await pagesResponse.json()) as {
          data?: { id: string; name: string; access_token: string }[];
        };
        const pages = (pagesData.data ?? []).filter((page) => page.id && page.name && page.access_token).slice(0, 100);
        if (!pages.length) return accountRedirect(origin, "no_pages");

        const { error: pagesError } = await supabaseAdmin.from("facebook_pages").upsert(
          pages.map((page) => ({
            user_id: oauthState.user_id,
            page_id: page.id,
            page_name: page.name,
            page_url: `https://www.facebook.com/${page.id}`,
            status: "connected",
          })),
          { onConflict: "user_id,page_id" },
        );
        if (pagesError) return accountRedirect(origin, "failed");
        const { data: storedPages, error: storedError } = await supabaseAdmin
          .from("facebook_pages")
          .select("id, page_id")
          .eq("user_id", oauthState.user_id)
          .in("page_id", pages.map((page) => page.id));
        if (storedError || !storedPages) return accountRedirect(origin, "failed");
        const secrets = storedPages.flatMap((stored) => {
          const page = pages.find((candidate) => candidate.id === stored.page_id);
          return page ? [{ page_id: stored.id, access_token: page.access_token }] : [];
        });
        const { error: secretsError } = await supabaseAdmin.from("facebook_page_secrets").upsert(secrets);
        if (secretsError) return accountRedirect(origin, "failed");
        return accountRedirect(origin, "connected");
      },
    },
  },
});
