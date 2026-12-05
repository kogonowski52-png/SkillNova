import type { MarketingBlock } from "@/lib/marketing/model";

const templates: readonly [
  id: string,
  title: string,
  lead: string,
  text: string,
  link: string,
][] = [
  [
    "welcome",
    "Witaj w Kursavio",
    "Wybierz temat, którego chcesz się nauczyć.",
    "Zacznij od jednego zadania, które wykonujesz regularnie. Zachowaj jego wynik i wróć do niego po kolejnej lekcji.",
    "/kursy",
  ],
  [
    "course_release",
    "Nowość w Akademii",
    "Wszystko, co potrzebne do rozpoczęcia nauki.",
    "Otwórz aktualny program kursu i sprawdź stan materiałów, zasady dostępu oraz wymagania.",
    "/kursy",
  ],
  [
    "bundle_next",
    "Kilka kursów wokół jednego tematu",
    "Poznaj programy złożone z kilku kursów.",
    "Porównaj kolejność nauki, liczbę godzin i aktualny stan oferty. Na stronie programu znajdziesz listę kursów.",
    "/pakiety",
  ],
  [
    "premium_next",
    "Dwa okresy Kursavio Premium",
    "Zaplanuj naukę w wybranym okresie.",
    "Sprawdź zakres zatwierdzonej biblioteki i aktualne warunki. Każdy zakup Premium obejmuje osobny okres.",
    "/premium",
  ],
  [
    "excel",
    "Uporządkuj arkusz w trzech krokach",
    "Sprawdź dane przed obliczeniami.",
    "Oddziel nagłówki od danych, sprawdź format liczb i policz liczbę pustych wierszy. Na końcu porównaj wynik na kilku przykładach.",
    "/kampanie/excel-od-podstaw",
  ],
  [
    "ai",
    "Polecenie do AI, które łatwo sprawdzić",
    "Dopisz oczekiwany format odpowiedzi.",
    "Zacznij od zadania na danych przykładowych. Poproś o oznaczenie niepewnych elementów i zweryfikuj wynik przed użyciem.",
    "/kampanie/chatgpt-od-podstaw",
  ],
  [
    "canva",
    "Czytelna kompozycja w Canvie",
    "Najpierw wybierz główną informację.",
    "Ustal jeden najważniejszy nagłówek. Zadbaj o kontrast tekstu, sprawdź odstępy i obejrzyj grafikę w rozmiarze telefonu.",
    "/kampanie/canva-od-podstaw",
  ],
  [
    "promotion",
    "Sprawdź warunki oferty Kursavio",
    "Cena i zakres są dostępne w podsumowaniu.",
    "Jeśli masz kod, sprawdź jego warunki i aktualną cenę po zalogowaniu. Zniżka zależy od programu oraz ważności kodu.",
    "/koszyk",
  ],
  [
    "cart",
    "Twój koszyk w Kursavio",
    "Możesz wrócić do wybranych programów.",
    "Otwórz koszyk i sprawdź aktualną cenę oraz dostępność. O zakupie decydujesz w podsumowaniu zamówienia.",
    "/koszyk",
  ],
  [
    "course_next",
    "Zaplanuj następny krok",
    "Wykorzystaj to, co już umiesz.",
    "Zanim wybierzesz kolejny kurs, zapisz jedno ćwiczenie, które chcesz powtórzyć na własnych danych.",
    "/kursy",
  ],
  [
    "referral",
    "Polecenia w Kursavio",
    "Udostępnij własny link, jeśli chcesz.",
    "W panelu znajdziesz warunki udziału oraz historię. Program testowy przyznaje kod po rozliczeniu kwalifikowanego zakupu.",
    "/panel/polecenia",
  ],
  [
    "monthly",
    "Miesięczny przegląd Kursavio",
    "Zobacz, czego możesz uczyć się w Akademii.",
    "Wybierz jedną praktyczną umiejętność, przeczytaj aktualny program i zaplanuj pierwsze ćwiczenie.",
    "/kursy",
  ],
  [
    "return_learning",
    "Wróć do rozpoczętej nauki",
    "Zacznij od ostatniej lekcji.",
    "Panel kursanta pozwala sprawdzić postęp i wznowić materiały z aktywnym dostępem.",
    "/panel/kursy",
  ],
  [
    "path_next",
    "Zobacz dalszą ścieżkę nauki",
    "Połącz kursy w uporządkowany program.",
    "Na stronie ścieżki sprawdzisz cele, kolejne etapy i zasady ukończenia.",
    "/sciezki",
  ],
];
export const marketingTemplates = templates.map(
  ([id, title, lead, text, link]) => ({
    id,
    title,
    preheader: lead,
    blocks: [
      { type: "logo" },
      { type: "heading", text: lead },
      { type: "text", text },
      ...(id === "course_release"
        ? [{ type: "course" as const, href: "/kursy/excel-od-podstaw" }]
        : id === "bundle_next"
          ? [{ type: "bundle" as const, href: "/pakiety/ai-i-chatgpt" }]
          : id === "premium_next"
            ? [{ type: "premium" as const, href: "/premium" }]
            : [
                {
                  type: "button" as const,
                  text: "Otwórz Kursavio",
                  href: link,
                },
              ]),
      { type: "divider" },
      {
        type: "legal",
        text: "Możesz zmienić preferencje lub wycofać zgodę w każdej chwili.",
      },
      { type: "unsubscribe" },
    ] satisfies MarketingBlock[],
  }),
);
