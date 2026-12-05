import { describe, expect, it } from "vitest";
import { bdt, monthlyEquivalent, planCatalog } from "./plans";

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

describe("package prices", () => {
  it("charges Starter at ৳700 per month", () => {
    const starter = planCatalog.find((plan) => plan.slug === "starter");
    expect(starter?.monthly).toBe(700);
    expect(starter?.yearly).toBe(6720);
  });
});
