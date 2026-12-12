import { createFileRoute } from "@tanstack/react-router";
import { LiveOrdersPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/orders")({
  head: () =>
    pageHead("Orders", "Explore orders in the fictional Chefox AI business demo workspace."),
  component: LiveOrdersPage,
});
