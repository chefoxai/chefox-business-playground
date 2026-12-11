import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { resolve } from "node:path";

// Use the repository's real src directory while selecting the isolated,
// client-only router for the GitHub Pages demo.
export default defineConfig({
  root: "static",
  plugins: [
    tailwindcss(),
    tanstackStart({
      srcDirectory: "../src",
      router: { entry: "static-router.tsx" },
      spa: { enabled: true },
      prerender: { enabled: false },
    }),
    react(),
  ],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  define: { "import.meta.env.VITE_STATIC_HOST": JSON.stringify("true") },
  build: { outDir: "../dist-pages", emptyOutDir: true },
});
