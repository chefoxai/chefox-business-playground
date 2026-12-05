import { createFileRoute } from "@tanstack/react-router";
import { AdminPage, adminQueryOptions } from "@/components/chefox/account-pages";
import { pageHead } from "@/lib/chefox/meta";

export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQueryOptions),
  head: () => pageHead("Customer automation admin", "Review Chefox AI customers, BDT package payments and Facebook Page automation."),
  component: AdminPage,
});
