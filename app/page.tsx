import { GoldDashboard } from "@/components/GoldDashboard";
import { getGoldData } from "@/lib/getGoldData";

export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await getGoldData();
  return <GoldDashboard data={data} />;
}
