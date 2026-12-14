import { writeFile, readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const output = resolve("dist-pages");
const html = await readFile(resolve(output, "index.html"), "utf8");
const match = html.match(/src="([^"]+)\/assets\//);
const base = match?.[1] ? match[1] + "/" : "/";
const fallback = '<!doctype html><html><head><meta charset="utf-8"><title>Chefox AI</title></head><body><script>const base=' + JSON.stringify(base) + ';const path=location.pathname.startsWith(base)?"/"+location.pathname.slice(base.length):location.pathname;location.replace(base+"?chefox-path="+encodeURIComponent(path+location.search+location.hash));</script></body></html>';
await writeFile(resolve(output, "404.html"), fallback);
await writeFile(resolve(output, ".nojekyll"), "");
await writeFile(resolve(output, "CNAME"), "chefoxai.com\n");

// GitHub Pages serves the SPA fallback with a 404 for deep links. Publish
// static HTML entry points for legal routes so Meta receives HTTP 200 and
// reads Open Graph metadata before any client-side JavaScript executes.
const legalPages = {
  privacy: {
    title: "Privacy Policy",
    description: "Read how Chefox AI collects, uses, stores and shares account, Facebook Page, product, order and Messenger data.",
  },
  terms: {
    title: "Terms and Conditions",
    description: "Read the terms for using Chefox AI subscriptions, Facebook Page automation and AI-generated replies.",
  },
  "data-deletion": {
    title: "Data Deletion Instructions",
    description: "Learn how to disconnect Facebook Pages and request deletion of Chefox AI account data.",
  },
};
const escapeHtml = (value) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

for (const [slug, page] of Object.entries(legalPages)) {
  const canonicalUrl = "https://chefoxai.com/" + slug + "/";
  const title = page.title + " | Chefox AI";
  const head = [
    "<title>" + escapeHtml(title) + "</title>",
    '<meta name="description" content="' + escapeHtml(page.description) + '">',
    '<meta name="robots" content="index,follow">',
    '<meta property="fb:app_id" content="2335085374008311">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Chefox AI">',
    '<meta property="og:title" content="' + escapeHtml(title) + '">',
    '<meta property="og:description" content="' + escapeHtml(page.description) + '">',
    '<meta property="og:url" content="' + canonicalUrl + '">',
    '<meta property="og:image" content="https://chefoxai.com/images/chefox-network.png">',
    '<meta property="og:image:alt" content="Chefox AI — AI automation for ecommerce businesses">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + escapeHtml(title) + '">',
    '<meta name="twitter:description" content="' + escapeHtml(page.description) + '">',
    '<meta name="twitter:image" content="https://chefoxai.com/images/chefox-network.png">',
    '<link rel="canonical" href="' + canonicalUrl + '">',
  ].join("\n");
  const document = html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta[^>]+(?:property|name)=["'](?:og:[^"']+|twitter:[^"']+|description|robots)["'][^>]*>/gi, "")
    .replace(/<link[^>]+rel=["']canonical["'][^>]*>/gi, "")
    .replace("<html", '<html xmlns:fb="http://www.facebook.com/2008/fbml"')
    .replace(/<head([^>]*)>/i, "<head$1>" + head);
  if (!document.includes('property="fb:app_id"'))
    throw new Error("Static legal page is missing fb:app_id metadata.");
  if (!document.includes('property="og:image"'))
    throw new Error("Static legal page is missing og:image metadata.");
  const directory = resolve(output, slug);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, "index.html"), document);
}

// Vendor the Chefox brand image into the static artifact so og:image is a
// same-origin, publicly reachable asset on the production custom domain.
const asset = JSON.parse(await readFile("src/assets/chefox-network.png.asset.json", "utf8"));
const response = await fetch(
  "https://id-preview--f5afafc9-4b17-43d0-a8ab-2b73e5121a2c.lovable.app" + asset.url,
);
if (!response.ok || !response.headers.get("content-type")?.startsWith("image/"))
  throw new Error("Cannot download the Chefox image for static hosting. Export it from the running preview before deploying.");
await mkdir(resolve(output, "images"), { recursive: true });
await writeFile(resolve(output, "images/chefox-network.png"), Buffer.from(await response.arrayBuffer()));
console.log("GitHub Pages files and public legal metadata prepared.");
