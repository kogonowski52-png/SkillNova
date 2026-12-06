import { cache } from "react";
import { pageMeta } from "@/lib/website";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowRight, BookOpen, Check } from "lucide-react";
import { CourseCover } from "@/components/course-card";
import { Signup } from "@/components/marketing/public";
import { MarketingBanner } from "@/components/marketing/banner";
import { marketingLandings } from "@/data/marketing-landings";
import { getCatalog } from "@/lib/catalog";
import { gross } from "@/lib/commerce/model";
import { marketingBlocks } from "@/lib/marketing/model";
import { publicDatabase } from "@/lib/supabase/server";
import { marketingConfig } from "@/lib/marketing/transport";
import { list } from "@/lib/admin/data";

type Props = { params: Promise<{ slug: string }> };
const getLanding = cache(async (slug: string) => {
  const defaultPage = marketingLandings.find((item) => item.slug === slug);
  const custom = marketingConfig()
    ? list(
        (
          await publicDatabase()?.rpc("marketing_public", {
            place: "landing",
            target: slug,
          })
        )?.data,
      )[0]
    : null;
  const blocks = marketingBlocks.safeParse(custom?.blocks).data;
  if (!defaultPage && (!custom || !blocks)) notFound();
  return { defaultPage, custom, blocks };
});

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const { defaultPage, custom } = await getLanding(slug);
  return pageMeta(
    typeof custom?.title === "string"
      ? custom.title
      : (defaultPage?.heading ?? "Kampania Kursavio"),
    defaultPage?.intro ?? "Poznaj program i warunki nauki w Kursavio.",
    `/kampanie/${slug}`,
    { index: false },
  );
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const { defaultPage, custom, blocks } = await getLanding(slug);
  const catalog = await getCatalog();
  const course = catalog.courses.find(
    (item) => item.id === defaultPage?.course,
  );
  const path = catalog.paths.find((item) => item.slug === defaultPage?.anchor);
  const premium = defaultPage?.anchor === "premium";
  const sample = catalog.published.find(
    (item) => item.access === "public_sample",
  );
  const price = path?.price ?? course?.price;
  const external = premium
    ? "/premium"
    : path
      ? `/sciezki/${path.slug}`
      : course
        ? `/kursy/${course.slug}`
        : "/kursy";
  const heading =
    typeof custom?.title === "string" ? custom.title : defaultPage?.heading;
  const intro =
    blocks?.find((x) => x.type === "text")?.text ?? defaultPage?.intro;
  const image = blocks?.find((x) => x.type === "image")?.src;
  return (
    <>
      <section className="marketing-masthead">
        <div className="container marketing-masthead-grid">
          <div>
            <span className="marketing-tag">
              <BookOpen size={17} /> Kursavio · Zapowiedź
            </span>
            <h1>{heading}</h1>
            <p>{intro}</p>
            <Link
              className="marketing-light-button"
              href={premium ? "#warunki" : "#zapis"}
            >
              {premium ? "Zobacz plany" : "Powiadom mnie o dostępności"}{" "}
              <ArrowDown size={18} />
            </Link>
          </div>
          <div className="marketing-page-image">
            <CourseCover
              art={1}
              asset={defaultPage?.image}
              source={image}
              priority
            />
          </div>
        </div>
      </section>
      <section className="container section">
        <MarketingBanner place="landing" target={slug} />
        <div className="marketing-grid">
          <article className="marketing-card">
            <h2>Program nauki</h2>
            <ul>
              {(
                defaultPage?.skills ??
                blocks
                  ?.filter((x) => x.type === "benefits")
                  .flatMap((x) => (x.text ?? "").split("\n")) ??
                []
              ).map((skill) => (
                <li key={skill}>
                  <Check size={16} /> {skill}
                </li>
              ))}
            </ul>
            {course?.audience[0] && (
              <>
                <h3>Dla kogo</h3>
                <p>{course.audience[0]}</p>
              </>
            )}
            <Link href={external} className="text-link">
              Przejdź do pełnego programu <ArrowRight size={17} />
            </Link>
          </article>
          <article className="marketing-card" id="warunki">
            <h2>Cena i warunki</h2>
            {premium ? (
              <p>
                Planowane warianty{" "}
                {catalog.premium.monthly
                  ? gross(catalog.premium.monthly) + " za 30 dni"
                  : ""}{" "}
                {catalog.premium.yearly
                  ? "oraz " + gross(catalog.premium.yearly) + " za 365 dni"
                  : ""}
                . Jednorazowe okresy dostępu.
              </p>
            ) : (
              price !== undefined && (
                <p>
                  Planowana cena <strong>{gross(price)}</strong>
                </p>
              )
            )}
            <p>
              Zapowiedzi są dostępne do przeglądania. Termin udostępnienia
              wynika z recenzji programu i materiałów.
            </p>
            {sample && (
              <Link className="text-link" href={`/kursy/${sample.slug}`}>
                Przykładowa lekcja Akademii
              </Link>
            )}
          </article>
        </div>
        {blocks && (
          <article className="marketing-card">
            {blocks
              .filter((x) =>
                ["heading", "text", "benefits", "legal"].includes(x.type),
              )
              .map((block, i) =>
                block.type === "heading" ? (
                  <h2 key={i}>{block.text}</h2>
                ) : (
                  <p key={i}>{block.text}</p>
                ),
              )}
          </article>
        )}
        <div id="zapis" className="marketing-narrow">
          <Signup
            course={course?.status === "coming_soon" ? course.id : undefined}
          />
        </div>
        <div className="marketing-card marketing-narrow">
          <h2>Pytania o program</h2>
          <details>
            <summary>Kiedy mogę rozpocząć naukę?</summary>
            <p>
              Po zatwierdzeniu programu, przygotowaniu materiałów i uruchomieniu
              dostępu do oferty.
            </p>
          </details>
          <details>
            <summary>Czy zapis na powiadomienie oznacza zakup?</summary>
            <p>
              Zapis służy wyłącznie do poinformowania o dostępności. Zakup
              wymaga osobnej decyzji w koszyku.
            </p>
          </details>
        </div>
      </section>
    </>
  );
}
