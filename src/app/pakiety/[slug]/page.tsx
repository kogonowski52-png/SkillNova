import { OfferPage, offerMetadata } from "@/components/offer-page";
import { getOfferType } from "@/lib/offer-pages";

const type = "pakiety";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return getOfferType(type).offers.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  return offerMetadata(type, (await params).slug);
}

export default async function Page({ params }: Props) {
  return <OfferPage oferta={type} slug={(await params).slug} />;
}
