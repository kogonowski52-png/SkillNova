import { SalesPayments } from "@/components/commerce/admin";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <SalesPayments query={await searchParams} />;
}
