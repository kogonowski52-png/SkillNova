import { SalesDashboard } from "@/components/commerce/admin";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <SalesDashboard query={await searchParams} />;
}
