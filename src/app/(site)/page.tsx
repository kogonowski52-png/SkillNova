import { siteUrl, structuredData } from "@/lib/seo";
import { MarketingBanner } from "@/components/marketing/banner";
import { Signup } from "@/components/marketing/public";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CirclePlay,
  Clock3,
  ListChecks,
  QrCode,
  Target,
  Shapes,
} from "lucide-react";
import { brand } from "@/data/brand";
import { getCatalog } from "@/lib/catalog";
import { faq } from "@/data/editorial";
import {
  getArticles,
  getHomepage,
  pageMeta,
  type HomeSettings,
} from "@/lib/website";
import { courseCountLabel, priceLabel } from "@/domain/course";
import { BrandMark } from "@/components/brand";
import {
  CategoryIcon,
  categoryStyle,
  CategoryTile,
} from "@/components/category-visual";
import { CourseCard, CourseCover } from "@/components/course-card";
import { FeaturedTabs } from "@/components/featured-tabs";
import { Accordion, OfferCard, SectionIntro } from "@/components/sections";
import { Reviews } from "@/components/reviews";
import { Button } from "@/components/ui/button";

export async function generateMetadata() {
  const defaultTitle = "Kursavio – Akademia Kompetencji Online";
  const metadata = await pageMeta(
    defaultTitle,
    "Wiedza, która otwiera możliwości. Przeglądaj praktyczne kursy i skorzystaj z bezpłatnej lekcji próbnej.",
    "/",
  );
  return {
    ...metadata,
    title: {
      absolute:
        typeof metadata.title === "string" ? metadata.title : defaultTitle,
    },
  };
}

const sampleHref = "/kursy/pierwsze-polecenie-dla-ai/lekcja";
const benefits = [
  [Shapes, "Znajdź swój kierunek", "Przejrzyj kursy w 10 kategoriach"],
  [Target, "Sprawdź, jak uczymy", "Otwórz lekcję bez logowania"],
  [Clock3, "Ucz się po swojemu", "Wypróbuj lekcję we własnym tempie"],
  [Award, "Zaplanuj rozwój", "Zobacz, które programy obejmą certyfikat"],
] as const;

function Hero({
  plannedCount,
  categoryCount,
  settings,
}: {
  plannedCount: number;
  categoryCount: number;
  settings: HomeSettings;
}) {
  return (
    <>
      <section className="brand-hero" aria-labelledby="brand-hero-title">
        <div className="container brand-hero-grid">
          <div className="brand-hero-copy">
            <p className="brand-hero-kicker">
              <span aria-hidden="true" />
              {brand.subtitle}
            </p>
            <h1 id="brand-hero-title">
              {settings.headline ?? (
                <>
                  Wiedza, która <em>otwiera możliwości.</em>
                </>
              )}
            </h1>
            <p className="brand-hero-description">
              {settings.description ??
                "Rozwijaj praktyczne umiejętności w pracy i poza nią. Poznaj programy od Excela i AI po marketing i projektowanie. Zacznij od bezpłatnej lekcji."}
            </p>
            <div className="brand-hero-actions">
              <Button asChild>
                <Link href={settings.primary_href ?? "/kursy"}>
                  {settings.primary_label ?? "Przeglądaj kursy"}{" "}
                  <ArrowRight size={18} />
                </Link>
              </Button>
              <Button asChild variant="glass">
                <Link href={settings.secondary_href ?? sampleHref}>
                  <CirclePlay size={19} />{" "}
                  {settings.secondary_label ?? "Darmowa lekcja"}
                </Link>
              </Button>
            </div>
            <p className="brand-hero-catalog">
              <strong>{plannedCount}</strong> zapowiedzi kursów{" "}
              <span aria-hidden="true" /> <strong>{categoryCount}</strong>{" "}
              kategorii
            </p>
          </div>
          <div className="brand-hero-media">
            <div className="brand-hero-photo">
              <Image
                src={settings.image ?? "/images/hero.webp"}
                alt=""
                fill
                sizes="(max-width: 760px) 92vw, (max-width: 1200px) 47vw, 600px"
                preload
              />
            </div>
            <Link href={sampleHref} className="brand-hero-lesson">
              <span className="brand-hero-lesson-icon">
                <BookOpen size={23} />
              </span>
              <span>
                <small>Lekcja próbna · 15 min</small>
                <strong>Pierwsze polecenie dla AI</strong>
              </span>
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      <div className="benefit-wrap">
        <ul className="container benefits">
          {(settings.benefits
            ? settings.benefits.map(
                ([title, copy], index) =>
                  [benefits[index % benefits.length][0], title, copy] as const,
              )
            : benefits
          ).map(([Icon, title, copy]) => (
            <li key={title}>
              <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
              <div>
                <strong>{title}</strong>
                <small>{copy}</small>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export default async function Home() {
  const [catalog, settings, articles] = await Promise.all([
    getCatalog(),
    getHomepage(),
    getArticles(),
  ]);
  const {
    courses: publicCourses,
    featured: originalFeatured,
    published: publishedCourses,
    categories: originalCategories,
    categoryById,
    bundles: originalBundles,
    paths: originalPaths,
    premium,
  } = catalog;
  const curated = <T,>(
    keys: string[] | undefined,
    all: readonly T[],
    fallback: readonly T[],
    id: (item: T) => string,
  ) => {
    if (!keys?.length) return fallback;
    const found = keys.flatMap(
      (key) => all.find((item) => id(item) === key) ?? [],
    );
    return found.length ? found : fallback;
  };
  const featuredCourses = curated(
    settings.courses,
    publicCourses,
    originalFeatured,
    (course) => course.id,
  );
  const categories = curated(
    settings.categories,
    originalCategories,
    originalCategories,
    (category) => category.id,
  );
  const bundles = curated(
    settings.bundles,
    originalBundles,
    originalBundles,
    (offer) => offer.slug,
  );
  const paths = curated(
    settings.paths,
    originalPaths,
    originalPaths,
    (offer) => offer.slug,
  );
  const groups = [
    { label: "Wszystkie", courses: featuredCourses.slice(0, 4) },
    ...categories.slice(0, 6).map((category) => ({
      label: category.short,
      courses: [
        ...new Set([
          ...featuredCourses.filter(
            (course) => course.category === category.id,
          ),
          ...publicCourses.filter(
            (course) =>
              course.category === category.id &&
              course.status === "coming_soon",
          ),
        ]),
      ].slice(0, 4),
    })),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: structuredData({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Kursavio",
            url: siteUrl.href,
            inLanguage: "pl",
          }),
        }}
      />
      <Hero
        plannedCount={
          publicCourses.filter((course) => course.status === "coming_soon")
            .length
        }
        categoryCount={originalCategories.length}
        settings={settings}
      />
      {settings.notice && (
        <p className="container public-cms-notice">{settings.notice}</p>
      )}
      <section
        className="section container"
        id="kategorie"
        aria-labelledby="naglowek-kategorie"
      >
        <SectionIntro
          eyebrow="Obszary nauki"
          title="Co chcesz dziś rozwijać?"
          id="naglowek-kategorie"
          copy="Wybierz kategorię i znajdź kurs dopasowany do Twojego celu."
          action={["Przeglądaj katalog", "/kursy"]}
        />
        <div className="category-grid">
          {categories.map((category) => (
            <CategoryTile
              key={category.id}
              category={category}
              count={
                publicCourses.filter(
                  (course) =>
                    course.category === category.id &&
                    course.status === "coming_soon",
                ).length
              }
            />
          ))}
        </div>
      </section>
      <section className="section section-tinted" aria-labelledby="polecane">
        <div className="container">
          <SectionIntro
            eyebrow="Wybór redakcji"
            title="Polecane kursy"
            id="polecane"
            copy="Poznaj programy, nad którymi pracuje akademia."
            action={["Zobacz wszystkie kursy", "/kursy"]}
          />
          <FeaturedTabs
            groups={groups.map((group) => ({
              label: group.label,
              render: group.courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              )),
            }))}
          />
        </div>
      </section>
      <section className="section container" aria-labelledby="sciezki">
        <SectionIntro
          eyebrow="Programy edukacyjne w przygotowaniu"
          title="Ścieżki zawodowe"
          id="sciezki"
          copy="Zobacz, jak połączyć kursy wokół konkretnego celu zawodowego."
          action={["Wszystkie ścieżki", "/sciezki"]}
        />
        <div className="four-grid">
          {paths.slice(0, 4).map((offer) => (
            <OfferCard key={offer.slug} type="sciezki" offer={offer} />
          ))}
        </div>
        <ul className="path-index">
          {paths.slice(4).map((offer) => {
            const category = categoryById[offer.category];
            return (
              <li key={offer.slug}>
                <Link
                  href={`/sciezki/${offer.slug}`}
                  style={categoryStyle(category)}
                >
                  <span className="category-icon">
                    <CategoryIcon category={category} size={20} />
                  </span>
                  <span>
                    <strong>{offer.title}</strong>
                    <small>
                      {courseCountLabel(offer.courses.length)} · {offer.hours}{" "}
                      godz. · {priceLabel(offer.price)} w planie
                    </small>
                  </span>
                  <ArrowRight size={17} />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="section section-tinted" aria-labelledby="nowe">
        <div className="container">
          <SectionIntro
            eyebrow="Dostępne materiały"
            title="Najnowsze w akademii"
            id="nowe"
            action={[
              "Darmowe materiały",
              "/kursy?darmowe=1&dostepnosc=published",
            ]}
          />
          {publishedCourses.length ? (
            <div className="new-layout">
              {publishedCourses.slice(0, 3).map((course) => (
                <article className="new-feature" key={course.id}>
                  <CourseCover {...course.cover} />
                  <div>
                    <span className="eyebrow">Darmowa lekcja</span>
                    <h3>{course.title}</h3>
                    <p>{course.summary}</p>
                    <Link className="text-link" href={`/kursy/${course.slug}`}>
                      Poznaj lekcję <ArrowRight size={16} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p>Materiały pojawią się po publikacji.</p>
          )}
        </div>
      </section>
      <section className="section container" aria-labelledby="pakiety">
        <SectionIntro
          eyebrow="Zestawy kursów w przygotowaniu"
          title="Pakiety edukacyjne"
          id="pakiety"
          action={["Wszystkie pakiety", "/pakiety"]}
        />
        <div className="three-grid">
          {bundles.map((offer) => (
            <OfferCard key={offer.slug} type="pakiety" offer={offer} />
          ))}
        </div>
      </section>
      <section className="section learning-section" aria-labelledby="nauka">
        <div className="container split-section">
          <div>
            <SectionIntro
              eyebrow="Planowany sposób nauki"
              title="Od pierwszej lekcji do certyfikatu"
              id="nauka"
            />
            <ol className="learning-steps">
              {[
                "Wybierz kurs",
                "Ucz się we własnym tempie",
                "Wykonuj praktyczne ćwiczenia",
                "Sprawdź swoją wiedzę",
                "Zdobądź certyfikat ukończenia",
              ].map((item, index) => (
                <li key={item}>
                  <span>{index + 1}</span>
                  {item}
                </li>
              ))}
            </ol>
            <Link className="text-link" href="/panel-demo">
              Zobacz panel demonstracyjny <ArrowRight size={17} />
            </Link>
          </div>
          <div className="learning-preview">
            <div className="preview-toolbar">
              <BrandMark />
              <span>Panel nauki</span>
              <small>Demonstracja</small>
            </div>
            <div className="preview-content">
              <div className="preview-side">
                <small>PROGRAM KURSU</small>
                <span>
                  <Check size={14} /> Wprowadzenie
                </span>
                <strong>
                  <CirclePlay size={15} /> Twoje pierwsze polecenie
                </strong>
                <span>
                  <ListChecks size={14} /> Ćwiczenie
                </span>
              </div>
              <div className="preview-lesson">
                <span className="eyebrow">Przykładowa lekcja</span>
                <h3>Zacznij od celu</h3>
                <p>
                  Zapisz rezultat, którego oczekujesz, dodaj kontekst i określ
                  format odpowiedzi.
                </p>
                <div className="preview-bar">
                  <span />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section
        className="section container split-section certificate-section"
        aria-labelledby="certyfikat"
      >
        <figure
          className="certificate"
          id="wzor-certyfikatu"
          aria-label="Wzór certyfikatu ukończenia"
        >
          <div className="certificate-frame">
            <div className="certificate-heading">
              <span>
                <BrandMark />
                {brand.name}
              </span>
              <span>Wzór dokumentu</span>
            </div>
            <div className="certificate-main">
              <span>{brand.subtitle}</span>
              <strong>Certyfikat ukończenia</strong>
              <p>Imię i nazwisko uczestnika</p>
              <p className="certificate-example">
                Nazwa szkolenia i zakres kompetencji
              </p>
            </div>
            <div className="certificate-meta">
              <span>Data i numer dokumentu</span>
              <Award size={28} aria-hidden="true" />
              <span>
                <QrCode size={18} aria-hidden="true" /> Kod weryfikacyjny w
                planie
              </span>
            </div>
          </div>
        </figure>
        <div>
          <SectionIntro
            eyebrow="Wizualizacja dokumentu"
            title="Jak otrzymasz certyfikat?"
            id="certyfikat"
            copy="Po uruchomieniu programu ukończ lekcje i zalicz końcowe sprawdzenie wiedzy. Kursy, które przewidują certyfikat, mają odpowiednie oznaczenie w katalogu."
          />
          <Link href="/akademia#certyfikaty" className="text-link">
            Informacje o certyfikatach <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <section className="section premium-section" aria-labelledby="premium">
        <div className="container split-section">
          <div>
            <SectionIntro
              eyebrow="Oferta w przygotowaniu"
              title="Kursavio Premium"
              id="premium"
              copy="Dwa jednorazowe okresy dostępu do zatwierdzonej biblioteki kursów."
            />
            <p className="premium-features">
              <Link className="text-link" href="/premium">
                Porównaj plany Premium <ArrowRight size={17} />
              </Link>
            </p>
          </div>
          <div className="two-grid premium-prices">
            {(
              [
                [premium.monthly, "30 dni"],
                [premium.yearly, "365 dni"],
              ] as const
            ).map(([price, period]) => (
              <div key={period}>
                <small>{period} · cena planowana</small>
                <strong>
                  {price === undefined
                    ? "Cena w przygotowaniu"
                    : priceLabel(price)}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section container">
        <div className="free-banner">
          <div>
            <span className="eyebrow">Dostęp bez konta</span>
            <h2>Zacznij od darmowej lekcji</h2>
            <p>
              Ułóż pierwsze polecenie dla AI i sprawdź odpowiedź według trzech
              prostych kryteriów.
            </p>
          </div>
          <Button asChild>
            <Link href={sampleHref}>
              Otwórz darmową lekcję <ArrowRight size={17} />
            </Link>
          </Button>
        </div>
      </section>
      <Reviews reviews={[]} />
      <section className="section section-tinted" aria-labelledby="blog">
        <div className="container">
          <SectionIntro
            eyebrow="Czytelnia Kursavio"
            title="Blog edukacyjny"
            id="blog"
            action={["Zobacz artykuły", "/blog"]}
          />
          <div className="three-grid">
            {articles.map((article) => (
              <article className="editorial-card" key={article.slug}>
                <CourseCover source={article.imagePath} art={article.image} />
                <div>
                  <span className="eyebrow">
                    {article.category} · {article.minutes} min
                  </span>
                  <h3>
                    <Link
                      className="course-link"
                      href={`/blog/${article.slug}`}
                    >
                      {article.title}
                    </Link>
                  </h3>
                  <p>{article.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section
        className="section container faq-layout"
        id="faq"
        aria-labelledby="pytania"
      >
        <SectionIntro
          eyebrow="Centrum pomocy"
          title="Najczęściej zadawane pytania"
          id="pytania"
        />
        <Accordion items={settings.faq ?? faq} />
      </section>
      <section className="container marketing-narrow">
        <Signup />
      </section>
      <MarketingBanner place="home" />
    </>
  );
}
