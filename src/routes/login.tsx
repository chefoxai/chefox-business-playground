import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/login")({
  head: () =>
    pageHead(
      "Log in",
      "Explore the Chefox AI demo workspace. Authentication is not yet connected.",
    ),
  component: Page,
});
function Page() {
  return <AuthPage />;
}
