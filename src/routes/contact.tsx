import { createFileRoute } from "@tanstack/react-router";
import { ContactPage } from "@/components/chefox/public-pages";
import { pageHead } from "@/lib/chefox/meta";
export const Route = createFileRoute("/contact")({
  head: () =>
    pageHead("Contact", "Start a conversation with Chefox AI through our demo contact form."),
  component: Page,
});
function Page() {
  return <ContactPage />;
}
