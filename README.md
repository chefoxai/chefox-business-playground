# Chefox AI

A branded ecommerce SaaS frontend with a fictional, interactive business dashboard.

## Development

```sh
bun install
bun run dev
bun run test
```

## Demo boundaries

- All names, orders, products, conversations, analytics, and financial figures are fictional.
- Orders, inventory, scripted AI replies, courier simulation, and profit inputs are interactive. Changes are held in memory and reset when their page unmounts.
- Login and signup are honest demo-entry pages. They do not collect credentials or create accounts.
- Facebook, Instagram, WhatsApp, n8n, couriers, payments, and authentication are not connected.
- Pricing is illustrative, not a purchase offer.
- Profit subtracts product costs, delivery expenses, payment fees, other expenses, and return losses from revenue. Tests cover the formula and losses.

## Hosting

Normal Lovable publishing uses the existing TanStack Start build.

For GitHub Pages, choose **GitHub Actions** in repository Settings → Pages, then run the **Deploy Chefox AI demo to GitHub Pages** workflow manually. It creates a separate client-only Vite export in `dist-pages`, sets the repository base path, vendors the generated image into the static output, and installs a deep-link fallback. No server or secrets are needed to run the demo.

```sh
bun run build:pages --base /your-repository/
node scripts/prepare-pages.mjs
```

The image-export step currently retrieves the generated visual from this project's preview host. It deliberately fails instead of shipping a missing image if that host requires authentication or becomes unavailable. If so, retrieve the image through an authorized preview session and place it at `dist-pages/images/chefox-network.png` before deployment, then run the remaining export steps without the download. GitHub Pages deployment has been prepared, not published or tested on a live repository.

## Future integrations

Keep services behind explicit interfaces when real integrations are introduced. Enable Cloud for authentication and persistent owner-specific records, decide profile requirements before writing authentication, enforce owner isolation, keep private keys server-side, and implement actual provider connections before presenting them as connected. The current frontend deliberately has no live integration adapters or credential storage.
