import { createFileRoute } from "@tanstack/react-router";
import { LiveSubscriptionPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/subscription")({
  head: () =>
    pageHead(
      "Subscription",
      "Review your live Chefox AI subscription and payment status.",
    ),
  component: LiveSubscriptionPage,
});
