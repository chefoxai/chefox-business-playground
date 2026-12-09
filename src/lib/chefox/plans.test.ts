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
  const price = (slug: string) => planCatalog.find((plan) => plan.slug === slug);
  it("charges Starter at ৳499 per month", () => expect(price("starter")?.monthly).toBe(499));
  it("charges Business at ৳999 per month", () => {
    expect(price("growth")?.name).toBe("Business");
    expect(price("growth")?.monthly).toBe(999);
  });
  it("charges Premium at ৳1,999 per month", () => {
    expect(price("scale")?.name).toBe("Premium");
    expect(price("scale")?.monthly).toBe(1999);
  });
});
