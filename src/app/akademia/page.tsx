import Link from "next/link";
import { Breadcrumb } from "@/components/breadcrumb";
import { Accordion } from "@/components/sections";
import { faq } from "@/data/editorial";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "O akademii",
  "Poznaj Kursavio oraz informacje o dostępności kursów, pomocy i planowanych usługach.",
  "/akademia",
);

const notices = [
  [
    "dla-firm",
    "Oferta dla firm",
    "Przygotowujemy programy rozwoju kompetencji dla zespołów. Szczegóły oferty pojawią się po uruchomieniu kursów.",
  ],
  [
    "konto",
    "Logowanie i rejestracja",
    "Sprawdź dostępność rejestracji i logowania w nagłówku serwisu. Darmowa lekcja jest dostępna bez rejestracji.",
  ],
  [
    "zakupy",
    "Koszyk i płatności",
    "Sprzedaż ruszy po opracowaniu materiałów oraz wdrożeniu zamówień i płatności. Ceny w katalogu są planowane.",
  ],
  [
    "certyfikaty",
    "Weryfikacja certyfikatu",
    "Publiczna weryfikacja zostanie uruchomiona razem z wydawaniem certyfikatów Kursavio.",
  ],
  ["newsletter", "Newsletter", "Zapisy otworzymy przed premierą kursów."],
  [
    "kontakt",
    "Kontakt",
    "Kanał kontaktu zostanie udostępniony przed uruchomieniem kont.",
  ],
  [
    "prywatnosc",
    "Prywatność w obecnym serwisie",
    "Serwis udostępnia publiczny katalog i bezpłatną lekcję bez konta. Ulubione kursy zapisujemy lokalnie w przeglądarce. Aplikacja nie używa narzędzi reklamowych ani analitycznych. Szczegółowa polityka prywatności powstanie przed uruchomieniem przetwarzania danych użytkowników.",
  ],
  [
    "regulamin",
    "Regulamin sprzedaży",
    "Regulamin będzie dostępny przed uruchomieniem zamówień.",
  ],
];

export default function AboutPage() {
  return (
    <article className="section container prose-page">
      <Breadcrumb items={[["O akademii", "/akademia"]]} />
      <span className="eyebrow">Akademia Kompetencji Online</span>
      <h1>O Kursavio</h1>
      <p>
        Tworzymy polską akademię praktycznych kompetencji. Już dziś możesz
        porównać programy szkoleń i{" "}
        <Link href="/kursy/pierwsze-polecenie-dla-ai/lekcja">
          otworzyć darmową lekcję
        </Link>
        .
      </p>
      <section id="pomoc">
        <h2>Centrum pomocy</h2>
        <Accordion items={faq} />
      </section>
      {notices.map(([id, title, copy]) => (
        <section id={id} key={id}>
          <h2>{title}</h2>
          <p>{copy}</p>
        </section>
      ))}
    </article>
  );
}
