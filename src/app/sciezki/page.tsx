import { OffersPage } from "@/components/offers-page";
import { getOfferType } from "@/lib/offer-pages";
import { meta } from "@/lib/seo";

const type = "sciezki";
const { title, description } = getOfferType(type);
export const metadata = meta(title, description, "/sciezki", { index: false });

export default function Page() {
  return <OffersPage oferta={type} />;
}
