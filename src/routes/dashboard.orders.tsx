import { createFileRoute } from "@tanstack/react-router";
import { LiveOrdersPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/orders")({
  head: () =>
    pageHead("Orders", "Manage your customer orders and inventory."),
  component: LiveOrdersPage,
});
