import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

// A pure client-side Vite build for GitHub Pages. The dedicated static router
// avoids TanStack Start's server runtime and leaves the production app config alone.
export default defineConfig({
  root: "static",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  define: { "import.meta.env.VITE_STATIC_HOST": JSON.stringify("true") },
  build: { outDir: "../dist-pages", emptyOutDir: true },
});
