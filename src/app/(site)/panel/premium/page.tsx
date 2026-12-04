import { AccountOffers } from "@/components/offers/account-offers";
import { commerceMetadata } from "@/lib/commerce/server";
import type { Query } from "@/lib/admin/data";
export const metadata = commerceMetadata;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <AccountOffers section="premium" query={await searchParams} />;
}
