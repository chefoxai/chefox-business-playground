import { createFileRoute } from "@tanstack/react-router";
import { LiveProfitPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/profit")({
  head: () =>
    pageHead(
      "Profit & expenses",
      "Explore profit & expenses in the your live Chefox AI workspace.",
    ),
  component: LiveProfitPage,
});
