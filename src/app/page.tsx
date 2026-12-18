import HomePageClient from "@/components/home/HomePageClient";
import { getCommissionStatus } from "@/lib/commissionStatus";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initialCommissionStatus = getCommissionStatus();
  return <HomePageClient initialCommissionStatus={initialCommissionStatus} />;
}
