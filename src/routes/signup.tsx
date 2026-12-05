import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/signup")({
  head: () =>
    pageHead("Get started", "Get started with a fictional Chefox AI ecommerce demo workspace."),
  component: Page,
});
function Page() {
  return <AuthPage signup />;
}
