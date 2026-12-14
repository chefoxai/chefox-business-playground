import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPage } from "@/components/chefox/legal-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy Policy",
      "Read how Chefox AI collects, uses, stores and shares account, Facebook Page, product, order and Messenger data.",
      "/privacy/",
    ),
  component: Page,
});
function Page() {
  return <PrivacyPage />;
}
