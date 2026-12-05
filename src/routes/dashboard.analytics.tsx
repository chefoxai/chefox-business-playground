import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/analytics")({
  head: () =>
    pageHead(
      "Business analytics",
      "Explore business analytics in the fictional Chefox AI business demo workspace.",
    ),
  component: AnalyticsPage,
});
