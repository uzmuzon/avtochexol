import { publicMetadata } from "@/lib/public-seo";
import { connection } from "next/server";
import { getCollection, Vehicle } from "@/lib/strapi";
import PricingClient from "./pricing-client";

export const metadata = publicMetadata("/narxnoma", "Avtomobil saloni xizmatlari narxnomasi", "Angor ustaxonasida avtomobil rusumiga qarab chexol, shumoizolyatsiya va salon xizmatlari narxlarini ko‘ring.");

export const instant = false;

export default async function PricingPage() {
  const vehicles = await getCollection<Vehicle>(
    "vehicles?populate[vehicleType]=true&populate[prices][populate][service]=true&sort[0]=sortOrder:asc&pagination[pageSize]=100",
  );
  await connection();
  const generatedAt = new Intl.DateTimeFormat("uz-UZ", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Tashkent",
  }).format(new Date());
  return <PricingClient vehicles={vehicles} generatedAt={generatedAt} />;
}
