import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  // Configurable base URL for canonical indexing
  const baseUrl = "https://gurusthan-arunachalam.local";

  const routes = [
    "",
    "/about",
    "/the-pyramid",
    "/meditation",
    "/programs",
    "/seva",
    "/visit",
    "/gallery",
    "/contact",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));
}
