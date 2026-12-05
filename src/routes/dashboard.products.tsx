import { createFileRoute } from "@tanstack/react-router";
import { ProductsPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/products")({
  head: () =>
    pageHead(
      "Products & inventory",
      "Explore products & inventory in the fictional Chefox AI business demo workspace.",
    ),
  component: ProductsPage,
});
