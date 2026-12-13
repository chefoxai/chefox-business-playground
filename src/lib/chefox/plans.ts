export const planCatalog = [
  {
    slug: "starter",
    name: "Starter",
    copy: "The essentials for a growing Facebook shop.",
    monthly: 499,
    yearly: 4790,
    featured: false,
    features: [
      "1 Facebook Page",
      "Up to 100 products",
      "1,000 AI messages per month",
      "AI Messenger product replies",
      "Order and inventory management",
      "Sales overview and gross profit",
    ],
  },
  {
    slug: "growth",
    name: "Business",
    copy: "More capacity for an expanding business.",
    monthly: 999,
    yearly: 9590,
    featured: true,
    features: [
      "Up to 3 Facebook Pages",
      "Up to 1,000 products",
      "5,000 AI messages per month",
      "AI Messenger order collection",
      "Multi-Page product and inventory management",
      "Order history, sales analytics and gross profit",
    ],
  },
  {
    slug: "scale",
    name: "Premium",
    copy: "Higher limits for established sellers.",
    monthly: 1999,
    yearly: 19190,
    featured: false,
    features: [
      "Up to 10 Facebook Pages",
      "Up to 10,000 products",
      "20,000 AI messages per month",
      "AI Messenger order collection",
      "Product and inventory management",
      "Sales analytics and gross profit",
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
