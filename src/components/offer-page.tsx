import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowDown,
  Award,
  Check,
  Clock3,
  Layers3,
  LockKeyhole,
} from "lucide-react";
import { AddProduct } from "@/components/commerce/cart";
import { sellableProduct } from "@/lib/commerce/server";
import { gross } from "@/lib/commerce/model";
import { Breadcrumb } from "@/components/breadcrumb";
import { categoryStyle } from "@/components/category-visual";
import { CourseCard, CourseCover, coverSource } from "@/components/course-card";
import { SectionIntro } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { getCatalog } from "@/lib/catalog";
import { getOfferType } from "@/lib/offer-pages";
import { pageMeta, redirectOldPath } from "@/lib/website";
import { pathPrograms } from "@/data/path-programs";
import "@/app/(site)/offers.css";
import type { OfferType } from "@/data/offers";
import { courseCountLabel, priceLabel } from "@/domain/course";

export async function offerMetadata(oferta: OfferType, slug: string) {
  const offer = (await getOfferType(oferta)).offers.find(
    (item) => item.slug === slug,
  );
  if (!offer) {
    await redirectOldPath("/" + oferta + "/" + slug);
    notFound();
  }
  return pageMeta(
    offer.seo?.title || offer.title,
    offer.seo?.description ||
      offer.description ||
      `Program obejmuje ${offer.skills.join(", ")}.`,
    `/${oferta}/${slug}`,
    {
      index: false,
      image: offer.image ?? coverSource(offer.art),
    },
  );
}

export async function OfferPage({
  oferta,
  slug,
}: {
  oferta: OfferType;
  slug: string;
}) {
  const { title, offers, type } = await getOfferType(oferta);
  const { courses: publicCourses, categoryById } = await getCatalog();
  const offer = offers.find((item) => item.slug === slug);
  if (!offer) {
    await redirectOldPath("/" + oferta + "/" + slug);
    notFound();
  }
  const program = pathPrograms[slug];
  const product = await sellableProduct(slug);
  const preferred =
    program?.order?.filter((id) => offer.courses.includes(id)) ?? [];
  const order = product?.courses.map((course) =>
    Number(course.id.slice(3)),
  ) ?? [...preferred, ...offer.courses.filter((id) => !preferred.includes(id))];
  const courses = order.flatMap((id) =>
    publicCourses.filter((course) => Number(course.id.slice(3)) === id),
  );
  const minutes = courses.reduce((total, course) => total + course.minutes, 0);
  const cost = courses.reduce((total, course) => total + course.price, 0);
  const sample = publicCourses.find(
    (course) =>
      course.status === "published" && course.access === "public_sample",
  );
  if (!categoryById[offer.category]) notFound();
  const isPath = type === "sciezki";

  return (
    <>
      <section
        className="course-stage"
        style={categoryStyle(categoryById[offer.category])}
      >
        <div className="container">
          <Breadcrumb
            items={[
              [title, `/${oferta}`],
              [offer.title, `/${oferta}/${slug}`],
            ]}
            jsonLd={false}
          />
          <div className="course-stage-grid">
            <div className="course-stage-copy">
              <span className="course-stage-category">
                {isPath ? "Ścieżka zawodowa" : "Pakiet edukacyjny"}
              </span>
              <h1>{offer.title}</h1>
              <p>{offer.description || offer.skills.join(" · ")}</p>
              <div className="detail-meta">
                <span>
                  <Layers3 size={17} />
                  {courseCountLabel(courses.length)} · {offer.level}
                </span>
                <span>
                  <Clock3 size={17} />
                  Około {minutes ? Math.ceil(minutes / 60) : offer.hours} godz.
                </span>
                {isPath && (
                  <span>
                    <Award size={17} />
                    Certyfikat w planie
                  </span>
                )}
              </div>
              <Link
                className="text-link course-stage-program"
                href="#kursy-w-programie"
              >
                Zobacz kursy w programie <ArrowDown size={17} />
              </Link>
            </div>
            <aside
              className="course-stage-aside"
              aria-label="Cena i dostęp do programu"
            >
              <div className="purchase-panel">
                <div className="course-stage-cover">
                  <CourseCover
                    source={offer.image ?? undefined}
                    art={offer.art}
                    priority
                  />
                  <span className="course-status">
                    {product ? "Dostępne w teście" : "W przygotowaniu"}
                  </span>
                </div>
                <div className="course-purchase-info">
                  <div className="course-purchase-price">
                    <div>
                      <span className="eyebrow">
                        {product
                          ? "Cena zestawu w teście"
                          : "Planowana cena zestawu"}
                      </span>
                      <strong className="purchase-price">
                        {product
                          ? gross(product.amount)
                          : priceLabel(offer.price)}
                      </strong>
                    </div>
                    {product ? (
                      <AddProduct product={product} />
                    ) : (
                      <Button disabled>
                        <LockKeyhole size={16} /> Zakup niedostępny
                      </Button>
                    )}
                  </div>
                  <h2>
                    {product ? "Co obejmuje cena?" : "Co przewiduje cena?"}
                  </h2>
                  <ul className="purchase-facts">
                    <li>
                      <Check size={15} />
                      {courseCountLabel(courses.length)} w zestawie
                    </li>
                    {isPath && (
                      <li>
                        <Award size={15} />
                        {product?.snapshot?.certificate
                          ? "Certyfikat testowy po spełnieniu wymagań"
                          : "Program certyfikacji w przygotowaniu"}
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
      <section className="container section" id="program">
        <div className="offer-member-grid9">
          <article className="offer-surface9">
            <h2>{isPath ? "Mapa kompetencji" : "Czego się nauczysz"}</h2>
            <ul>
              {(product?.snapshot?.goals ?? offer.skills).map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
            {program && (
              <>
                <h3>Projekt końcowy w planie</h3>
                <p>{program.project}</p>
                <p>{program.next}</p>
              </>
            )}
            {isPath && (
              <p>
                Ścieżka rozwija umiejętności praktyczne. Informacja o
                zatwierdzonym dokumencie ukończenia pojawi się wraz z ofertą.
              </p>
            )}
          </article>
          <article className="offer-surface9" id="porownanie">
            <h2>Cena i warunki dostępu</h2>
            {courses.length === order.length && order.length > 0 && (
              <p>
                Suma{" "}
                {product ? "cen w symulatorze" : "aktualnych cen katalogowych"}{" "}
                kursów osobno <strong>{gross(cost)}</strong>.
              </p>
            )}
            <p>
              {product?.snapshot?.accessTerms ??
                "Szczegóły okresu dostępu zostaną zatwierdzone przed otwarciem sprzedaży."}
            </p>
            <p>
              {product?.snapshot?.completionTerms ??
                "Kryteria każdego kursu wynikają z jego programu. Quizy, projekty i egzaminy są opisywane oddzielnie."}
            </p>
            {sample && (
              <Link className="text-link" href={`/kursy/${sample.slug}`}>
                Przykładowy materiał w katalogu
              </Link>
            )}
          </article>
        </div>
        {isPath && (
          <ol className="offer-timeline9">
            {courses.map((course, index) => (
              <li key={course.id}>
                <span className="offer-step9">{index + 1}</span>
                <div>
                  <h3>{course.title}</h3>
                  <p>
                    {course.goals[0]} · {course.minutes} min
                    {course.certificate ? " · kurs przewiduje certyfikat" : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className="section" id="kursy-w-programie">
        <div className="container">
          <SectionIntro title="Kursy w programie" />
          <div className="course-grid">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </div>
      </section>
      <section className="section offer-muted9">
        <div className="container offer-faq9">
          <h2>Pytania o program</h2>
          <details>
            <summary>Jak odblokuję kursy?</summary>
            <p>
              {product
                ? "Po potwierdzeniu płatności testowej kursy pojawią się w Twoim panelu."
                : "Możliwość zakupu pojawi się po zatwierdzeniu i udostępnieniu wszystkich wymaganych kursów."}
            </p>
          </details>
          <details>
            <summary>Czy kursy można kupić oddzielnie?</summary>
            <p>
              Każdy kurs ma własną stronę z ceną, zapowiedzią programu i
              aktualnym statusem.
            </p>
          </details>
          <details>
            <summary>Co otrzymam po ukończeniu?</summary>
            <p>
              Sprawdź kryteria kursu i programu. Lekcje, quizy, projekt oraz
              egzamin mogą mieć odrębne warunki.
            </p>
          </details>
          <h3>Powiązane oferty</h3>
          <ul>
            {offers
              .filter((other) => other.slug !== offer.slug)
              .sort(
                (a, b) =>
                  Number(b.category === offer.category) -
                  Number(a.category === offer.category),
              )
              .slice(0, 3)
              .map((other) => (
                <li key={other.slug}>
                  <Link className="text-link" href={`/${oferta}/${other.slug}`}>
                    {other.title}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </section>
    </>
  );
}
