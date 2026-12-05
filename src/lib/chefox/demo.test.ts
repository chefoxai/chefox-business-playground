import { describe, expect, it } from "vitest";
import { calculateProfit, initialProfit } from "./demo";
describe("Transparent profit calculation", () => {
  it("subtracts product cost, delivery expenses, payment fees, other expenses and return losses from revenue", () => {
    expect(
      calculateProfit({
        revenue: 1000,
        productCost: 200,
        deliveryExpenses: 50,
        paymentFees: 30,
        otherExpenses: 40,
        returnLosses: 60,
      }),
    ).toBe(620);
  });
  it("calculates the demo report correctly", () => {
    expect(calculateProfit(initialProfit)).toBe(12936);
  });
  it("preserves losses rather than clamping to zero", () => {
    expect(
      calculateProfit({
        revenue: 100,
        productCost: 200,
        deliveryExpenses: 50,
        paymentFees: 30,
        otherExpenses: 40,
        returnLosses: 60,
      }),
    ).toBe(-280);
  });
});
