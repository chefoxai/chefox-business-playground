export const planCatalog = [
  {
    slug: "starter",
    name: "Starter",
    copy: "A smarter start for growing stores.",
    monthly: 2900,
    yearly: 27840,
    featured: false,
    features: [
      "1 Facebook Page",
      "500 AI conversations / month",
      "Order & inventory management",
      "Essential business analytics",
    ],
  },
  {
    slug: "growth",
    name: "Growth",
    copy: "More automation. More possibilities.",
    monthly: 7900,
    yearly: 75840,
    featured: true,
    features: [
      "Everything in Starter",
      "3,000 AI conversations / month",
      "Facebook comment workflows",
      "Profit & customer insights",
      "Priority support",
    ],
  },
  {
    slug: "scale",
    name: "Scale",
    copy: "For businesses ready for what’s next.",
    monthly: 14900,
    yearly: 143040,
    featured: false,
    features: [
      "Everything in Growth",
      "10,000 AI conversations / month",
      "Advanced monthly reports",
      "Multi-channel preparation",
      "Dedicated onboarding",
    ],
  },
] as const;

export function bdt(value: number) {
  const formatted = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 }).format(
    Math.abs(value),
  );
  return `${value < 0 ? "−" : ""}৳${formatted}`;
}

export function monthlyEquivalent(yearlyPrice: number) {
  return Math.round(yearlyPrice / 12);
}
