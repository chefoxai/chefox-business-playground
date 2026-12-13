export type ProfitOrderLine = {
  quantity: number;
  unitCost: number | string;
  lineTotal: number | string;
};

export type ProfitOrder = {
  status: string;
  subtotal: number | string;
  items: ProfitOrderLine[];
};

export type DeliveredProfitSummary = {
  revenue: number;
  productCost: number;
  grossProfit: number;
  grossMarginPercent: number;
};

/**
 * Gross profit is based only on delivered orders and the unit-cost snapshots
 * stored when each order was created. Delivery fees and operating expenses are
 * intentionally excluded from product revenue/cost calculations.
 */
export function calculateDeliveredProfit(orders: readonly ProfitOrder[]): DeliveredProfitSummary {
  const delivered = orders.filter((order) => order.status === "Delivered");
  const revenue = delivered.reduce((sum, order) => sum + Number(order.subtotal), 0);
  const productCost = delivered.reduce(
    (sum, order) => sum + order.items.reduce(
      (itemSum, item) => itemSum + Number(item.unitCost || 0) * Number(item.quantity),
      0,
    ),
    0,
  );
  const grossProfit = revenue - productCost;

  return {
    revenue,
    productCost,
    grossProfit,
    grossMarginPercent: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
  };
}
