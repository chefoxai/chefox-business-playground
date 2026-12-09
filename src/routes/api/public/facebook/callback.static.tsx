import { createFileRoute } from "@tanstack/react-router";

// GitHub Pages is static-only and cannot execute the server-side Facebook OAuth callback.
// The production server deployment uses callback.ts; this placeholder keeps the static
// client route tree from importing TanStack Start's server runtime.
export const Route = createFileRoute("/api/public/facebook/callback")({
  component: StaticFacebookCallbackNotice,
});

function StaticFacebookCallbackNotice() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-6 text-center">
      <p>Facebook account connection requires the Chefox AI server deployment.</p>
    </main>
  );
}
