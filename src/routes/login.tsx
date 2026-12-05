import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/chefox/auth-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/login")({
  validateSearch: (search): { redirect?: string } =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  head: () =>
    pageHead("Log in", "Log in to Chefox AI with your username or email and password."),
  component: Page,
});
function Page() {
  return <AuthPage />;
}
