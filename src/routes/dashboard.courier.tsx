import { createFileRoute } from "@tanstack/react-router";
import { CourierPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/courier")({
  head: () =>
    pageHead(
      "Courier management",
      "Explore courier management in the fictional Chefox AI business demo workspace.",
    ),
  component: CourierPage,
});
