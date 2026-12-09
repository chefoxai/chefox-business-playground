import { createFileRoute } from "@tanstack/react-router";
import { TermsPage } from "@/components/chefox/legal-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/terms")({
  head: () => pageHead("Terms and Conditions", "Read the Chefox AI Terms and Conditions."),
  component: Page,
});
function Page() {
  return <TermsPage />;
}
