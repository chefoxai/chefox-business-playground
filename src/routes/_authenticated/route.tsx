import { createFileRoute, redirect, Outlet } from "@tanstack/react-router";
import { loadCurrentUser } from "@/lib/chefox/api";
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const result = await loadCurrentUser();
    if (!result?.user) throw redirect({ to: "/login", search: { redirect: location.href } });
  },
  component: () => <Outlet />,
});
