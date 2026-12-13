import { createFileRoute } from "@tanstack/react-router";
import { LiveOverviewPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/")({
  head: () =>
    pageHead("Overview", "Live overview of your Chefox AI business data."),
  component: LiveOverviewPage,
});
