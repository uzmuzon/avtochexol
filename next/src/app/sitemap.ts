import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { entries, Article, getCollection } from "@/lib/strapi";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const staticPages: MetadataRoute.Sitemap = [
    { url: "https://avtochexol.uz", changeFrequency: "weekly", priority: 1 },
    { url: "https://avtochexol.uz/foto-albom", changeFrequency: "weekly", priority: 0.9 },
    { url: "https://avtochexol.uz/narxnoma", changeFrequency: "monthly", priority: 0.8 },
    { url: "https://avtochexol.uz/kalkulyator", changeFrequency: "monthly", priority: 0.8 },
    { url: "https://avtochexol.uz/biz-haqimizda", changeFrequency: "monthly", priority: 0.7 },
  ];

  try {
    const raw = await getCollection("articles?fields[0]=slug&fields[1]=publishedAt&pagination[pageSize]=100");
    const articles = entries<Article>(raw).filter((article, index, items) => article.slug && items.findIndex((item) => item.slug === article.slug) === index);
    return [
      ...staticPages,
      ...articles
        .filter((article) => article.slug)
        .map((article) => ({
          url: `https://avtochexol.uz/maqola/${encodeURIComponent(article.slug!)}`,
          lastModified: article.publishedAt ? new Date(article.publishedAt) : undefined,
          changeFrequency: "monthly" as const,
          priority: 0.7,
        })),
    ];
  } catch {
    return staticPages;
  }
}
