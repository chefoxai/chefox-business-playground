import { createFileRoute } from "@tanstack/react-router";
import { VerifyEmailPage } from "@/components/chefox/auth-pages";
import { pageHead } from "@/lib/chefox/meta";

export const Route = createFileRoute("/verify-email")({
  validateSearch: (search): { token?: string } =>
    typeof search["token"] === "string" ? { token: search["token"] } : {},
  head: () => pageHead("Verify email", "Verify the email address for your Chefox AI customer account."),
  component: VerifyEmailPage,
});
