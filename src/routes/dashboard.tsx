import { createFileRoute, redirect } from "@tanstack/react-router";
import { DashboardShell } from "@/components/chefox/dashboard-shell";
import { loadCurrentUser } from "@/lib/chefox/api";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: async ({ location }) => {
    const result = await loadCurrentUser();
    if (!result?.user) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
  },
  component: DashboardShell,
});
