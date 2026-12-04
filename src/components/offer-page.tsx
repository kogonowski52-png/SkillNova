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
  const courses = offer.courses.flatMap((id) =>
    publicCourses.filter((course) => Number(course.id.slice(3)) === id),
  );
  if (!categoryById[offer.category]) notFound();
  const isPath = type === "sciezki";
  const product = !isPath ? await sellableProduct(slug) : null;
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
                  Około {offer.hours} godz.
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
                    {product ? "Pakiet testowy" : "W przygotowaniu"}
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
                        Certyfikat po zaliczeniu programu
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        </div>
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
    </>
  );
}
