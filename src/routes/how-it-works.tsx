import { createFileRoute } from "@tanstack/react-router";
import { HowPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/how-it-works")({
  head: () =>
    pageHead(
      "How it works",
      "Discover how Chefox AI brings ecommerce conversations, orders, and insights together.",
    ),
  component: Page,
});
function Page() {
  return <HowPage />;
}
