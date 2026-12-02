import { notFound } from "next/navigation";
import { Award, Check } from "lucide-react";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCard, CourseCover, coverSource } from "@/components/course-card";
import { SectionIntro } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { publicCourses } from "@/data/catalog";
import { getOfferType } from "@/lib/offer-pages";
import { meta } from "@/lib/seo";
import type { OfferType } from "@/data/offers";
import { courseCountLabel, priceLabel } from "@/domain/course";

export function offerMetadata(oferta: OfferType, slug: string) {
  const offer = getOfferType(oferta).offers.find((item) => item.slug === slug);
  if (!offer) notFound();
  return meta(
    offer.title,
    `Planowane kompetencje: ${offer.skills.join(", ")}.`,
    `/${oferta}/${slug}`,
    { index: false, image: coverSource(offer.art) },
  );
}

export function OfferPage({
  oferta,
  slug,
}: {
  oferta: OfferType;
  slug: string;
}) {
  const { title, offers, type } = getOfferType(oferta);
  const offer = offers.find((item) => item.slug === slug);
  if (!offer) notFound();
  const courses = offer.courses.flatMap((id) =>
    publicCourses.filter((course) => Number(course.id.slice(3)) === id),
  );
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb
            items={[
              [title, `/${oferta}`],
              [offer.title, `/${oferta}/${slug}`],
            ]}
            jsonLd={false}
          />
          <span className="eyebrow">Program w przygotowaniu</span>
          <h1>{offer.title}</h1>
          <p>
            {offer.level} · {courseCountLabel(courses.length)} · około{" "}
            {offer.hours} godz.
          </p>
        </div>
      </div>
      <section className="section container detail-layout">
        <div className="detail-main">
          <section className="notice goal-box">
            <h2>Kompetencje w programie</h2>
            <ul>
              {offer.skills.map((skill) => (
                <li key={skill}>
                  <Check size={18} />
                  {skill}
                </li>
              ))}
            </ul>
          </section>
          {type === "sciezki" && (
            <section>
              <h2>
                <Award size={23} /> Certyfikat akademii
              </h2>
              <p>
                Certyfikat ukończenia jest w planie i potwierdzi zaliczenie
                programu SkillNova.
              </p>
            </section>
          )}
        </div>
        <aside>
          <div className="purchase-panel">
            <CourseCover art={offer.art} />
            <div>
              <span className="eyebrow">Cena planowana</span>
              <strong className="purchase-price">
                {priceLabel(offer.price)}
              </strong>
              <Button disabled>Zakup niedostępny</Button>
            </div>
          </div>
        </aside>
      </section>
      <section className="section section-tinted">
        <div className="container">
          <SectionIntro title="Kursy w programie" />
          <div className="course-grid">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
