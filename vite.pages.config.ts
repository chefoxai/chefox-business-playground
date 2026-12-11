import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { resolve } from "node:path";

// The Start plugin supplies TanStack's virtual-module resolution. SPA mode keeps
// the GitHub Pages export client-rendered; the static entry uses its own demo router.
export default defineConfig({
  root: "static",
  plugins: [
    tailwindcss(),
    tanstackStart({
      spa: { enabled: true },
      prerender: { enabled: false },
    }),
    react(),
  ],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  define: { "import.meta.env.VITE_STATIC_HOST": JSON.stringify("true") },
  build: { outDir: "../dist-pages", emptyOutDir: true },
});
