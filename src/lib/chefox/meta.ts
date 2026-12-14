const SITE_URL = "https://chefoxai.com";
const SOCIAL_IMAGE = `${SITE_URL}/images/chefox-network.png`;

export function pageHead(title: string, description: string, path?: string) {
  const canonicalUrl = path ? `${SITE_URL}${path.endsWith("/") ? path : `${path}/`}` : undefined;
  return {
    meta: [
      { title: `${title} | Chefox AI` },
      { name: "description", content: description },
      { name: "robots", content: "index,follow" },
      { property: "fb:app_id", content: "2335085374008311" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Chefox AI" },
      { property: "og:title", content: `${title} | Chefox AI` },
      { property: "og:description", content: description },
      ...(canonicalUrl ? [{ property: "og:url", content: canonicalUrl }] : []),
      { property: "og:image", content: SOCIAL_IMAGE },
      { property: "og:image:alt", content: "Chefox AI — AI automation for ecommerce businesses" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: `${title} | Chefox AI` },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: SOCIAL_IMAGE },
    ],
    links: canonicalUrl ? [{ rel: "canonical", href: canonicalUrl }] : [],
  };
}
