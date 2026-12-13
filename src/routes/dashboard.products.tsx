import { createFileRoute } from "@tanstack/react-router";
import { LiveProductsPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/products")({
  head: () =>
    pageHead(
      "Products & inventory",
      "Manage your product catalog and live stock.",
    ),
  component: LiveProductsPage,
});
