import { createFileRoute } from "@tanstack/react-router";
import { LiveProfitPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/profit")({
  head: () =>
    pageHead(
      "Profit & expenses",
      "Gross profit from delivered orders, before operating expenses.",
    ),
  component: LiveProfitPage,
});
