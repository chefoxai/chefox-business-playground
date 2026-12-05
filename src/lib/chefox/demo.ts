export const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
export type ProfitInputs = {
  revenue: number;
  productCost: number;
  deliveryExpenses: number;
  paymentFees: number;
  otherExpenses: number;
  returnLosses: number;
};
export const initialProfit: ProfitInputs = {
  revenue: 28450,
  productCost: 11200,
  deliveryExpenses: 1840,
  paymentFees: 854,
  otherExpenses: 1200,
  returnLosses: 420,
};
export function calculateProfit(values: ProfitInputs) {
  return (
    values.revenue -
    values.productCost -
    values.deliveryExpenses -
    values.paymentFees -
    values.otherExpenses -
    values.returnLosses
  );
}
export type Order = {
  id: string;
  customer: string;
  initials: string;
  product: string;
  amount: number;
  status: "Pending" | "Delivered" | "Cancelled" | "Returned" | "Processing";
  channel: string;
};
export const demoOrders: Order[] = [
  {
    id: "CF-1048",
    customer: "Olivia Bennett",
    initials: "OB",
    product: "Everyday tote bag",
    amount: 89,
    status: "Pending",
    channel: "Messenger",
  },
  {
    id: "CF-1047",
    customer: "James Wilson",
    initials: "JW",
    product: "Studio headphones",
    amount: 149,
    status: "Delivered",
    channel: "Website",
  },
  {
    id: "CF-1046",
    customer: "Emma Davis",
    initials: "ED",
    product: "Essential sweatshirt",
    amount: 65,
    status: "Processing",
    channel: "Messenger",
  },
  {
    id: "CF-1045",
    customer: "Noah Martinez",
    initials: "NM",
    product: "Everyday tote bag",
    amount: 89,
    status: "Delivered",
    channel: "Facebook",
  },
  {
    id: "CF-1044",
    customer: "Ava Thompson",
    initials: "AT",
    product: "Ceramic coffee set",
    amount: 48,
    status: "Cancelled",
    channel: "Website",
  },
  {
    id: "CF-1043",
    customer: "Liam Parker",
    initials: "LP",
    product: "Studio headphones",
    amount: 149,
    status: "Returned",
    channel: "Messenger",
  },
];
export const revenueData = [
  { name: "Jun", revenue: 12400, expenses: 7100 },
  { name: "Jul", revenue: 15800, expenses: 9400 },
  { name: "Aug", revenue: 14200, expenses: 8400 },
  { name: "Sep", revenue: 21600, expenses: 11200 },
  { name: "Oct", revenue: 19500, expenses: 10600 },
  { name: "Nov", revenue: 25800, expenses: 14400 },
  { name: "Dec", revenue: 28450, expenses: 15514 },
];
export const products = [
  {
    name: "Everyday tote bag",
    category: "Accessories",
    price: 89,
    stock: 124,
    sold: 286,
    icon: "bag",
  },
  {
    name: "Studio headphones",
    category: "Electronics",
    price: 149,
    stock: 48,
    sold: 192,
    icon: "headphones",
  },
  {
    name: "Essential sweatshirt",
    category: "Apparel",
    price: 65,
    stock: 86,
    sold: 154,
    icon: "shirt",
  },
  {
    name: "Ceramic coffee set",
    category: "Home & living",
    price: 48,
    stock: 32,
    sold: 98,
    icon: "coffee",
  },
];
export function exportOrders(orders: Order[]) {
  const csv = [
    "Order,Customer,Product,Amount,Status,Channel",
    ...orders.map((o) => [o.id, o.customer, o.product, o.amount, o.status, o.channel].join(",")),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "chefox-demo-orders.csv";
  link.click();
  URL.revokeObjectURL(url);
}
