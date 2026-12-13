import { createFileRoute } from "@tanstack/react-router";
import { LiveCourierPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/courier")({
  head: () =>
    pageHead(
      "Courier management",
      "Courier booking is not connected in this MVP.",
    ),
  component: LiveCourierPage,
});
