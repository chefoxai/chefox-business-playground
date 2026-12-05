import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/settings")({
  head: () =>
    pageHead(
      "Workspace settings",
      "Explore workspace settings in the fictional Chefox AI business demo workspace.",
    ),
  component: SettingsPage,
});
