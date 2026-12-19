import { GoldDashboard } from "@/components/dashboard/GoldDashboard";
import { getGoldData } from "@/lib/getGoldData";

// Prices change at most once a day: regenerate the page in the background at most hourly.
export const revalidate = 3600;

export default async function Home() {
  const data = await getGoldData();
  return <GoldDashboard data={data} />;
}
