import { writeFile, readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const output = resolve("dist-pages");
const html = await readFile(resolve(output, "index.html"), "utf8");
const match = html.match(/src="([^"]+)\/assets\//);
const base = match?.[1] ? `${match[1]}/` : "/";
const fallback = `<!doctype html><html><head><meta charset="utf-8"><title>Chefox AI</title></head><body><script>const base=${JSON.stringify(base)};const path=location.pathname.startsWith(base)?'/'+location.pathname.slice(base.length):location.pathname;location.replace(base+'?chefox-path='+encodeURIComponent(path+location.search+location.hash));</script></body></html>`;
await writeFile(resolve(output, "404.html"), fallback);
await writeFile(resolve(output, ".nojekyll"), "");
await writeFile(resolve(output, "CNAME"), "chefoxai.com\n");

// Publish legal documents as real static HTML documents. GitHub Pages' SPA
// fallback returns HTTP 404 for deep links, which Meta's crawler rejects.
const escapeHtml = (value) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const legalDocument = (title, description, sections) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)} | Chefox AI</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Chefox AI">
<meta property="og:title" content="${escapeHtml(title)} | Chefox AI">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="https://chefoxai.com/${title === "Privacy Policy" ? "privacy" : title === "Terms and Conditions" ? "terms" : "data-deletion"}/">
<meta property="og:image" content="https://chefoxai.com/images/chefox-network.png">
<meta property="og:image:alt" content="Chefox AI — AI automation for ecommerce businesses">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)} | Chefox AI">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="https://chefoxai.com/images/chefox-network.png">
<link rel="canonical" href="https://chefoxai.com/${title === "Privacy Policy" ? "privacy" : title === "Terms and Conditions" ? "terms" : "data-deletion"}/">
<meta name="robots" content="index,follow">
<style>
:root{color-scheme:dark;font-family:Arial,Helvetica,sans-serif;background:#0a0a0a;color:#f5f5f5}
body{margin:0;line-height:1.7}.wrap{max-width:850px;margin:0 auto;padding:48px 24px 72px}
a{color:#ff8c00}header{border-bottom:1px solid #333;padding-bottom:24px;margin-bottom:32px}
.brand{font-weight:800;letter-spacing:.04em;color:#fff;text-decoration:none}.brand span{color:#ff8c00}
h1{font-size:clamp(2rem,5vw,3rem);line-height:1.15;margin:32px 0 8px}
h2{font-size:1.15rem;margin:28px 0 8px;color:#fff}p,li{color:#c9c9c9}
footer{border-top:1px solid #333;margin-top:48px;padding-top:20px;color:#999;font-size:.9rem}
nav{display:flex;gap:18px;flex-wrap:wrap;margin-top:12px}
</style>
</head>
<body><main class="wrap">
<header><a class="brand" href="https://chefoxai.com/">Che<span>fox</span> AI</a></header>
<h1>${escapeHtml(title)}</h1><p>Last updated: December 2026</p>
${sections.map(({ heading, body }) => `<section><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p></section>`).join("\n")}
<footer><p>© 2026 Chefox AI. Built for smarter commerce.</p>
<nav><a href="https://chefoxai.com/">Home</a><a href="https://chefoxai.com/privacy">Privacy</a><a href="https://chefoxai.com/terms">Terms</a><a href="https://chefoxai.com/data-deletion">Data deletion</a><a href="https://chefoxai.com/contact">Contact</a></nav>
</footer></main></body></html>`;

const legalPages = {
  privacy: {
    title: "Privacy Policy",
    description: "Read how Chefox AI collects, uses, stores and shares account, Facebook Page, product, order and Messenger data.",
    sections: [
      { heading: "What we collect", body: "Your name, username, email address, the date and version of the Terms of Service and Privacy Policy you accept at signup, package payment details (bKash/Nagad sender number and transaction ID), connected Facebook Page details, product catalog, order and delivery details, Messenger message text and sender identifiers received by connected Pages, and support request details (name, email, category, subject and message)." },
      { heading: "Facebook Pages", body: "Pages connect through Facebook’s official login. We never collect your Facebook password. Page access tokens are encrypted with AES-256-GCM before being stored and are used server-side only for the Pages you authorize. Verified incoming Messenger text and sender identifiers are stored in your workspace activity history. The current Chefox API and database are self-hosted on a machine managed by Chefox; availability depends on that machine, Docker and its network connection. Database records are not individually encrypted at application level, so host access controls and encrypted backups are important." },
      { heading: "How we use it", body: "To run your account, verify payments, enforce package limits, manage products and orders, and provide automation for your connected Pages. When the AI workflow is enabled, incoming message text and relevant product information are sent through the configured n8n workflow to Google Gemini to draft a reply. The reply is sent through Meta’s Graph API." },
      { heading: "Sharing", body: "We do not sell your information. Data is shared only with services required for the features you enable: Meta for Page messaging; Google Gemini for AI response generation; Resend for account verification and password-recovery emails; and Cloudflare for secure network ingress and delivery. The frontend is hosted on GitHub Pages, while the API, database and n8n workflow are self-hosted by Chefox. Email addresses and one-time verification/reset links are sent to Resend; passwords are never sent to the email provider. Do not use the service to process highly sensitive personal information." },
      { heading: "Your choices", body: "You can disconnect a Facebook Page from your Account page; this deletes its stored Page token and its Messenger activity and conversation records from your workspace. A minimal usage ledger containing message IDs and timestamps (not message text or sender identifiers) is retained for the current calendar month to enforce package limits, then pruned on the next webhook after the month changes. You can permanently delete your Chefox account from My Account by confirming your current password. If you cannot sign in, submit a deletion request through the Contact form and we will verify account ownership. Support requests are stored in the Chefox database and visible to administrators; replies are handled manually and are not automatically emailed. We retain account, order and message records while needed to provide the service; a fully automated retention schedule is not yet configured." },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    description: "Read the terms for using Chefox AI subscriptions, Facebook Page automation and AI-generated replies.",
    sections: [
      { heading: "Your account", body: "You are responsible for keeping your login details safe and for the activity on your account." },
      { heading: "Packages and payment", body: "Prices are in BDT. A package activates after Chefox AI verifies your bKash or Nagad payment. Package features and limits are shown on the Pricing page." },
      { heading: "Billing and renewal", body: "Packages are prepaid for the selected monthly or yearly period and do not automatically renew. To continue using paid features, submit a new bKash or Nagad payment for the next period. Access to paid features may be restricted after the current period expires." },
      { heading: "Facebook Pages", body: "You may connect only Pages you are authorised to manage, and you must follow Meta’s policies when using automation." },
      { heading: "Acceptable use and AI output", body: "Do not use Chefox AI for spam, misleading offers or anything illegal. AI-generated replies can be incomplete or inaccurate; you remain responsible for your product information, prices, stock, delivery promises, customer communications and compliance with Meta policies. Review your automation and disconnect the Page if it behaves unexpectedly. We may suspend accounts that misuse the service." },
      { heading: "Changes", body: "We may update these terms and our prices; we will show changes on this site before they apply to your next billing period." },
    ],
  },
  "data-deletion": {
    title: "Data Deletion Instructions",
    description: "Learn how to disconnect Facebook Pages and request deletion of Chefox AI account data.",
    sections: [
      { heading: "Disconnect a Facebook Page", body: "Sign in to Chefox AI, open My Account, find the connected Facebook Page and choose Disconnect. Chefox AI will remove the stored Page access token and the Page’s Messenger activity and conversation records from your workspace. This does not delete the Facebook Page or its messages from Meta." },
      { heading: "Delete your Chefox account", body: "Sign in and open My Account. At the bottom, enter your current Chefox password in the Delete Chefox account section and confirm permanent deletion. Chefox removes the account, connected Page credentials and tenant workspace data from the active database. Minimal payment ledger entries are anonymised where needed for accounting. You can also request deletion through the Contact page if you cannot sign in. We will verify account ownership before processing a manual request." },
      { heading: "Facebook Login data deletion", body: "Chefox AI accepts Meta’s signed Data Deletion Callback at https://api.chefoxai.com/api/public/facebook/data-deletion. A valid request is matched to the Facebook identity used to connect the account; linked Chefox account data is erased and a confirmation code and status URL are returned to Meta. If no Chefox account is linked to that Facebook identity, the request is recorded as completed without affecting another customer." },
      { heading: "What happens after verification", body: "Chefox AI will review the request, disable the account and delete or anonymise associated personal data from active systems where it is no longer needed. Some records may be retained where required for legal, accounting, security or fraud-prevention purposes. Backup copies may remain until the normal backup rotation expires. We will confirm the outcome using the registered email address." },
      { heading: "Need help?", body: "Submit your request through the Contact page. For information about data collection and sharing, read the Privacy Policy." },
    ],
  },
};

for (const [slug, page] of Object.entries(legalPages)) {
  const directory = resolve(output, slug);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, "index.html"), legalDocument(page.title, page.description, page.sections));
}

// The app asset pointer uses Lovable's serving path. Vendor its image only in generated static output.
const asset = JSON.parse(await readFile("src/assets/chefox-network.png.asset.json", "utf8"));
const response = await fetch(
  `https://id-preview--f5afafc9-4b17-43d0-a8ab-2b73e5121a2c.lovable.app${asset.url}`,
);
if (!response.ok || !response.headers.get("content-type")?.startsWith("image/"))
  throw new Error("Cannot download the Chefox image for static hosting. Export it from the running preview before deploying.");
await mkdir(resolve(output, "images"), { recursive: true });
await writeFile(resolve(output, "images/chefox-network.png"), Buffer.from(await response.arrayBuffer()));
console.log("GitHub Pages files and public legal documents prepared.");
