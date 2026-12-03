import Link from "next/link";
import { ArrowDown, Compass, Layers3 } from "lucide-react";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCover } from "@/components/course-card";
import { OfferCard, SectionIntro } from "@/components/sections";
import { getOfferType } from "@/lib/offer-pages";
import type { OfferType } from "@/data/offers";

export async function OffersPage({ oferta }: { oferta: OfferType }) {
  const { type, offers, title, description } = await getOfferType(oferta);
  const isPath = type === "sciezki";
  const Icon = isPath ? Compass : Layers3;
  return (
    <>
      <section className={`offer-banner offer-banner-${type}`}>
        <div className="container">
          <Breadcrumb items={[[title, `/${oferta}`]]} jsonLd={false} />
          <div className="offer-banner-grid">
            <div>
              <span className="eyebrow">
                <Icon size={16} /> Oferta w przygotowaniu
              </span>
              <h1>{title}</h1>
              <p>{description}</p>
              <ul>
                <li>
                  {isPath
                    ? "Kolejność nauki ułożona pod cel zawodowy"
                    : "Kilka kursów wokół jednego tematu"}
                </li>
                <li>
                  {isPath
                    ? "Kompetencje, czas i plan zaliczenia"
                    : "Skład zestawu i planowana cena"}
                </li>
              </ul>
              <Link className="text-link" href="#programy">
                Zobacz {isPath ? "ścieżki" : "pakiety"} <ArrowDown size={17} />
              </Link>
            </div>
            <div className="offer-banner-art" aria-hidden="true">
              {offers.slice(0, 3).map((offer) => (
                <CourseCover art={offer.art} key={offer.slug} />
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="section container" id="programy">
        <SectionIntro
          title={
            isPath ? "Wybierz kierunek rozwoju" : "Porównaj zestawy kursów"
          }
        />
        <div className="three-grid">
          {offers.map((offer) => (
            <OfferCard key={offer.slug} offer={offer} type={type} />
          ))}
        </div>
      </section>
    </>
  );
}
