import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPage } from "@/components/chefox/legal-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/privacy")({
  head: () => pageHead("Privacy Policy", "Read the Chefox AI Privacy Policy."),
  component: Page,
});
function Page() {
  return <PrivacyPage />;
}
