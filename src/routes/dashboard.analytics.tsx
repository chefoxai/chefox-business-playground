import { createFileRoute } from "@tanstack/react-router";
import { LiveAnalyticsPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/analytics")({
  head: () =>
    pageHead(
      "Business analytics",
      "Live sales analytics from your Chefox AI workspace.",
    ),
  component: LiveAnalyticsPage,
});
