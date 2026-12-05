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
- Keep the main app on TanStack Start with file-based routes; this preserves Lovable preview and deployment compatibility.
- Keep demo records and calculations in browser-safe pure modules; no demo interaction should require a server or persist customer information.
- Public pages share the site shell; dashboard children share an Outlet-based dashboard layout so navigation stays consistent.
- Customer accounts use Lovable Cloud auth and RLS; package review and Facebook Page automation use authenticated TanStack server functions, while provider tokens remain server-only.
- GitHub Pages uses a separate client-only Vite entry and base-aware router for the public marketing/demo site; customer accounts and payment/Facebook workflows require Lovable hosting.
- Keep the GitHub Pages 404 fallback and generated asset download in the export workflow; repository subpaths and image serving must work independently of Lovable hosting.
