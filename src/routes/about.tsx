import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "About us",
      "Meet Chefox AI, a smarter workspace for the people behind ecommerce businesses.",
    ),
  component: Page,
});
function Page() {
  return <AboutPage />;
}
