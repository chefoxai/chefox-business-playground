import { createFileRoute } from "@tanstack/react-router";
import { InboxPage } from "@/components/chefox/dashboard-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/dashboard/inbox")({
  head: () =>
    pageHead("AI Inbox", "Explore ai inbox in the fictional Chefox AI business demo workspace."),
  component: InboxPage,
});
