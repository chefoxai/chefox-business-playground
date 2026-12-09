import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

// GitHub Pages is a client-only static export. The Facebook OAuth callback is
// server-only, so replace that route module with its static placeholder here.
export default defineConfig({
  root: "static",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      {
        find: "./routes/api/public/facebook/callback",
        replacement: resolve(import.meta.dirname, "src/routes/api/public/facebook/callback.static.tsx"),
      },
      { find: "@", replacement: resolve(import.meta.dirname, "src") },
    ],
  },
  define: { "import.meta.env.VITE_STATIC_HOST": JSON.stringify("true") },
  build: { outDir: "../dist-pages", emptyOutDir: true },
});
