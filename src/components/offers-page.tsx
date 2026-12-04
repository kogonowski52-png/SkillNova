import Link from "next/link";
import { ArrowDown, Compass, Layers3 } from "lucide-react";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCover } from "@/components/course-card";
import { OfferCard, SectionIntro } from "@/components/sections";
import { getOfferType } from "@/lib/offer-pages";
import { sellableProduct } from "@/lib/commerce/server";
import { getCatalog } from "@/lib/catalog";
import { param, type Query } from "@/lib/admin/data";
import type { OfferType } from "@/data/offers";
import "@/app/(site)/offers.css";

export async function OffersPage({
  oferta,
  query,
}: {
  oferta: OfferType;
  query: Query;
}) {
  const [{ type, offers, title, description }, { categories, courses }] =
    await Promise.all([getOfferType(oferta), getCatalog()]);
  const isPath = type === "sciezki";
  const Icon = isPath ? Compass : Layers3;
  const byId = new Map(
    courses.map((course) => [Number(course.id.slice(3)), course]),
  );
  const products = new Map(
    await Promise.all(
      offers
        .filter((offer) => offer.slug.startsWith("test-sprzedazy-"))
        .map(
          async (offer) =>
            [offer.slug, await sellableProduct(offer.slug)] as const,
        ),
    ),
  );
  const selected = {
    kategoria: param(query, "kategoria"),
    poziom: param(query, "poziom"),
    cena: param(query, "cena"),
    kursy: param(query, "kursy"),
    czas: param(query, "czas"),
    dostep: param(query, "dostep"),
  };
  const rows = offers.flatMap((offer) => {
    const product = products.get(offer.slug);
    const ids = product
      ? product.courses.map((course) => Number(course.id.slice(3)))
      : offer.courses;
    const minutes = ids.reduce(
      (sum, id) => sum + (byId.get(id)?.minutes ?? 0),
      0,
    );
    const hours = minutes ? Math.ceil(minutes / 60) : offer.hours;
    const entry = {
      ...offer,
      courses: ids,
      hours,
      price: product?.amount ?? offer.price,
    };
    return (!selected.kategoria || entry.category === selected.kategoria) &&
      (!selected.poziom || entry.level === selected.poziom) &&
      (!Number(selected.cena) || entry.price <= Number(selected.cena) * 100) &&
      (!Number(selected.kursy) ||
        entry.courses.length >= Number(selected.kursy)) &&
      (!Number(selected.czas) || entry.hours <= Number(selected.czas)) &&
      (!selected.dostep || selected.dostep === (product ? "test" : "plan"))
      ? [{ entry, isAvailable: !!product }]
      : [];
  });
  const facets = [
    [
      "kategoria",
      "Kategoria",
      categories
        .filter((c) => offers.some((offer) => offer.category === c.id))
        .map((c) => [c.id, c.name]),
    ],
    [
      "poziom",
      "Poziom",
      [...new Set(offers.map((offer) => offer.level))].map((level) => [
        level,
        level,
      ]),
    ],
    [
      "cena",
      "Cena",
      [
        ["80", "Do 80 zł"],
        ["100", "Do 100 zł"],
        ["150", "Do 150 zł"],
      ],
    ],
    [
      "kursy",
      "Liczba kursów",
      [
        ["3", "Minimum 3"],
        ["4", "Minimum 4"],
        ["5", "Minimum 5"],
      ],
    ],
    [
      "czas",
      "Czas",
      [
        ["20", "Do 20 godz."],
        ["30", "Do 30 godz."],
        ["40", "Do 40 godz."],
      ],
    ],
    [
      "dostep",
      "Dostępność",
      [
        ["plan", "W przygotowaniu"],
        ["test", "Dostępne w teście"],
      ],
    ],
  ] as const;
  return (
    <>
      <section className={`offer-banner offer-banner-${type}`}>
        <div className="container">
          <Breadcrumb items={[[title, `/${oferta}`]]} jsonLd={false} />
          <div className="offer-banner-grid">
            <div>
              <span className="eyebrow">
                <Icon size={16} />{" "}
                {isPath
                  ? "Zaplanuj rozwój kompetencji"
                  : "Kilka kursów wokół jednego tematu"}
              </span>
              <h1>{title}</h1>
              <p>{description}</p>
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
        <form
          className="offer-filter9"
          aria-label="Filtry ofert"
          action={`/${type}#programy`}
        >
          {facets.map(([key, label, values]) => (
            <label key={key}>
              {label}
              <select name={key} defaultValue={selected[key]}>
                <option value="">Wszystkie</option>
                {values.map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button className="offer-button9" type="submit">
            Pokaż oferty
          </button>
        </form>
        <p>
          {rows.length} z {offers.length} ofert
          {Object.values(selected).some(Boolean) ? (
            <>
              {" "}
              ·{" "}
              <Link href={`/${type}#programy`} className="text-link">
                Wyczyść filtry
              </Link>
            </>
          ) : null}
        </p>
        <div className="three-grid">
          {rows.map(({ entry, isAvailable }) => (
            <OfferCard
              key={entry.slug}
              offer={entry}
              type={type}
              test={isAvailable}
            />
          ))}
        </div>
        {!rows.length && <p>Zmień filtry, aby zobaczyć więcej ofert.</p>}
      </section>
    </>
  );
}
