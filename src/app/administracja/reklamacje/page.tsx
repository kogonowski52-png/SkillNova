import { ClaimList } from "@/components/finance/cases";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <ClaimList admin query={await searchParams} />;
}
