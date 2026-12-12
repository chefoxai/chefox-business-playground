<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep the public marketing site and customer workspace on the existing React, TypeScript, TanStack Router and Vite frontend. GitHub Pages serves the static frontend; the live SaaS API is the separate Node/Express service at `https://api.chefoxai.com`.
- Customer identity, subscriptions, products, orders, Messenger usage and integration records belong to the Chefox PostgreSQL database. Do not use Supabase or Lovable Cloud as the SaaS runtime database/auth provider.
- Customer browser sessions use API-issued HttpOnly, Secure, SameSite cookies. Keep API credentials out of localStorage and browser-readable JavaScript.
- n8n remains a private local automation service on its original SQLite database and external Docker volume `n8n_data`. Do not migrate or replace that volume as part of SaaS work.
- The API, PostgreSQL and n8n run in the user's local Docker/WSL environment; public API and webhook traffic reaches them only through the restricted Cloudflare Tunnel and Nginx proxy. Never expose the n8n editor, PostgreSQL or Docker socket.
- GitHub Pages uses the separate client-only Vite export, base-aware router and 404 fallback. Keep the custom-domain apex origin and `api.chefoxai.com` CORS/cookie relationship intact.
- Preserve legacy Supabase/Drizzle files and local artifacts unless a specific reviewed migration requires a change; do not silently delete or reinitialize them.
- Never commit `.env`, SMTP credentials, Meta secrets, Gemini keys, Cloudflare tunnel tokens, JWT secrets or the Facebook token-encryption key.
