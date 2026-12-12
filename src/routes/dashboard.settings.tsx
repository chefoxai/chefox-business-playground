import { createFileRoute } from "@tanstack/react-router";
import { LiveSettingsPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/settings")({
  head: () =>
    pageHead(
      "Workspace settings",
      "Explore workspace settings in the your live Chefox AI workspace.",
    ),
  component: LiveSettingsPage,
});
