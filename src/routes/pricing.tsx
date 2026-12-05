import { createFileRoute } from "@tanstack/react-router";
import { PricingPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/pricing")({
  head: () =>
    pageHead("Pricing in BDT", "Choose a Chefox AI package with monthly or yearly pricing in Bangladeshi Taka."),
  component: Page,
});
function Page() {
  return <PricingPage />;
}
