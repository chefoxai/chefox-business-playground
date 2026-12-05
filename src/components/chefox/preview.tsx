import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  MessagesSquare,
  Truck,
  ChartNoAxesCombined,
  Wallet,
  Settings,
  ArrowUpRight,
  DollarSign,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Brand } from "./brand";
import { RevenueChart, StatusChart } from "./charts";
export function DashboardPreview() {
  return (
    <div className="dashboard-preview">
      <aside className="preview-sidebar">
        <Brand />
        <div className="preview-nav">
          {[
            [LayoutDashboard, "Overview"],
            [ShoppingBag, "Orders"],
            [Package, "Products"],
            [MessagesSquare, "AI Inbox"],
            [Truck, "Courier management"],
            [ChartNoAxesCombined, "Analytics"],
            [Wallet, "Profit & expenses"],
            [Settings, "Settings"],
          ].map(([Icon, label], i) => {
            const I = Icon as typeof LayoutDashboard;
            return (
              <div key={String(label)} className={`preview-nav-item ${i === 0 ? "selected" : ""}`}>
                <I />
                {String(label)}
              </div>
            );
          })}
        </div>
        <div className="mt-16 p-3 rounded-md border border-border text-[9px] text-muted-foreground">
          <Sparkles className="w-4 h-4 text-primary mb-2" />
          Your growth, on autopilot.
        </div>
      </aside>
      <div className="preview-main">
        <div className="preview-top">
          <div>
            <h3>
              Your business, at a glance <span className="text-amber">✦</span>
            </h3>
            <p>Welcome back! Here’s how your store is doing.</p>
          </div>
          <span className="live-label">
            <span className="live-dot" />
            Demo workspace
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5 mb-4">
          {[
            { label: "Total revenue", value: "$28,450", change: "+18.6%", icon: DollarSign },
            { label: "Total orders", value: "1,248", change: "+12.8%", icon: ShoppingBag },
            { label: "Net profit", value: "$12,936", change: "+24.2%", icon: TrendingUp },
            { label: "AI conversations", value: "3,842", change: "+32.4%", icon: MessagesSquare },
          ].map((m) => (
            <div className="metric" key={m.label}>
              <div className="metric-label">
                {m.label}
                <m.icon className="text-primary" />
              </div>
              <div className="metric-value">{m.value}</div>
              <div className="metric-change">
                <span>↗ {m.change}</span>vs. last month
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
          <div className="chart-panel">
            <div className="chart-title">
              <h3>Revenue overview</h3>
              <div className="chart-legend">
                <span>
                  <i className="legend-dot" />
                  Revenue
                </span>
                <span>
                  <i className="legend-dot expenses" />
                  Expenses
                </span>
              </div>
            </div>
            <RevenueChart small />
          </div>
          <div className="chart-panel hidden sm:block">
            <div className="chart-title">
              <h3>Order status</h3>
            </div>
            <StatusChart small />
          </div>
        </div>
        <div className="flex justify-between items-center mt-4 text-[9px] text-muted-foreground">
          <span className="flex gap-1 items-center">
            <Sparkles className="w-3 h-3 text-primary" />
            AI handled 87% of customer conversations
          </span>
          <Link to="/dashboard" className="flex gap-1 items-center text-primary">
            Open dashboard <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
