import { MarketingAdmin } from "@/components/marketing/admin";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string; id: string }>;
  searchParams: Promise<Query>;
}) {
  return <MarketingAdmin {...await params} query={await searchParams} />;
}
