import { OfferPage, offerMetadata } from "@/components/offer-page";

const type = "sciezki";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  return offerMetadata(type, (await params).slug);
}

export default async function Page({ params }: Props) {
  return <OfferPage oferta={type} slug={(await params).slug} />;
}
