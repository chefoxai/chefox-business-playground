import { createFileRoute } from "@tanstack/react-router";
import { LiveInboxPage } from "@/components/chefox/live-commerce-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/inbox")({
  head: () =>
    pageHead("AI Inbox", "Verified Messenger activity from your connected Pages."),
  component: LiveInboxPage,
});
