import { createFileRoute } from "@tanstack/react-router";
import { AccountPage, accountQueryOptions } from "@/components/chefox/account-pages";
import { pageHead } from "@/lib/chefox/meta";

export const Route = createFileRoute("/_authenticated/account")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQueryOptions),
  head: () => pageHead("My account", "Manage your Chefox AI package, BDT payments and Facebook Page automation."),
  component: AccountPage,
});
