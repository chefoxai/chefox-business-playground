import { useState } from "react";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  MessagesSquare,
  Truck,
  ChartNoAxesCombined,
  Wallet,
  CreditCard,
  Settings,
  PanelLeft,
  ArrowUpRight,
  Sparkles,
  Bell,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/chefox/session-provider";
import { Brand } from "./brand";

export const dashboardNav = [
  { label: "Overview", to: "/dashboard", icon: LayoutDashboard },
  { label: "Orders", to: "/dashboard/orders", icon: ShoppingBag },
  { label: "Products", to: "/dashboard/products", icon: Package },
  { label: "Messenger activity", to: "/dashboard/inbox", icon: MessagesSquare },
  { label: "Courier management", to: "/dashboard/courier", icon: Truck },
  { label: "Analytics", to: "/dashboard/analytics", icon: ChartNoAxesCombined },
  { label: "Gross profit", to: "/dashboard/profit", icon: Wallet },
  { label: "Subscription", to: "/dashboard/subscription", icon: CreditCard },
  { label: "Settings", to: "/dashboard/settings", icon: Settings },
] as const;

export function DashboardShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { user, signOut } = useSession();

  return (
    <div className="dashboard-shell">
      <aside className={`dashboard-sidebar ${collapsed ? "collapsed" : ""}`}>
        <div className="hidden sm:block"><Brand compact={collapsed} /></div>
        <div className="sm:hidden"><Brand compact /></div>
        {!collapsed && <div className="sidebar-label">YOUR WORKSPACE</div>}
        <nav className={`dashboard-nav ${collapsed ? "mt-9" : ""}`} aria-label="Dashboard navigation">
          {dashboardNav.map((item) => (
            <Link key={item.to} to={item.to} title={item.label} aria-label={item.label} className={path === item.to || path === item.to + "/" ? "active" : ""}>
              <item.icon />
              {!collapsed && <span className="sidebar-text">{item.label}</span>}
            </Link>
          ))}
        </nav>
        <div className="mt-auto pt-8">
          {!collapsed && (
            <div className="sidebar-text border border-border rounded-md p-4 mb-5">
              <Sparkles className="text-primary w-5 h-5 mb-3" />
              <p className="font-semibold text-xs">Your growth, on autopilot.</p>
              <p className="text-[10px] text-muted-foreground mt-2 mb-3">Manage products, orders and your automation from one place.</p>
              <Button asChild size="sm" variant="outline" className="w-full"><Link to="/dashboard/subscription">Explore plans <ArrowUpRight /></Link></Button>
            </div>
          )}
          <Link to="/" className="flex items-center gap-2 p-2 text-muted-foreground text-xs" title="Back to website">
            <ArrowUpRight className="w-4 h-4" />
            {!collapsed && <span className="sidebar-text">Back to website</span>}
          </Link>
        </div>
      </aside>
      <div className={`dashboard-main ${collapsed ? "collapsed" : ""}`}>
        <header className="dashboard-topbar">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar" title="Toggle sidebar"><PanelLeft /></Button>
            <span className="font-semibold text-xs sm:text-sm">{user?.full_name || user?.username || "My workspace"} <span className="text-muted-foreground hidden sm:inline">/ Workspace</span></span>
          </div>
          <div className="flex items-center gap-3">
            <span className="status hidden sm:inline-flex">Live workspace</span>
            <div className="relative">
              <Button variant="ghost" size="icon" aria-label="Notifications" onClick={() => setNotifications(!notifications)}><Bell /></Button>
              {notifications && <div role="status" className="absolute top-12 right-0 w-64 bg-card p-5 border rounded-md z-40 shadow-lg"><h3 className="font-semibold mb-3">Notifications</h3><p className="text-xs text-muted-foreground leading-6">You’re all caught up. New order and automation notifications will appear here.</p></div>}
            </div>
            <span className="avatar">{(user?.full_name || user?.username || "C").split(/\\s+/).map((part) => part[0]).join("").slice(0,2).toUpperCase()}</span>
            <Button variant="ghost" size="icon" onClick={() => void signOut()} aria-label="Sign out" title="Sign out"><LogOut /></Button>
          </div>
        </header>
        <div className="dashboard-content"><Outlet /></div>
      </div>
    </div>
  );
}
