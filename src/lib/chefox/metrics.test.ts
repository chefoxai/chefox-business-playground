import { describe, expect, it } from "vitest";
import { calculateDeliveredProfit } from "./metrics";

describe("delivered gross profit", () => {
  it("uses delivered order revenue and the saved product cost snapshots", () => {
    const result = calculateDeliveredProfit([
      {
        status: "Delivered",
        subtotal: "1000.00",
        items: [
          { quantity: 2, unitCost: "200.00", lineTotal: "600.00" },
          { quantity: 1, unitCost: "100.00", lineTotal: "400.00" },
        ],
      },
      {
        status: "Pending",
        subtotal: "500.00",
        items: [{ quantity: 1, unitCost: "100.00", lineTotal: "500.00" }],
      },
      {
        status: "Cancelled",
        subtotal: "300.00",
        items: [{ quantity: 1, unitCost: "50.00", lineTotal: "300.00" }],
      },
    ]);

    expect(result).toEqual({
      revenue: 1000,
      productCost: 500,
      grossProfit: 500,
      grossMarginPercent: 50,
    });
  });

  it("returns zero margin when no delivered revenue exists", () => {
    expect(calculateDeliveredProfit([
      { status: "Processing", subtotal: 200, items: [{ quantity: 1, unitCost: 80, lineTotal: 200 }] },
    ])).toEqual({
      revenue: 0,
      productCost: 0,
      grossProfit: 0,
      grossMarginPercent: 0,
    });
  });

  it("preserves a negative gross profit when product cost exceeds sales", () => {
    const result = calculateDeliveredProfit([
      { status: "Delivered", subtotal: 100, items: [{ quantity: 2, unitCost: 75, lineTotal: 100 }] },
    ]);
    expect(result.grossProfit).toBe(-50);
    expect(result.grossMarginPercent).toBe(-50);
  });
});
