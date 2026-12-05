import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/chefox/auth-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/signup")({
  head: () =>
    pageHead("Get started", "Create a Chefox AI account to buy a BDT package and connect Facebook."),
  component: Page,
});
function Page() {
  return <AuthPage signup />;
}
