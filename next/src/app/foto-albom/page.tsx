import { publicMetadata } from "@/lib/public-seo";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import AlbumClient from "./album-client";
import { entries, getChexolProjects, getCollection, mediaUrl, Vehicle } from "@/lib/strapi";

const loadAlbum = cache(getChexolProjects);

type PageProps = { searchParams: Promise<{ page?: string | string[] }> };
function pageNumber(value: string | string[] | undefined) {
  const page = typeof value === "string" && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : 1;
  return page;
}

export async function generateMetadata({ searchParams }: PageProps) {
  const page = pageNumber((await searchParams).page);
  const photos = await loadAlbum(page);
  if (page > 1 && !photos.length) notFound();
  return publicMetadata(
    page > 1 ? `/foto-albom?page=${page}` : "/foto-albom",
    `Chexol ishlari fotoalbomi${page > 1 ? ` — ${page}-sahifa` : ""}`,
    "Avtochexol.uz ustaxonasida bajarilgan haqiqiy avtomobil chexoli va salon ishlari fotosuratlarini ko‘ring.",
    photos.map((project) => mediaUrl(project.afterImage)).find(Boolean),
  );
}

export const instant = false;

export default async function PhotoAlbumPage({ searchParams }: PageProps) {
  const page = pageNumber((await searchParams).page);
  const [projects, rawVehicles] = await Promise.all([
    loadAlbum(page),
    getCollection("vehicles?populate[vehicleType]=true&pagination[pageSize]=100"),
  ]);
  if (page > 1 && !projects.length) notFound();
  const vehicleOptionsBySlug = new Map<string, { name: string; slug: string }>();
  for (const vehicle of entries<Vehicle>(rawVehicles)) {
    if (vehicle.name && vehicle.slug && !vehicleOptionsBySlug.has(vehicle.slug)) {
      vehicleOptionsBySlug.set(vehicle.slug, { name: vehicle.name, slug: vehicle.slug });
    }
  }
  const vehicleOptions = Array.from(vehicleOptionsBySlug.values());

  return (
    <main className="content-page">
      <header className="article-topbar">
        <Link className="logo" href="/">AVTO<span>CHEXOL</span><small>.UZ</small></Link>
        <nav className="content-page-nav" aria-label="Asosiy menyu">
          <Link href="/foto-albom" aria-current="page">Fotoalbom</Link>
          <Link href="/biz-haqimizda">Biz haqimizda</Link>
          <Link href="/">Bosh sahifa</Link>
        </nav>
      </header>
      <section className="album-page-content">
        <span className="eyebrow">USTAXONAMIZDAN NAMUNALAR</span>
        <h1>Chexol ishlari fotoalbomi</h1>
        <p className="album-intro">Avtomobilingizni tanlang va tayyor salon ishlarimiz rasmlarini ko‘ring.</p>
        <AlbumClient key={page} initialProjects={projects} vehicleOptions={vehicleOptions} initialPage={page} />
      </section>
    </main>
  );
}
