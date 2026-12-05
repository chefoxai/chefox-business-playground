import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
// Independent client-only export: no server runtime, secrets, or external API calls.
export default defineConfig({
  root: "static",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  define: { "import.meta.env.VITE_STATIC_HOST": JSON.stringify("true") },
  build: { outDir: "../dist-pages", emptyOutDir: true },
});
