import { createFileRoute } from "@tanstack/react-router";
import { LiveProductsPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/products")({
  head: () =>
    pageHead(
      "Products & inventory",
      "Explore products & inventory in the fictional Chefox AI business demo workspace.",
    ),
  component: LiveProductsPage,
});
