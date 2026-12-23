import type { Metadata } from "next";

const siteName = "AvtoChexol.uz";

export function publicMetadata(path: string, title: string, description: string, photo?: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website", locale: "uz_UZ", url: path, siteName, title, description,
      ...(photo ? { images: [{ url: photo, alt: title }] } : {}),
    },
    twitter: {
      card: photo ? "summary_large_image" : "summary",
      title, description, ...(photo ? { images: [photo] } : {}),
    },
  };
}
