import { createFileRoute } from "@tanstack/react-router";
import { LiveCourierPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/courier")({
  head: () =>
    pageHead(
      "Courier management",
      "Explore courier management in the your live Chefox AI workspace.",
    ),
  component: LiveCourierPage,
});
