import { createFileRoute } from "@tanstack/react-router";
import { OverviewPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/")({
  head: () =>
    pageHead("Overview", "Explore overview in the fictional Chefox AI business demo workspace."),
  component: OverviewPage,
});
