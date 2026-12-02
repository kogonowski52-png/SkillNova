import { Breadcrumb } from "@/components/breadcrumb";
import { OfferCard, SectionIntro } from "@/components/sections";
import { getOfferType } from "@/lib/offer-pages";
import type { OfferType } from "@/data/offers";

export function OffersPage({ oferta }: { oferta: OfferType }) {
  const { type, offers, title, description } = getOfferType(oferta);
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb items={[[title, `/${oferta}`]]} jsonLd={false} />
          <span className="eyebrow">Oferta w przygotowaniu</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      <section className="section container">
        <SectionIntro title="Planowane programy" />
        <div className="three-grid">
          {offers.map((offer) => (
            <OfferCard key={offer.slug} offer={offer} type={type} />
          ))}
        </div>
      </section>
    </>
  );
}
