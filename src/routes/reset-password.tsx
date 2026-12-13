import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordPage } from "@/components/chefox/auth-pages";
import { pageHead } from "@/lib/chefox/meta";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search): { token?: string } =>
    typeof search["token"] === "string" ? { token: search["token"] } : {},
  head: () => pageHead("Reset password", "Choose a new password for your Chefox AI customer account."),
  component: ResetPasswordPage,
});
