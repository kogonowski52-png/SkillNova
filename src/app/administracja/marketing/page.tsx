import { MarketingAdmin } from "@/components/marketing/admin";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <MarketingAdmin query={await searchParams} />;
}
