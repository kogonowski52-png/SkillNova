import { MarketingAdmin } from "@/components/marketing/admin";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Query>;
}) {
  return (
    <MarketingAdmin
      section={(await params).section}
      query={await searchParams}
    />
  );
}
