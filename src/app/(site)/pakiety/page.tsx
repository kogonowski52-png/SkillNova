import { MarketingBanner } from "@/components/marketing/banner";
import type { Query } from "@/lib/admin/data";
import { OffersPage } from "@/components/offers-page";
import { offerTypes } from "@/lib/offer-pages";
import { meta } from "@/lib/seo";

const type = "pakiety";
const { title, description } = offerTypes[type];
export const metadata = meta(title, description, "/pakiety", { index: false });

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <>
      <MarketingBanner place="bundle" />
      <OffersPage oferta={type} query={await searchParams} />
    </>
  );
}
