import { createFileRoute } from "@tanstack/react-router";
import { TermsPage } from "@/components/chefox/legal-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/terms")({
  head: () =>
    pageHead(
      "Terms and Conditions",
      "Read the terms for using Chefox AI subscriptions, Facebook Page automation and AI-generated replies.",
      "/terms/",
    ),
  component: Page,
});
function Page() {
  return <TermsPage />;
}
