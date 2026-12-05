import { ClientOnly } from "@tanstack/react-router";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { revenueData } from "@/lib/chefox/demo";
export function RevenueChart({
  small = false,
  period = "month",
}: {
  small?: boolean;
  period?: string;
}) {
  const data =
    period === "week"
      ? revenueData.map((d, i) => ({
          ...d,
          name: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i] ?? "",
          revenue: Math.round(d.revenue / 4),
          expenses: Math.round(d.expenses / 4),
        }))
      : revenueData;
  return (
    <ClientOnly fallback={<div className={small ? "h-40" : "h-64"} />}>
      <ResponsiveContainer width="100%" height={small ? 160 : 255}>
        <AreaChart data={data} margin={{ top: 5, right: 5, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id={small ? "miniRevenue" : "revenueFill"} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 9 }}
            dy={9}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 9 }}
            tickFormatter={(v) => `${v / 1000}k`}
          />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              color: "var(--foreground)",
              fontSize: 11,
            }}
            formatter={(v) => [`৳${Number(v).toLocaleString()}`]}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="var(--primary)"
            strokeWidth={2.5}
            fill={`url(#${small ? "miniRevenue" : "revenueFill"})`}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke="var(--amber)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="transparent"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ClientOnly>
  );
}
const statuses = [
  { name: "Delivered", value: 68, color: "var(--primary)" },
  { name: "Pending", value: 18, color: "var(--amber)" },
  { name: "Cancelled", value: 8, color: "var(--destructive)" },
  { name: "Returned", value: 6, color: "var(--border)" },
];
export function StatusChart({ small = false }: { small?: boolean }) {
  return (
    <>
      <div className="relative">
        <ClientOnly fallback={<div className={small ? "h-32" : "h-48"} />}>
          <ResponsiveContainer width="100%" height={small ? 125 : 190}>
            <PieChart>
              <Pie
                data={statuses}
                dataKey="value"
                innerRadius={small ? 38 : 61}
                outerRadius={small ? 51 : 80}
                paddingAngle={4}
                stroke="none"
                isAnimationActive={false}
              >
                {statuses.map((s) => (
                  <Cell key={s.name} fill={s.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  color: "var(--foreground)",
                  fontSize: 11,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </ClientOnly>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <b className={small ? "text-lg" : "text-2xl"}>1,248</b>
          <span className="text-muted-foreground text-[9px]">Total orders</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        {statuses.map((s) => (
          <div key={s.name} className="flex justify-between text-[9px] text-muted-foreground">
            <span>{s.name}</span>
            <span>{s.value}%</span>
          </div>
        ))}
      </div>
    </>
  );
}
