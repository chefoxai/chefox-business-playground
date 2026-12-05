import { createFileRoute } from "@tanstack/react-router";
import { PricingPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/pricing")({
  head: () =>
    pageHead("Pricing", "Explore illustrative Chefox AI plans for growing ecommerce businesses."),
  component: Page,
});
function Page() {
  return <PricingPage />;
}
