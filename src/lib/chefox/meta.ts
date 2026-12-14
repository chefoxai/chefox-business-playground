export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | Chefox AI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | Chefox AI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "fb:app_id", content: "2335085374008311" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
