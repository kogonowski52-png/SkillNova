import { RefundList } from "@/components/finance/cases";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <RefundList admin query={await searchParams} />;
}
