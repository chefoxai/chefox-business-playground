import { writeFile, readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const output = resolve("dist-pages");
const html = await readFile(resolve(output, "index.html"), "utf8");
const match = html.match(/src="([^\"]+)\/assets\//);
const base = match?.[1] ? `${match[1]}/` : "/";
const fallback = `<!doctype html><html><head><meta charset="utf-8"><title>Chefox AI</title></head><body><script>const base=${JSON.stringify(base)};const path=location.pathname.startsWith(base)?'/'+location.pathname.slice(base.length):location.pathname;location.replace(base+'?chefox-path='+encodeURIComponent(path+location.search+location.hash));</script></body></html>`;
await writeFile(resolve(output, "404.html"), fallback);
await writeFile(resolve(output, ".nojekyll"), "");
// Persist the custom domain in the Pages artifact so deployments retain the apex hostname.
await writeFile(resolve(output, "CNAME"), "chefoxai.com\n");
// The app asset pointer uses Lovable's serving path. Vendor its image only in generated static output.
const asset = JSON.parse(await readFile("src/assets/chefox-network.png.asset.json", "utf8"));
const response = await fetch(
  `https://id-preview--f5afafc9-4b17-43d0-a8ab-2b73e5121a2c.lovable.app${asset.url}`,
);
if (!response.ok || !response.headers.get("content-type")?.startsWith("image/"))
  throw new Error(
    "Cannot download the Chefox image for static hosting. Export it from the running preview before deploying.",
  );
await mkdir(resolve(output, "images"), { recursive: true });
await writeFile(
  resolve(output, "images/chefox-network.png"),
  Buffer.from(await response.arrayBuffer()),
);
console.log("GitHub Pages files prepared.");
