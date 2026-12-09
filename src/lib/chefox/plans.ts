export const planCatalog = [
  {
    slug: "starter",
    name: "Starter",
    copy: "Everything you need to start automating.",
    monthly: 499,
    yearly: 4790,
    featured: false,
    features: [
      "1 Facebook Page",
      "AI Messenger automation",
      "Basic product management",
      "Basic order management",
      "Limited monthly AI usage",
    ],
  },
  {
    slug: "growth",
    name: "Business",
    copy: "Full automation for growing businesses.",
    monthly: 999,
    yearly: 9590,
    featured: true,
    features: [
      "Up to 3 Facebook Pages",
      "Advanced AI Messenger automation",
      "AI order automation",
      "Product & inventory management",
      "Facebook post automation",
      "Customer management",
      "Business analytics",
    ],
  },
  {
    slug: "scale",
    name: "Premium",
    copy: "Maximum power for serious sellers.",
    monthly: 1999,
    yearly: 19190,
    featured: false,
    features: [
      "Up to 10 Facebook Pages",
      "All Business plan features",
      "Advanced automation",
      "Advanced analytics",
      "Courier integration",
      "Priority support",
      "Higher AI usage limits",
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
