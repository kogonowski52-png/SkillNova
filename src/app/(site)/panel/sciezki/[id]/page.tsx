import { AccountOffers } from "@/components/offers/account-offers";
import { commerceMetadata } from "@/lib/commerce/server";
import type { Query } from "@/lib/admin/data";
export const metadata = commerceMetadata;
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}) {
  return (
    <AccountOffers
      section="path"
      target={(await params).id}
      query={await searchParams}
    />
  );
}
