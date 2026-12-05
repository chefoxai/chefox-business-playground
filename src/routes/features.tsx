import { createFileRoute } from "@tanstack/react-router";
import { FeaturesPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/features")({
  head: () =>
    pageHead(
      "Features",
      "Explore AI messenger automation, orders, inventory, and business analytics.",
    ),
  component: Page,
});
function Page() {
  return <FeaturesPage />;
}
