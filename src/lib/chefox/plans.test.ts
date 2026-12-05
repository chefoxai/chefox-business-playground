import { describe, expect, it } from "vitest";
import { bdt, monthlyEquivalent } from "./plans";

 describe("BDT currency", () => {
  it("formats positive prices with the Taka symbol", () => {
    expect(bdt(2900)).toBe("৳2,900");
  });
  it("formats yearly billing as a monthly equivalent", () => {
    expect(monthlyEquivalent(27840)).toBe(2320);
  });
  it("preserves a negative profit sign", () => {
    expect(bdt(-280)).toBe("−৳280");
  });
});
