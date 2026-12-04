import { FinanceDashboard } from "@/components/finance/desk";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <FinanceDashboard query={await searchParams} />;
}
