import { AdminOffers } from "@/components/offers/admin-offers";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <AdminOffers section="premium" query={await searchParams} />;
}
