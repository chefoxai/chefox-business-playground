import { createFileRoute } from "@tanstack/react-router";
import { LiveAnalyticsPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/analytics")({
  head: () =>
    pageHead(
      "Business analytics",
      "Explore business analytics in the your live Chefox AI workspace.",
    ),
  component: LiveAnalyticsPage,
});
