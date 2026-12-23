import { connection } from "next/server";
import HomeClient from "./home-client";
import { loadSiteData, mediaUrl } from "@/lib/strapi";
import { publicMetadata } from "@/lib/public-seo";
import { cache } from "react";
const loadHome = cache(loadSiteData);

export async function generateMetadata() {
  const data = await loadHome();
  const photo = mediaUrl(data.projects.find((project) => /o‘rindiq.*chexol|chexol.*o‘rindiq/i.test(project.title) && mediaUrl(project.afterImage))?.afterImage) ?? data.projects.map((project) => mediaUrl(project.afterImage)).find(Boolean);
  return publicMetadata("/", "Avtomobil chexoli va salon tikish — Angor", "Angorda avtomobil chexoli, shumoizolyatsiya, salon poligi va potolok tikish. Haqiqiy ishlar, xizmatlar narxi va ustaxona bilan bog‘lanish.", photo);
}


export const instant = false;

export default async function Home() {
  await connection();
  const data = await loadHome();
  return <HomeClient {...data} currentYear={new Date().getFullYear()} />;
}
