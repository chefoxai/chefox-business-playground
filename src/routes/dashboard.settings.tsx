import { createFileRoute } from "@tanstack/react-router";
import { LiveSettingsPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/settings")({
  head: () =>
    pageHead(
      "Workspace settings",
      "Review your account, package usage and connected Pages.",
    ),
  component: LiveSettingsPage,
});
