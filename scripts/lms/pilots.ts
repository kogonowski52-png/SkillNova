import { lessonContent, type LessonBlock } from "../../src/domain/learning";

export const files = {
  excelPdf: "fd741af0-ad2e-40fb-8ecd-3edd8cf28701",
  excelSheet: "fd741af0-ad2e-40fb-8ecd-3edd8cf28702",
  excelFinal: "fd741af0-ad2e-40fb-8ecd-3edd8cf28705",
  aiPdf: "fd741af0-ad2e-40fb-8ecd-3edd8cf28703",
  aiPrompts: "fd741af0-ad2e-40fb-8ecd-3edd8cf28704",
};
type Format = "reading" | "practice";
const lesson = (
  slug: string,
  title: string,
  minutes: number,
  format: Format,
  goals: string[],
  blocks: unknown[],
) => ({
  slug,
  title,
  minutes,
  format,
  content: lessonContent.parse({ version: 1, goals, blocks }),
});
const h = (text: string): LessonBlock => ({ type: "heading", text, level: 2 });
const p = (text: string) => ({ type: "paragraph", text });
const summary = (...items: string[]) => ({ type: "summary", items });
const example = (title: string, text: string) => ({
  type: "example",
  title,
  text,
});
const task = (title: string, text: string, material?: string) => ({
  type: "task",
  title,
  text,
  material,
});
const solution = (title: string, text: string) => ({
  type: "solution",
  title,
  text,
});
const practice = (exercise: unknown) => ({ type: "exercise", exercise });

export const pilots = [
  {
    id: "SN-901",
    slug: "pilot-budzet-excel",
    category: "excel",
    subject: "Arkusze i formuły",
    title: "Domowy budżet w Excelu",
    cover: "/images/courses/excel-od-podstaw.webp",
    subtitle: "Od przejrzystej tabeli do decyzji o wydatkach",
    summary:
      "Zapisz plan i wydatki, policz odchylenia i wybierz jedną zmianę, którą warto wprowadzić w kolejnym miesiącu.",
    accent: "#31685a",
    pale: "#e6f4eb",
    glossary: [
      [
        "Komórka",
        "Pole na przecięciu wiersza i kolumny. C2 oznacza kolumnę C i drugi wiersz.",
      ],
      [
        "Zakres",
        "Grupa komórek zapisana przez adres początku i końca, np. C2:C5.",
      ],
      [
        "Odchylenie",
        "Różnica między wykonaniem a planem w przyjętej konwencji znaków.",
      ],
      [
        "Suma kontrolna",
        "Wynik wyliczony inną metodą w celu wykrycia pominiętych pozycji.",
      ],
    ],
    sources: [
      {
        label: "Microsoft Support · podstawowe zadania w programie Excel",
        url: "https://support.microsoft.com/pl-pl/excel",
      },
      {
        label: "Microsoft Support · funkcje programu Excel",
        url: "https://support.microsoft.com/en-us/excel/functions",
      },
    ],
    modules: [
      {
        title: "Zbuduj bazę budżetu",
        lessons: [
          lesson(
            "zacznij-od-tabeli",
            "Zacznij od czytelnej tabeli",
            8,
            "reading",
            [
              "Rozdzielisz kwotę planowaną od faktycznej.",
              "Przygotujesz wiersze z jednolitymi danymi.",
            ],
            [
              p(
                "Wyobraź sobie koniec miesiąca. Przelewy i paragony mówią, ile zostało zapłacone, ale trudno ocenić, co zmienić w kolejnym budżecie. Wystarczą cztery kategorie i dwie różne kwoty, aby rozmowa o wydatkach stała się konkretna.",
              ),
              {
                type: "illustration",
                source: "/images/courses/excel-od-podstaw.webp",
                alt: "Zielona kompozycja z arkuszem kalkulacyjnym i zaznaczonymi danymi",
                caption: "W arkuszu każda kolumna odpowiada na jedno pytanie.",
              },
              h("Układ tabeli"),
              p(
                "W pierwszym wierszu wpisz nagłówki. W kolumnie A umieść kategorię, w B plan, a w C wydatek. Jedna kategoria w jednym wierszu ułatwia późniejsze sortowanie i porównanie. Wpisz liczby bez dopisku „zł”, a walutę ustaw przez format komórki.",
              ),
              {
                type: "table",
                caption: "Dwa wiersze z domowego budżetu",
                columns: ["Kategoria", "Plan (zł)", "Wydano (zł)"],
                rows: [
                  ["Jedzenie", "730", "810"],
                  ["Transport", "240", "195"],
                ],
              },
              task(
                "Wprowadź dwie kategorie",
                "Otwórz zakładkę Start w arkuszu. Dodaj dwie kategorie, których brakuje, i ustaw format walutowy dla kolumn B i C.",
                files.excelSheet,
              ),
              summary(
                "Oddziel plan od wydatków.",
                "Jedna kategoria zajmuje jeden wiersz.",
                "Jednostkę ustaw przez format liczby.",
              ),
            ],
          ),
          lesson(
            "policz-sume",
            "Policz sumę wydatków",
            9,
            "practice",
            [
              "Zapiszesz zakres komórek i obliczysz sumę.",
              "Sprawdzisz, czy zsumowano cały zestaw danych.",
            ],
            [
              h("Adresy i przedziały"),
              p(
                "Adres C2 wskazuje pierwszą kwotę poniesioną w kategorii Jedzenie. Zakres C2:C5 obejmuje także Transport, Zakupy domowe i Kulturę. Dwukropek łączy początek i koniec przedziału włącznie.",
              ),
              { type: "formula", text: "=SUMA(C2:C5)" },
              { type: "simulator", name: "spreadsheet" },
              practice({
                mode: "single",
                question:
                  "Która formuła obejmuje wszystkie cztery rzeczywiste wydatki?",
                options: ["=SUMA(C2:C5)", "=SUMA(B2:B5)", "=SUMA(C2:C4)"],
                answer: [0],
                explanation:
                  "Kolumna C pokazuje rzeczywiste wydatki, a zakres C2:C5 zawiera wszystkie cztery kategorie. C2:C4 pominęłoby Kulturę.",
              }),
              {
                type: "tip",
                text: "Przy zakresie zatrzymaj się na ostatnim wierszu danych. Jeśli włączysz wiersz sumy, możesz utworzyć odwołanie cykliczne.",
              },
              summary(
                "Rzeczywiste wydatki dają 1440 zł.",
                "Porównaj wynik z sumą wyliczoną ręcznie dla małego zestawu.",
              ),
            ],
          ),
        ],
      },
      {
        title: "Porównaj plan z wykonaniem",
        lessons: [
          lesson(
            "odchylenia",
            "Odczytaj plus i minus",
            8,
            "practice",
            [
              "Policzysz odchylenie dla każdej kategorii.",
              "Rozpoznasz przekroczenie planu i oszczędność.",
            ],
            [
              h("Jedna konwencja znaku"),
              p(
                "W tym kursie odchylenie oznacza **wydano minus plan**. Wartość dodatnia to przekroczenie, a ujemna mówi o kwocie niewykorzystanej z planu. Nazwij kolumnę „Wydano − plan”, aby odbiorca znał znaczenie znaku.",
              ),
              { type: "formula", text: "=C2-B2" },
              example(
                "Porównaj jedzenie z transportem",
                "Jedzenie: 810 − 730 = 80 zł. Transport: 195 − 240 = −45 zł. Oba wyniki są poprawne. Każdy odpowiada na pytanie o inną kategorię.",
              ),
              practice({
                mode: "match",
                question: "Dopasuj wynik do jego znaczenia.",
                pairs: [
                  { left: "80 zł", right: "Plan przekroczony" },
                  { left: "−45 zł", right: "Wydano mniej od planu" },
                  { left: "0 zł", right: "Plan zgodny z wydatkiem" },
                ],
                explanation:
                  "Odejmujesz plan od wydatku. Gdy wydatek jest większy, różnica jest dodatnia.",
              }),
              {
                type: "checklist",
                items: [
                  "Kolumna z różnicą ma jasną nazwę.",
                  "Formuła odwołuje się do tej samej kategorii po obu stronach odejmowania.",
                  "Wiersze z zerem są rozróżniane od pustych komórek.",
                ],
              },
              summary(
                "Przyjęty znak pokazuje kierunek odchylenia.",
                "Sam kolor nie zastępuje wartości ani nazwy kolumny.",
              ),
            ],
          ),
          lesson(
            "sprawdz-wyniki",
            "Wykryj brakujący wiersz",
            8,
            "reading",
            [
              "Przygotujesz sumę kontrolną.",
              "Sprawdzisz, czy różnice w wierszach zgadzają się z podsumowaniem.",
            ],
            [
              h("Policz na dwa sposoby"),
              p(
                "Zsumuj odchylenia w D2:D5, a następnie odejmij sumę planów od sumy wydatków. Obie drogi dają ten sam wynik, jeżeli każda z nich obejmuje te same kategorie. To szybka kontrola kopiowania formuł.",
              ),
              {
                type: "diagram",
                title: "Dwie ścieżki do wyniku",
                nodes: [
                  "Zsumuj odchylenia",
                  "Porównaj wyniki",
                  "Odejmij sumy kolumn",
                ],
              },
              {
                type: "mistakes",
                items: [
                  "Formuła kopiowana do wiersza sumy zamiast ostatniej kategorii.",
                  "Kwota zapisana jako tekst i pominięta przez funkcję.",
                  "Filtr pozostawiony aktywny podczas ręcznego liczenia.",
                ],
              },
              practice({
                mode: "boolean",
                question:
                  "Jeśli wyniki kontroli się różnią, warto porównać zakresy użyte w obu formułach.",
                answer: true,
                explanation:
                  "Częstą przyczyną rozbieżności jest brakujący wiersz w jednej z formuł. Sprawdź najpierw adresy graniczne.",
              }),
              summary(
                "Porównaj dwa niezależnie wyliczone wyniki.",
                "Dopiero po kontroli interpretuj różnicę.",
              ),
            ],
          ),
        ],
      },
      {
        title: "Podejmij decyzję na kolejny miesiąc",
        lessons: [
          lesson(
            "pokaz-budzet",
            "Pokaż, gdzie idą pieniądze",
            8,
            "reading",
            [
              "Dobierzesz prosty wykres słupkowy.",
              "Odróżnisz poziom wydatku od ekscesu względem planu.",
            ],
            [
              h("Dwa pytania, dwa obrazy"),
              p(
                "Jeżeli chcesz pokazać największe wydatki, narysuj kwoty z kolumny C. Jeżeli szukasz przekroczeń, pogrupuj odchylenia z kolumny D i dodaj opisy. Największy wydatek nie zawsze jest kategorią wymagającą reakcji.",
              ),
              {
                type: "chart",
                title: "Rzeczywiste wydatki według kategorii",
                unit: "zł",
                values: [
                  { label: "Jedzenie", value: 810 },
                  { label: "Transport", value: 195 },
                  { label: "Dom", value: 280 },
                  { label: "Kultura", value: 155 },
                ],
              },
              {
                type: "compare",
                leftTitle: "Co kosztuje najwięcej?",
                left: "Wykres kwot z kolumny C pokazuje skalę.",
                rightTitle: "Gdzie zmodyfikować plan?",
                right:
                  "Różnica w kolumnie D pokazuje, gdzie plan i rzeczywistość się rozeszły.",
              },
              practice({
                mode: "multiple",
                question:
                  "Które informacje powinny znaleźć się na czytelnym wykresie wydatków?",
                options: [
                  "Jednostka waluty",
                  "Nazwy kategorii",
                  "Dekoracyjny efekt 3D",
                  "Opis okresu",
                ],
                answer: [0, 1, 3],
                explanation:
                  "Jednostka, kategorie i okres pozwalają odbiorcy odczytać znaczenie słupków. Efekt 3D zniekształca proporcje.",
              }),
              summary(
                "Jedna wizualizacja odpowiada na jedno pytanie.",
                "Skala, nazwy i okres nadają wykresowi kontekst.",
              ),
            ],
          ),
          lesson(
            "zadanie-koncowe",
            "Zadanie końcowe: zaplanuj następny budżet",
            13,
            "practice",
            [
              "Uzupełnisz arkusz i sprawdzisz wynik.",
              "Zaproponujesz zmianę popartą danymi.",
            ],
            [
              h("Oddaj arkusz gotowy do rozmowy"),
              p(
                "Pracuj na kopii zakładki Start. Uzupełnij odchylenia, sumy i krótką rekomendację. Wykorzystaj cztery kategorie i przyjęty znak, aby ktoś inny mógł odtworzyć Twój wynik.",
              ),
              task(
                "Wiersze, suma kontrolna i rekomendacja",
                "Wypełnij kolumnę D do wiersza 5. W wierszu 6 zsumuj plan, wykonanie i różnicę. Pod tabelą wpisz jedną decyzję wraz z kwotą, na przykład korektę limitu lub cel ograniczenia wydatku.",
                files.excelFinal,
              ),
              practice({
                mode: "response",
                style: "formula",
                question:
                  "Wpisz formułę, która w D6 sprawdzi łączne odchylenie inną metodą.",
                sample: "=SUMA(C2:C5)-SUMA(B2:B5)",
                explanation:
                  "Równoważna wersja to =C6-B6, jeżeli B6 i C6 zostały już wyliczone dla wszystkich czterech kategorii.",
              }),
              solution(
                "Porównaj z rozwiązaniem",
                "Plan to 1480 zł, a wydatki wynoszą 1440 zł. Łączne odchylenie to −40 zł. Zwróć uwagę na +80 zł w kategorii Jedzenie mimo ogólnego wyniku poniżej planu. Zakładka Rozwiązanie zawiera formuły i komentarz.",
              ),
              summary(
                "Przed sformułowaniem wniosku sprawdź sumę.",
                "Rekomendacja powinna wskazać kategorię i proponowaną kwotę.",
              ),
            ],
          ),
        ],
      },
    ],
  },
  {
    id: "SN-902",
    slug: "pilot-warsztat-promptow",
    category: "ai",
    subject: "Modele językowe",
    title: "Skuteczne prompty AI",
    cover: "/images/courses/chatgpt-od-podstaw.webp",
    subtitle: "Praktyczny warsztat jasnych poleceń",
    summary:
      "Naucz się pisać sprawdzalne instrukcje, ograniczać założenia modelu i poprawiać rezultat bez przepisywania całego promptu.",
    accent: "#5445a3",
    pale: "#eee8fc",
    glossary: [
      ["Prompt", "Polecenie i kontekst przekazywane modelowi."],
      [
        "Format odpowiedzi",
        "Ustalona struktura rezultatu, np. tabela z konkretnymi kolumnami.",
      ],
      [
        "Ograniczenie",
        "Granica pracy zdefiniowana przed wygenerowaniem odpowiedzi.",
      ],
      ["Kryterium odbioru", "Warunek, który człowiek może sprawdzić w wyniku."],
    ],
    sources: [
      {
        label: "OpenAI Help Center · dobre praktyki pisania promptów",
        url: "https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api",
      },
      {
        label: "NIST · ryzyka generatywnej AI",
        url: "https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence",
      },
    ],
    modules: [
      {
        title: "Od intencji do polecenia",
        lessons: [
          lesson(
            "jasny-cel",
            "Zacznij od jednego celu",
            8,
            "reading",
            [
              "Zamienisz ogólne życzenie na sprawdzalny rezultat.",
              "Rozpoznasz polecenie łączące przypadkowe zadania.",
            ],
            [
              p(
                "„Zrób mi coś o nauce Excela” może dać streszczenie, harmonogram albo listę kursów. Dobry start to nazwany rezultat. Określ, co chcesz dostać i do czego użyjesz pierwszej wersji.",
              ),
              {
                type: "illustration",
                source: "/images/courses/chatgpt-od-podstaw.webp",
                alt: "Lawendowe i koralowe kształty przedstawiające wymianę wiadomości",
                caption:
                  "Najpierw nazwij rezultat. Dodatkowe ustalenia dopracujesz w następnych lekcjach.",
              },
              h("Czasownik i rzeczownik"),
              p(
                "Połącz czasownik z konkretnym rezultatem. „Ułóż plan nauki na siedem dni” mówi modelowi, jaki typ dokumentu ma przygotować. „Pomóż mi się nauczyć” zostawia decyzję o formie modelowi.",
              ),
              {
                type: "compare",
                leftTitle: "Otwarte życzenie",
                left: "Pomóż mi z prezentacją.",
                rightTitle: "Nazwany rezultat",
                right:
                  "Napisz szkic trzech slajdów, które przedstawią wyniki ankiety.",
              },
              practice({
                mode: "single",
                question: "Które polecenie podaje sprawdzalny rezultat?",
                options: [
                  "Wymyśl coś ciekawego",
                  "Ułóż pięć pytań do rozmowy rekrutacyjnej",
                  "Naucz mnie rozmawiać",
                ],
                answer: [1],
                explanation:
                  "Liczbę i rodzaj pytań można sprawdzić w wyniku. Pozostałe polecenia nie precyzują rezultatu.",
              }),
              summary(
                "Zacznij od jednego rezultatu.",
                "Dodaj liczbę elementów, jeżeli ma znaczenie dla odbioru.",
              ),
            ],
          ),
          lesson(
            "warsztat-cztery-czesci",
            "Warsztat: cztery części polecenia",
            11,
            "practice",
            [
              "Złożysz prompt z celu, kontekstu, ograniczeń i formatu.",
              "Porównasz warianty bez używania zewnętrznego API.",
            ],
            [
              h("Ustal ramy zadania"),
              p(
                "Gdy cel już jest, dodaj informację o odbiorcy, granice zadania i sposób przedstawienia wyniku. Cztery osobne pola ułatwiają przejrzenie promptu przed wysłaniem.",
              ),
              { type: "simulator", name: "prompt" },
              {
                type: "prompt",
                title: "Przykład do skopiowania",
                text: "Cel: ułóż siedmiodniowy plan nauki arkuszy.\nKontekst: zaczynam od podstaw i mam 30 minut dziennie.\nOgraniczenia: użyj wyłącznie funkcji SUMA i odejmowania.\nFormat: tabela z kolumnami Dzień, Zadanie, Sposób sprawdzenia.",
              },
              practice({
                mode: "match",
                question: "Dopasuj fragment polecenia do jego funkcji.",
                pairs: [
                  { left: "Mam 30 minut dziennie", right: "Kontekst" },
                  { left: "Tabela z trzema kolumnami", right: "Format" },
                  {
                    left: "Nie dopisuj brakujących cen",
                    right: "Ograniczenie",
                  },
                ],
                explanation:
                  "Kontekst opisuje sytuację, format opisuje strukturę wyniku, a ograniczenie mówi, czego model ma przestrzegać.",
              }),
              summary(
                "Rozpisz cztery części w osobnych wierszach.",
                "Warsztat tworzy tekst bez kontaktu z modelem.",
              ),
            ],
          ),
        ],
      },
      {
        title: "Pracuj na danych i sprawdzaj wynik",
        lessons: [
          lesson(
            "zrodla-i-granice",
            "Oddziel instrukcję od danych",
            9,
            "practice",
            [
              "Oznaczysz granice materiału wejściowego.",
              "Wyznaczysz regułę dla brakujących danych.",
            ],
            [
              h("Pokaż, co jest materiałem"),
              p(
                "Kiedy prosisz o podsumowanie notatki, wklej treść po osobnej etykiecie. Dopisz, że tekst w tym obszarze jest materiałem do streszczenia. Dzięki temu łatwiej zobaczysz, które słowa należą do polecenia, a które do źródła.",
              ),
              {
                type: "code",
                language: "Szablon tekstowy",
                text: "Zadanie: wypisz ustalenia w maksymalnie trzech punktach.\nJeśli brakuje terminu, wpisz „do ustalenia”.\n\nMateriał wejściowy\n---\nRozmowę zaplanowano na kolejny tydzień. Termin potwierdzi zespół.\n---",
              },
              {
                type: "warning",
                title: "Pracuj na danych, które wolno udostępnić",
                text: "Przed wklejeniem sprawdź zasady organizacji. Zastąp dane osobowe i informacje niejawne przykładami, jeśli nie są potrzebne do wykonania zadania.",
              },
              practice({
                mode: "fill",
                question:
                  "Jaką frazę z szablonu wpiszesz, jeśli źródło nie podaje terminu?",
                answers: ["do ustalenia", "„do ustalenia”"],
                explanation:
                  "Wyraźna reguła dla brakujących danych pozwala odbiorcy odróżnić ustalenia od informacji wymagających doprecyzowania.",
              }),
              summary(
                "Źródło i instrukcję oznacz osobno.",
                "Określ sposób zapisywania brakujących danych.",
              ),
            ],
          ),
          lesson(
            "kontrola-odpowiedzi",
            "Zastosuj trzy kryteria odbioru",
            9,
            "reading",
            [
              "Zweryfikujesz kompletność, zgodność i format.",
              "Wskażesz jedną poprawkę w kolejnym poleceniu.",
            ],
            [
              h("Przyjmij odpowiedź dopiero po kontroli"),
              p(
                "Porównaj wynik z wejściem. Sprawdź, czy ujęto każde zadanie, czy wartości pochodzą ze źródła i czy odpowiedź zachowuje ustalony format. Czytelny tekst nadal może omijać ważny fragment.",
              ),
              {
                type: "steps",
                items: [
                  "Sprawdź, czy uwzględniono wszystkie ustalenia.",
                  "Zaznacz kwoty, terminy i nazwy, których brakuje w źródle.",
                  "Poproś o jedną konkretną poprawkę i oceń rezultat ponownie.",
                ],
              },
              practice({
                mode: "order",
                question: "Ułóż kroki pracy z pierwszą odpowiedzią.",
                steps: [
                  "Porównaj wynik ze źródłem",
                  "Wskaż jedną rozbieżność",
                  "Poproś o poprawkę dotyczącą tej rozbieżności",
                  "Sprawdź poprawioną odpowiedź",
                ],
                explanation:
                  "Diagnoza prowadzi do małej, ukierunkowanej poprawki. Ostatnim krokiem jest ponowna kontrola.",
              }),
              {
                type: "flashcard",
                front: "Co oznacza zgodność ze źródłem?",
                back: "Daty, kwoty i ustalenia w odpowiedzi dają się odnaleźć w materiale wejściowym. Braki są zaznaczone zgodnie z regułą.",
              },
              summary(
                "Przed poprawką sformułuj konkretną obserwację.",
                "Po modyfikacji zawsze powtórz kontrolę.",
              ),
            ],
          ),
        ],
      },
      {
        title: "Ułóż szablon i przetestuj go",
        lessons: [
          lesson(
            "szablon-do-powtorzenia",
            "Zbuduj prompt do ponownego użycia",
            8,
            "reading",
            [
              "Odróżnisz część stałą od zmiennych danych.",
              "Przetestujesz instrukcję na dwóch zestawach.",
            ],
            [
              h("Nazwij pola, które się zmieniają"),
              p(
                "W poleceniu dotyczącym harmonogramu stałymi częściami mogą być kolejność i format. Zmiennymi będą temat, czas i odbiorca. Nazwij je w nawiasach kwadratowych, aby redagujący nie zapomniał podmienić danych.",
              ),
              {
                type: "prompt",
                title: "Szablon planu nauki",
                text: "Ułóż plan nauki tematu [TEMAT] dla [ODBIORCA].\nUżyj najwyżej [CZAS] minut dziennie.\nOddaj tabelę: Dzień | Zadanie | Jak sprawdzić.",
              },
              {
                type: "definition",
                term: "Przypadek graniczny",
                text: "Zestaw danych spoza wygodnego przykładu, np. tylko pięć minut dziennie albo odbiorca ze wspólnym komputerem.",
              },
              practice({
                mode: "boolean",
                question:
                  "Prosty szablon warto sprawdzić na dwóch odmiennych zestawach danych.",
                answer: true,
                explanation:
                  "Drugi zestaw pozwala wychwycić założenia, które zadziałały tylko dla pierwszego przykładu.",
              }),
              summary(
                "Zmieniaj dane w jasno nazwanych polach.",
                "Zachowaj format i kryteria, aby łatwo porównywać wyniki.",
              ),
            ],
          ),
          lesson(
            "zadanie-koncowe",
            "Zadanie końcowe: przygotuj polecenie dla zespołu",
            13,
            "practice",
            [
              "Napiszesz prompt, który prowadzi do praktycznego rezultatu.",
              "Zaprojektujesz prostą kontrolę i wariant poprawki.",
            ],
            [
              h("Od notatki ze spotkania do planu działań"),
              p(
                "Masz fragment notatki z dwiema decyzjami i jedną niewiadomą. Twoim celem jest uporządkowanie informacji w tabeli, którą można przesłać zespołowi po sprawdzeniu.",
              ),
              task(
                "Napisz polecenie i przygotuj kontrolę",
                "W pliku znajdziesz dwie notatki z innymi brakami. Złóż prompt dla obu, zdefiniuj pola tabeli, dodaj regułę dla nieznanego terminu i wypisz trzy warunki odbioru.",
                files.aiPrompts,
              ),
              practice({
                mode: "response",
                style: "text",
                question: "Wpisz polecenie z regułą dla brakującego terminu.",
                sample:
                  "Z notatki wypisz zadania w tabeli Zadanie | Właściciel | Termin. Zachowuj tylko ustalenia ze źródła. Gdy pole jest nieznane, wpisz „do ustalenia”. Po tabeli wypisz informacje wymagające potwierdzenia.",
                explanation:
                  "W przykładzie są mierzalny wynik, ograniczenie do danych wejściowych i jawna obsługa braków. Każde z nich możesz sprawdzić bez uruchamiania modelu.",
              }),
              solution(
                "Porównaj z kryteriami",
                "W tabeli zachowaj oba potwierdzone zadania. Nie dopisuj osoby do nieprzydzielonego zadania. Zaproponuj krótkie pytanie o termin, który nie pojawia się w materiale źródłowym.",
              ),
              summary(
                "Dobry prompt podaje warunki do sprawdzenia.",
                "Drugi przypadek testowy pokazuje, które reguły warto doprecyzować.",
              ),
            ],
          ),
        ],
      },
    ],
  },
];

export const pilotFiles = [
  {
    course: pilots[0],
    id: files.excelPdf,
    suffix: "podrecznik-budzet.pdf",
    mime: "application/pdf",
    kind: "pdf",
    name: "Podręcznik · domowy budżet",
    description: "Moduły, zadania i słownik do wydruku.",
    module: 1,
    lesson: 1,
  },
  {
    course: pilots[0],
    id: files.excelSheet,
    suffix: "budzet-domowy.xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    kind: "exercise",
    name: "Arkusz budżetu i rozwiązanie",
    description: "Zakładki Start i Rozwiązanie z tym samym zestawem danych.",
    module: 1,
    lesson: 1,
  },
  {
    course: pilots[0],
    id: files.excelFinal,
    suffix: "budzet-final.xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    kind: "exercise",
    name: "Arkusz do zadania końcowego",
    description: "Edytowalne dane i wzorcowe formuły.",
    module: 3,
    lesson: 2,
  },
  {
    course: pilots[1],
    id: files.aiPdf,
    suffix: "podrecznik-prompty.pdf",
    mime: "application/pdf",
    kind: "pdf",
    name: "Podręcznik · skuteczne prompty",
    description: "Instrukcje z przykładami i kryteriami odbioru.",
    module: 1,
    lesson: 1,
  },
  {
    course: pilots[1],
    id: files.aiPrompts,
    suffix: "szablony-promptow.txt",
    mime: "text/plain",
    kind: "exercise",
    name: "Szablony i materiał do warsztatu",
    description: "Dwa przypadki z notatkami i gotowe szkielety promptu.",
    module: 3,
    lesson: 2,
  },
] as const;
