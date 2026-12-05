import { MarketingBanner } from "@/components/marketing/banner";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  Layers3,
  Sparkles,
} from "lucide-react";
import { Breadcrumb } from "@/components/breadcrumb";
import { AddProduct } from "@/components/commerce/cart";
import { CourseCover } from "@/components/course-card";
import { getCatalog } from "@/lib/catalog";
import { gross } from "@/lib/commerce/model";
import { sellableProduct } from "@/lib/commerce/server";
import { meta } from "@/lib/seo";
import "../offers.css";

export const metadata = meta(
  "Kursavio Premium",
  "Dwa jednorazowe okresy dostępu do zatwierdzonej biblioteki Kursavio.",
  "/premium",
  { index: false },
);

const questions = [
  [
    "Czy dostęp odnawia się sam?",
    "Każdy okres opłacasz jednorazowo. Możesz ręcznie kupić kolejny okres z panelu. Jeśli masz aktywny okres, nowy zacznie się po jego zakończeniu.",
  ],
  [
    "Które kursy otrzymam?",
    "Podsumowanie zamówienia pokazuje skład zatwierdzonej biblioteki. Ten zakres zostaje zapisany przy zamówieniu. Przyszłe kursy mogą wejść do nowych edycji biblioteki.",
  ],
  [
    "Co się dzieje po wygaśnięciu?",
    "Zachowasz postępy, notatki, wyniki i ważne certyfikaty. Kursy kupione osobno pozostają dostępne według ich własnych warunków.",
  ],
  [
    "Jak działa certyfikat?",
    "Certyfikat jest dostępny tam, gdzie opis kursu przewiduje zatwierdzony program certyfikacji. Wymaga spełnienia warunków programu i potwierdzenia danych uczestnika.",
  ],
];

export default async function PremiumPage() {
  const [{ premium, categoryById, courses }, short, long] = await Promise.all([
    getCatalog(),
    sellableProduct("premium-30"),
    sellableProduct("premium-365"),
  ]);
  const library = [
    ...new Map(
      [...(short?.courses ?? []), ...(long?.courses ?? [])].map((course) => [
        course.id,
        course,
      ]),
    ).values(),
  ];
  const categories = [
    ...new Set(
      courses
        .filter((course) => library.some((entry) => entry.id === course.id))
        .map((course) => categoryById[course.category].name),
    ),
  ];
  const art = [
    "excel-od-podstaw",
    "wykresy-i-wizualizacja-danych",
    "canva-od-podstaw",
  ];
  return (
    <>
      <section className="offer-hero9 premium-hero9">
        <div className="container">
          <Breadcrumb
            items={[["Kursavio Premium", "/premium"]]}
            jsonLd={false}
          />
          <div className="premium-hero-grid9">
            <div>
              <span className="offer-label9">
                <Sparkles size={16} />{" "}
                {library.length
                  ? "Biblioteka testowa"
                  : "Biblioteka w przygotowaniu"}
              </span>
              <h1>
                Kursavio <em>Premium</em>
              </h1>
              <p>
                Wybierz okres nauki i korzystaj z kursów zapisanych w Twojej
                bibliotece.
              </p>
              <Link className="offer-button9" href="#plany">
                Porównaj plany <ArrowDown size={18} />
              </Link>
            </div>
            <div className="premium-art9" aria-hidden="true">
              {art.map((image, index) => (
                <CourseCover
                  key={image}
                  source={`/images/courses/${image}.webp`}
                  art={index}
                  priority={index === 1}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="container section" id="plany">
        <div className="offer-section-title9">
          <span className="eyebrow">Jeden zakup, określony czas</span>
          <h2>Wybierz okres dostępu</h2>
        </div>
        <div className="premium-plans9">
          {(
            [
              { days: 30, amount: premium.monthly, product: short },
              { days: 365, amount: premium.yearly, product: long },
            ] as const
          ).map(({ days, amount, product }) => (
            <article className="offer-surface9 premium-plan9" key={days}>
              <span className="offer-label9">
                <Clock3 size={16} /> {days} dni
              </span>
              <h3>Premium {days}</h3>
              <p>{product ? "Cena w symulatorze" : "Planowana cena"}</p>
              <strong className="premium-price9">
                {product
                  ? gross(product.amount)
                  : amount === undefined
                    ? "W przygotowaniu"
                    : gross(amount)}
              </strong>
              <p>Jednorazowa płatność</p>
              <ul>
                <li>
                  <Check size={17} />{" "}
                  {product
                    ? `${product.courses.length} w zatwierdzonej bibliotece testowej`
                    : "Zakres biblioteki czeka na zatwierdzenie"}
                </li>
                <li>
                  <Check size={17} /> Każdy dzień to 24 godziny dostępu
                </li>
                <li>
                  <Check size={17} /> Ręczny zakup kolejnego okresu
                </li>
              </ul>
              {product ? (
                <AddProduct product={product} />
              ) : (
                <span className="offer-state9">Zakup w przygotowaniu</span>
              )}
            </article>
          ))}
        </div>
      </section>
      <section className="offer-muted9" id="biblioteka">
        <div className="container section">
          <div className="offer-section-title9">
            <span className="eyebrow">
              <Layers3 size={16} /> Zawartość planów
            </span>
            <h2>Biblioteka Premium</h2>
            <p>
              {library.length
                ? `Liczba dostępnych kursów testowych: ${library.length}. Kategorie: ${categories.join(", ")}.`
                : "Obecnie 0 kursów w zatwierdzonej bibliotece publicznej. Skład zostanie podany po recenzjach."}
            </p>
          </div>
          {library.length > 0 && (
            <div className="offer-member-grid9">
              {library.map((course) => (
                <article
                  className="offer-surface9 offer-member9"
                  key={course.id}
                >
                  <BookOpen size={22} />
                  <h3>
                    <Link href={`/kursy/${course.slug}`}>{course.title}</Link>
                  </h3>
                  <p>
                    {course.materials
                      .map((material) => material.name ?? material.kind)
                      .join(" · ") || "Lekcje online"}
                  </p>
                </article>
              ))}
            </div>
          )}
          <Link className="text-link" href="/kursy">
            Przejrzyj zapowiedzi w katalogu <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <section className="container section">
        <div className="offer-faq9">
          <h2>Pytania o Premium</h2>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <MarketingBanner place="premium" />
    </>
  );
}
