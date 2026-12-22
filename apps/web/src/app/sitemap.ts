import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://gurusthan.org").replace(/\/$/, "");

  const routes = [
    "",
    "/about",
    "/the-pyramid",
    "/meditation",
    "/programs",
    "/seva",
    "/events",
    "/donate",
    "/visit",
    "/gallery",
    "/contact",
    "/privacy-policy",
    "/terms",
    "/refund-policy",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));
}
