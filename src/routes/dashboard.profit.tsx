import { createFileRoute } from "@tanstack/react-router";
import { ProfitPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/profit")({
  head: () =>
    pageHead(
      "Profit & expenses",
      "Explore profit & expenses in the fictional Chefox AI business demo workspace.",
    ),
  component: ProfitPage,
});
