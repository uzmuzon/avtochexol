import { publicMetadata } from "@/lib/public-seo";
import { connection } from "next/server";
import { getCollection, Vehicle } from "@/lib/strapi";
import CalculatorClient from "./calculator-client";

export const metadata = publicMetadata("/kalkulyator", "Avtomobil saloni narx kalkulyatori", "Avtomobil rusumini va kerakli salon xizmatlarini tanlab, umumiy narxni hisoblang.");

export const instant = false;

export default async function CalculatorPage() {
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
  return <CalculatorClient vehicles={vehicles} generatedAt={generatedAt} />;
}
