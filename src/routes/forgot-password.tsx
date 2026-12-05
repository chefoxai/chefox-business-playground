import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordPage } from "@/components/chefox/auth-pages";
import { pageHead } from "@/lib/chefox/meta";

export const Route = createFileRoute("/forgot-password")({
  head: () => pageHead("Forgot password", "Request a secure Chefox AI account password reset link."),
  component: ForgotPasswordPage,
});
