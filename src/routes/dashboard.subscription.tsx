import { createFileRoute } from "@tanstack/react-router";
import { SubscriptionPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/subscription")({
  head: () =>
    pageHead(
      "Subscription",
      "Explore subscription in the fictional Chefox AI business demo workspace.",
    ),
  component: SubscriptionPage,
});
