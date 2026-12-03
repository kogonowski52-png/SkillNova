import {
  bankImport,
  type AuthoredQuestion,
  type QuestionContext,
} from "../../src/domain/assessment";

type Choice = [
  prompt: string,
  correct: string,
  distractors: [string, string],
  explanation: string,
  context?: QuestionContext,
];
const plain = { kind: "plain" } as const;
const groups: {
  course: string;
  title: string;
  modules: {
    title: string;
    objective: string;
    questions: Choice[];
    quiz: Choice[];
  }[];
}[] = [
  {
    course: "SN-901",
    title: "Domowy budżet w Excelu",
    modules: [
      {
        title: "Tabela i zakres",
        objective:
          "Zbudujesz tabelę budżetu i policzysz kwoty we właściwej kolumnie.",
        questions: [
          [
            "Która formuła sumuje cztery wydatki z kolumny C?",
            "=SUMA(C2:C5)",
            ["=SUMA(B2:B5)", "=SUMA(C2:C4)"],
            "C2:C5 obejmuje wiersze od 2 do 5 w kolumnie wydatków.",
            { kind: "formula", text: "C2:C5" },
          ],
          [
            "Gdzie zapiszesz 810 zł zapłacone za jedzenie?",
            "Wydano",
            ["Plan", "Kategoria"],
            "Płatność jest wykonaniem, czyli faktyczną kwotą w kolumnie Wydano.",
          ],
          [
            "Który adres oznacza komórkę Transport w kolumnie planu?",
            "B3",
            ["C3", "B2"],
            "B to kolumna planu, a Transport jest zapisany w trzecim wierszu.",
            {
              kind: "table",
              caption: "Fragment arkusza",
              columns: ["Wiersz", "A · Kategoria", "B · Plan", "C · Wydano"],
              rows: [
                ["2", "Jedzenie", "730", "810"],
                ["3", "Transport", "240", "195"],
              ],
            },
          ],
          [
            "Co ustawisz, aby wyświetlić złote i nadal sumować wartości?",
            "Format walutowy dla liczby",
            [
              "Dopisek zł wpisany w każdej komórce",
              "Scalenie wszystkich komórek kwot",
            ],
            "Format walutowy zmienia wyświetlanie, zachowując wartość liczbową.",
          ],
          [
            "Ile wierszy danych zawiera zakres od C2 do C5?",
            "4",
            ["3", "5"],
            "Granice zakresu są wliczane. To wiersze 2, 3, 4 i 5.",
          ],
          [
            "Co się stanie po pominięciu C5 w sumie wydatków?",
            "Wynik będzie niższy o kwotę z C5",
            ["Zniknie cała kolumna C", "Suma automatycznie doda wiersz C5"],
            "Zakres C2:C4 kończy się przed C5 i dlatego pomija ostatnią kategorię.",
          ],
          [
            "Jak ułożyć dane dla czterech kategorii przed obliczeniami?",
            "Jedna kategoria w jednym wierszu",
            [
              "Wszystkie kategorie w jednej komórce",
              "Osobna tabela dla każdej kwoty",
            ],
            "Stały układ wierszy zachowuje powiązanie kategorii z planem i wydatkiem.",
          ],
          [
            "Co może się stać po objęciu komórki C6 zakresem sumy wpisanej do C6?",
            "Powstanie odwołanie cykliczne",
            [
              "Excel odczyta kategorię z wiersza 1",
              "Wynik zmieni się w nazwę waluty",
            ],
            "C6 nie może być jednocześnie wynikiem sumy i składnikiem tej samej sumy.",
          ],
          [
            "Jaki przedział zsumuje tylko transport i zakupy domowe z kolumny C?",
            "C3:C4",
            ["C2:C3", "B3:B4"],
            "Transport i zakupy zajmują wiersze 3–4, a wydatki są w C.",
          ],
          [
            "Jak sprawdzić, czy licznik i zakres obejmują ten sam okres?",
            "Zweryfikować graniczne wiersze tabeli",
            [
              "Dopisać znak waluty do zapisanych wartości",
              "Zmienić kolor nagłówków",
            ],
            "Porównanie granic ujawnia brakujący albo dodatkowy wiersz.",
          ],
        ],
        quiz: [
          [
            "Jak rozdzielisz założone 200 zł i zapłacone 190 zł?",
            "200 do planu, 190 do wydatków",
            ["190 do planu, 200 do wydatków", "390 do wydatków"],
            "Założenie trafia do planu, a zapłacona kwota do wykonania.",
          ],
          [
            "Które dane budżetu warto porównywać w osobnych kolumnach?",
            "Plan i rzeczywisty wydatek",
            ["Kategoria i dowolny kolor", "Dwie kopie wydatku"],
            "Oddzielne kwoty umożliwiają późniejsze obliczenie różnicy.",
          ],
          [
            "Która granica zakresu obejmuje trzecią i czwartą komórkę wydatków, jeśli pierwsza jest w C2?",
            "C4:C5",
            ["C3:C4", "C5:C6"],
            "Licząc od C2, trzeci element jest w C4, a czwarty w C5.",
          ],
        ],
      },
      {
        title: "Odchylenia i kontrola",
        objective: "Obliczysz odchylenia i zweryfikujesz je niezależną sumą.",
        questions: [
          [
            "Co oznacza dodatnie odchylenie w konwencji wydano minus plan?",
            "Wydano więcej, niż zaplanowano",
            [
              "Wydano mniej, niż zaplanowano",
              "Kwota planu nie została zapisana",
            ],
            "Wydano minus plan jest dodatnie wyłącznie powyżej planowanej kwoty.",
          ],
          [
            "Przy planie 240 zł i wydatku 195 zł jakie jest odchylenie?",
            "−45 zł",
            ["45 zł", "435 zł"],
            "195 − 240 daje −45 zł, czyli wydano mniej.",
          ],
          [
            "Jak obliczysz odchylenie dla danych z drugiego wiersza?",
            "=C2-B2",
            ["=B2-C2", "=B2+C2"],
            "Dla konwencji lekcji najpierw podaj wydatek C2, następnie odejmij plan B2.",
            { kind: "formula", text: "D2 = wydatek − plan" },
          ],
          [
            "Która praktyka pomoże uniknąć pomyłki znaku przy czytaniu tabeli?",
            "Podpis „Wydano − plan”",
            ["Podpis „Wynik” bez opisu", "Tylko zielone tło kolumny"],
            "Opis działania jest czytelny także bez użycia koloru.",
          ],
          [
            "Jaki jest wynik kontroli, jeśli suma odchyleń i różnica sum są równe?",
            "Obie metody wskazują tę samą różnicę",
            [
              "Każda pozycja jest na pewno poprawnie zaklasyfikowana",
              "Należy wyzerować odchylenia wierszy",
            ],
            "To kontrola arytmetyczna zakresów i wyników, nie dowód poprawności kategorii.",
          ],
          [
            "Którą komórkę odejmiesz od C6, gdy B6 zawiera sumę planów?",
            "B6",
            ["D6", "B5"],
            "W odejmowaniu porównaj sumę wydatków z sumą planów.",
          ],
          [
            "Co należy sprawdzić w pierwszej kolejności, gdy wiersze i różnica sum dają różne wyniki?",
            "Zakresy wszystkich formuł",
            ["Styl nagłówka", "Grubość linii tabeli"],
            "Brakujący wiersz w jednej formule często powoduje rozbieżność.",
          ],
          [
            "Jak zinterpretować odchylenie równe zero dla niepustej kategorii?",
            "Plan i faktyczne wydatki były równe",
            ["Nie ma żadnych wydatków", "Suma całego arkusza wynosi zero"],
            "Różnica zero mówi o równości dwóch wartości w danym wierszu.",
          ],
          [
            "Po skopiowaniu formuły z D2 do D3 którą parę adresów chcesz porównać?",
            "C3 i B3",
            ["C2 i B3", "C3 i B2"],
            "Oba adresy powinny odnosić się do tej samej kategorii na trzecim wierszu.",
          ],
          [
            "Jaki znak ma odchylenie, gdy limit na kulturę wynosi 180 zł, a wydano 155 zł?",
            "Ujemny",
            ["Dodatni", "Taki sam jak suma całego budżetu"],
            "Wydatek jest mniejszy od planu, więc odejmowanie daje liczbę ujemną.",
          ],
        ],
        quiz: [
          [
            "O ile przekroczono plan 330 zł, jeśli wydatek wyniósł 350 zł?",
            "O 20 zł",
            ["O 680 zł", "Nie przekroczono"],
            "350 − 330 = +20 zł.",
          ],
          [
            "Który wniosek wynika z odchylenia −10 zł?",
            "Wydano 10 zł poniżej planu",
            ["Wydano 10 zł ponad plan", "Wydano dokładnie 10 zł"],
            "Wielkość różnicy to 10 zł. Znak ujemny wskazuje wydatki poniżej planu.",
          ],
          [
            "Która kontrola odpowiada niezależnej sumie wierszowych odchyleń?",
            "Suma wydatków minus suma planów",
            [
              "Suma planów plus suma wydatków",
              "Odejmowanie dwóch największych wydatków",
            ],
            "Takie odejmowanie obejmuje te same kategorie, jeśli zakresy są zgodne.",
          ],
        ],
      },
      {
        title: "Raport i decyzja",
        objective: "Wybierzesz wykres i zaproponujesz korektę popartą danymi.",
        questions: [
          [
            "Jaki tytuł najczytelniej opisuje wykres kwot rzeczywiście wydanych?",
            "Rzeczywiste wydatki według kategorii",
            ["Nasze rekordy", "Odchylenia względem planu"],
            "Tytuł wskazuje miarę i sposób podziału danych.",
          ],
          [
            "Które dane najlepiej odpowiadają na pytanie o przekroczenia planu?",
            "Odchylenia według kategorii",
            [
              "Wszystkie plany uporządkowane alfabetycznie",
              "Wyłącznie łączny wydatek",
            ],
            "Odchylenia pokazują różnicę między wykonaniem a planem dla każdego wiersza.",
          ],
          [
            "Jaka jest łączna różnica przy planie 1480 zł i wydatkach 1440 zł?",
            "−40 zł",
            ["40 zł", "2920 zł"],
            "1440 − 1480 daje odchylenie −40 zł.",
          ],
          [
            "Który element zwiększa czytelność wykresu kwot?",
            "Wskazanie waluty przy skali",
            ["Perspektywa 3D", "Celowe ucięcie etykiet kategorii"],
            "Jednostka umożliwia poprawną interpretację wartości.",
          ],
          [
            "Który wniosek jest uzasadniony, gdy ogółem wydano mniej, ale jedzenie przekroczyło plan?",
            "Warto osobno przejrzeć limit jedzenia",
            [
              "Wszystkie kategorie mieszczą się w planie",
              "Nie ma sensu sprawdzać kategorii",
            ],
            "Wynik łączny może ukrywać przekroczenia w części budżetu.",
            {
              kind: "scenario",
              title: "Koniec miesiąca",
              text: "Całość budżetu jest o 40 zł poniżej planu, a jedzenie o 80 zł powyżej.",
            },
          ],
          [
            "Która rekomendacja pozwala sprawdzić decyzję w następnym miesiącu?",
            "Zmniejszyć wydatki na jedzenie o 80 zł",
            ["Wydawać trochę inaczej", "Zmienić wygląd tabeli"],
            "Zadanie, kategoria i kwota pozwalają ocenić wykonanie.",
          ],
          [
            "Jak uczciwie porównać wydatki dwóch miesięcy?",
            "Użyć tych samych kategorii, waluty i skali",
            [
              "Zastosować inną skalę bez opisu",
              "Zachować wyłącznie rekordy jednego miesiąca",
            ],
            "Spójne kategorie i skala umożliwiają porównanie.",
          ],
          [
            "Co w raporcie pozwoli odróżnić niską kwotę od braku liczby?",
            "Widoczna wartość zero lub jawnie oznaczony brak",
            ["Ten sam pusty prostokąt dla obu", "Wyłącznie kolor czcionki"],
            "Zero jest wartością. Brak danych wymaga osobnego oznaczenia.",
          ],
          [
            "Który wykres pomoże szybko porównać kilka kategorii wydatków?",
            "Prosty wykres słupkowy",
            ["Nieskalowana ilustracja notatnika", "Ozdobny napis z sumą"],
            "Wysokość słupków daje czytelne i porównywalne informacje.",
            {
              kind: "image",
              source: "/images/courses/excel-od-podstaw.webp",
              alt: "Ilustracja arkusza domowego budżetu",
              caption: "Arkusz zawiera osobną wartość dla każdej kategorii.",
            },
          ],
          [
            "Co zrobić bezpośrednio przed opisaniem decyzji budżetowej?",
            "Sprawdzić sumę kontrolną i źródłowe wiersze",
            ["Ukryć nietypowe wyniki", "Usunąć jednostkę waluty"],
            "Sprawdź dane, zanim sformułujesz wniosek oparty na ich różnicach.",
          ],
        ],
        quiz: [
          [
            "Które pole w opisie wykresu pomaga rozpoznać okres?",
            "Miesiąc analizowanych wydatków",
            ["Liczba użytych kolorów", "Nazwa pliku z ikoną"],
            "Miesiąc uzupełnia kontekst danych widocznych na wykresie.",
          ],
          [
            "Jaki krok uzupełnia rekomendację „zmienić plan”?",
            "Wskazać kategorię i proponowaną kwotę",
            ["Wyłączyć formatowanie liczb", "Dodać kolejną pustą kolumnę"],
            "Konkretna kwota i kategoria pozwalają później rozliczyć decyzję.",
          ],
          [
            "Czy największa kwota wydatku zawsze oznacza największe odchylenie?",
            "Nie, odchylenie zależy także od planu",
            [
              "Tak, obie miary są zawsze równe",
              "Tak, o ile kwoty zapisano z jednostką",
            ],
            "Wysoki wydatek może dokładnie odpowiadać wysokiemu planowi.",
          ],
        ],
      },
    ],
  },
  {
    course: "SN-902",
    title: "Skuteczne prompty AI",
    modules: [
      {
        title: "Cel i konstrukcja",
        objective: "Zbudujesz sprawdzalne polecenie z czterech części.",
        questions: [
          [
            "Które polecenie jasno definiuje rezultat?",
            "Wypisz pięć pytań do rozmowy",
            ["Pomóż mi z rozmową", "Napisz coś wartościowego"],
            "Liczbę i rodzaj odpowiedzi można porównać z żądaniem.",
          ],
          [
            "Czym jest zdanie „Odbiorca ma 30 minut dziennie”?",
            "Kontekstem",
            ["Formatem", "Końcową oceną odpowiedzi"],
            "Czas opisuje sytuację odbiorcy.",
          ],
          [
            "Który zapis podaje regułę, której model ma przestrzegać?",
            "Korzystaj wyłącznie z podanych danych",
            ["Jestem nowym uczestnikiem", "Oddaj listę punktów"],
            "Reguła ogranicza informacje, z których można korzystać.",
          ],
          [
            "Co opisuje zapis „Tabela z kolumnami Dzień, Zadanie, Kontrola”?",
            "Format odpowiedzi",
            ["Dane wejściowe", "Wyłącznie odbiorcę"],
            "To oczekiwana struktura wyniku.",
          ],
          [
            "Jak rozdzielić prośbę o plan i prezentację, gdy potrzebujesz tylko planu?",
            "Wybrać jeden wynik i nazwać plan",
            [
              "Dodać jeszcze notatkę",
              "Pozostawić polecenie całkowicie otwarte",
            ],
            "Jeden jasno określony wynik ogranicza liczbę niepotrzebnych decyzji.",
          ],
          [
            "Która informacja doprecyzuje poziom trudności kursu w odpowiedzi?",
            "Odbiorca zaczyna od podstaw",
            ["Pokaż dokument w tabeli", "Wymień dokładnie trzy tematy"],
            "Opis punktu wyjścia odbiorcy to istotna część kontekstu.",
          ],
          [
            "Co jest wynikiem ćwiczenia w warsztacie kursu?",
            "Złożony tekst polecenia",
            [
              "Porada wygenerowana przez zewnętrzny model",
              "Sprawdzony wynik egzaminu",
            ],
            "Warsztat składa wybrane części w lokalny tekst.",
          ],
          [
            "Gdzie sprawdzić, czy w poleceniu podano oczekiwany wygląd wyniku?",
            "W części Format",
            ["W samym tytule lekcji", "W części Kontekst"],
            "Format opisuje sposób przedstawienia wyniku.",
          ],
          [
            "Co warto usunąć, gdy polecenie łączy niezależne cele?",
            "Polecenia zbędne dla głównego rezultatu",
            ["Informację o odbiorcy", "Kryterium odbioru"],
            "Eliminacja zbędnych zadań upraszcza kontrolę wyniku.",
          ],
          [
            "Jak poprawić polecenie „Przygotuj coś do prezentacji”?",
            "Poproś o szkic trzech slajdów o wynikach ankiety",
            ["Dodaj wykrzyknik na końcu", "Usuń wzmiankę o prezentacji"],
            "Zmienione polecenie określa typ, liczbę i temat elementów.",
          ],
        ],
        quiz: [
          [
            "Która informacja określa, komu ma służyć plan nauki?",
            "Opis odbiorcy i jego doświadczenia",
            ["Nazwa pliku z wynikiem", "Liczba kolumn tabeli"],
            "Konkretny odbiorca pomaga dobrać język i trudność.",
          ],
          [
            "Jak określisz oczekiwany układ checklisty?",
            "Podaj liczbę pozycji i że mają służyć do odhaczenia",
            [
              "Użyj określenia „atrakcyjnie”",
              "Dodaj więcej kontekstu bez struktury",
            ],
            "Liczba i forma pozycji określają rezultat do sprawdzenia.",
          ],
          [
            "Który fragment jest celem?",
            "Uporządkuj pomysły do prezentacji",
            ["Odbiorca pracuje samodzielnie", "Stosuj prosty język"],
            "Cel mówi, jakie zadanie ma wykonać model.",
          ],
        ],
      },
      {
        title: "Źródła i kontrola wyniku",
        objective:
          "Oddzielisz źródło od instrukcji i sprawdzisz wynik na danych.",
        questions: [
          [
            "Co zrobić z terminem niepodanym w notatce?",
            "Oznaczyć brak jako do ustalenia",
            ["Dopisać najbliższą datę", "Przyjąć popularny termin"],
            "Jawny brak unika przypisania terminu bez źródła.",
          ],
          [
            "Po co oznaczyć osobno obszar z notatką?",
            "Aby odróżnić materiał od polecenia",
            [
              "Aby zmienić format automatycznie",
              "Aby źródło stało się regułą odpowiedzi",
            ],
            "Oznaczenie pokazuje, które fragmenty mają być analizowanymi danymi.",
          ],
          [
            "Który fragment powinien być danymi wejściowymi?",
            "Treść rzeczywistej notatki do streszczenia",
            [
              "Opis wymaganych kolumn",
              "Instrukcja dotycząca brakujących danych",
            ],
            "Notatka stanowi materiał, a dwa pozostałe fragmenty sterują zadaniem.",
          ],
          [
            "Co sprawdzasz przy kontroli zgodności?",
            "Czy terminy, liczby i nazwy wynikają z notatki",
            [
              "Czy wynik jest dłuższy od notatki",
              "Czy język jest wystarczająco ozdobny",
            ],
            "Zgodność polega na możliwości odnalezienia informacji w źródle.",
          ],
          [
            "Która poprawka jest najbardziej ukierunkowana?",
            "Oznacz brak terminu w drugim wierszu",
            ["Zrób całość od nowa i inaczej", "Dodaj więcej kreatywności"],
            "Wskazuje konkretny problem i przewidywalną zmianę.",
          ],
          [
            "Co sprawdzić po pierwszej poprawce odpowiedzi?",
            "Ponownie porównać wynik ze źródłem",
            [
              "Od razu przekazać odpowiedź zespołowi",
              "Zmienić format polecenia bez powodu",
            ],
            "Poprawiony tekst może zawierać nowe pomyłki lub pominięcia.",
          ],
          [
            "Czego dotyczy kontrola kompletności?",
            "Czy wynik uwzględnia wszystkie wymagane ustalenia",
            [
              "Czy wynik kolorystycznie pasuje do notatki",
              "Czy każde zdanie ma tyle samo słów",
            ],
            "Kompletność obejmuje wszystkie elementy wymagane przez zadanie.",
          ],
          [
            "Co powinno poprzedzić wklejenie danych z pracy?",
            "Sprawdzenie zasad udostępniania i usunięcie zbędnych danych osobowych",
            [
              "Udostępnienie dodatkowych prywatnych danych",
              "Wprowadzenie sztucznego terminu",
            ],
            "Potrzebne jest ustalenie, czy i jakie dane wolno przekazać.",
          ],
          [
            "Które dane wymagają doprecyzowania w pokazanej notatce?",
            "Dokładna data spotkania",
            ["Istnienie planu spotkania", "Potrzeba zapisania ustaleń"],
            "Informacja o tygodniu nie określa dokładnego dnia.",
            {
              kind: "code",
              language: "Notatka",
              text: "Rozmowę zaplanowano na kolejny tydzień. Termin potwierdzi zespół.",
            },
          ],
          [
            "Kiedy warto poprosić o konkretną poprawkę?",
            "Po wskazaniu rozbieżności względem źródła",
            [
              "Zanim zobaczysz odpowiedź",
              "Zawsze zamiast porównania z notatką",
            ],
            "Najpierw zidentyfikuj rozbieżność, aby następna prośba była mierzalna.",
          ],
        ],
        quiz: [
          [
            "Jak zachować nieznanego właściciela zadania w raporcie?",
            "Jednoznacznie oznaczyć pole jako do ustalenia",
            ["Usunąć całe zadanie", "Dopisać nadawcę notatki"],
            "Sam brak właściciela nie przekreśla potwierdzonego ustalenia.",
          ],
          [
            "Co mówi o wyniku poprawny format przy błędnej dacie?",
            "Spełnia jeden warunek, a zgodność wciąż wymaga poprawy",
            [
              "Wynik można przyjąć w całości",
              "Data jest poprawna, bo wpisano ją w tabeli",
            ],
            "Format i zgodność ze źródłem to niezależne kryteria.",
          ],
          [
            "Co usuniesz przed treningowym streszczeniem spotkania?",
            "Zbędne dane osobowe",
            ["Wszystkie etykiety źródła", "Regułę dla braków"],
            "Minimalizuj zbędne dane, zachowując informacje konieczne do ćwiczenia.",
          ],
        ],
      },
      {
        title: "Szablon i odbiór",
        objective:
          "Zaprojektujesz szablon i sprawdzisz go na różnych przypadkach.",
        questions: [
          [
            "Który element warto zapisać jako zmienne pole?",
            "[TEMAT] planu nauki",
            [
              "Polecenie oddania wyniku w tabeli",
              "Stała reguła oznaczania braków",
            ],
            "Temat zmienia się między użyciami szablonu.",
          ],
          [
            "Co pozwala porównać wyniki różnych przypadków?",
            "Ten sam format i stałe kryteria odbioru",
            [
              "Zmiana wszystkich reguł przy każdym przypadku",
              "Wybór tylko najłatwiejszej notatki",
            ],
            "Spójne kryteria pozwalają ustalić, czy różne dane zostały poprawnie obsłużone.",
          ],
          [
            "Który przykład sprawdza przypadek graniczny planu nauki?",
            "Uczestnik ma pięć minut dziennie",
            [
              "Ponowne użycie wygodnego przykładu bez zmian",
              "Dodanie ozdobnego tytułu",
            ],
            "Bardzo krótki czas podważa typowe założenie o długości nauki.",
          ],
          [
            "Która para testów najlepiej ujawni brak reguły dotyczącej terminów?",
            "Notatka z terminem i notatka bez terminu",
            [
              "Dwie kopie tego samego tekstu",
              "Dwie notatki z kompletem identycznych danych",
            ],
            "Odmienne przypadki sprawdzają obsługę wartości oraz braku.",
          ],
          [
            "Co po wypełnieniu szablonu należy potwierdzić przed wysłaniem?",
            "Czy wszystkie oznaczenia zmiennych zastąpiono danymi",
            [
              "Czy źródło zawiera więcej kolumn niż wynik",
              "Czy kolumny mają ozdobne nazwy",
            ],
            "Pozostawione placeholdery utrudniają poprawną interpretację polecenia.",
          ],
          [
            "W której kolumnie zapiszesz osobę odpowiadającą za zadanie?",
            "Właściciel",
            ["Termin", "Zadanie"],
            "Pole właściciela wskazuje odpowiedzialną osobę, jeśli podano ją w źródle.",
            {
              kind: "table",
              caption: "Układ raportu działań",
              columns: ["Zadanie", "Właściciel", "Termin"],
              rows: [["Rezerwacja sali", "Tomek", "wtorek"]],
            },
          ],
          [
            "Które kryterium odbioru można sprawdzić bez uruchamiania modelu?",
            "Każdy podany termin występuje w notatce",
            ["Model jest kreatywny", "Polecenie jest modne"],
            "Możesz porównać zapisane daty ze źródłem ręcznie.",
          ],
          [
            "Co zachowasz jako stały element promptu zespołowego?",
            "Podział na Zadanie, Właściciela i Termin",
            [
              "Imię prowadzącego tylko jedno spotkanie",
              "Datę jednego konkretnego spotkania",
            ],
            "Struktura wyniku powinna być wspólna dla danych z kolejnych spotkań.",
          ],
          [
            "Jakie pytanie zadasz o zadanie, którego termin nie występuje w źródle?",
            "Kiedy to zadanie ma zostać wykonane?",
            [
              "Czy wpisać termin wylosowany?",
              "Czy usunąć wszystkie pozostałe daty?",
            ],
            "Pytanie umożliwia potwierdzenie brakującej informacji.",
          ],
          [
            "Jak ocenić, czy szablon nadaje się do dalszej pracy?",
            "Zastosować go do odmiennych danych i porównać wyniki z kryteriami",
            [
              "Policzyć liczbę znaków bez sprawdzania wyniku",
              "Zaakceptować po samej zmianie układu",
            ],
            "Powtarzalna kontrola na różnych danych wskazuje, które reguły działają.",
          ],
        ],
        quiz: [
          [
            "Czym zastąpić [ODBIORCA] w szablonie?",
            "Opisem osoby korzystającej z wyniku",
            ["Datą stworzenia pliku", "Słowem „format”"],
            "Zmienna odbiorcy to opis osoby lub grupy.",
          ],
          [
            "Co pomoże ocenić podobne wyniki szablonu z dwóch tygodni?",
            "Zachowanie tych samych kryteriów kontroli",
            [
              "Nadanie różnych znaczeń tym samym kolumnom",
              "Usunięcie źródeł z obu przypadków",
            ],
            "Kryteria pozwalają oceniać wyniki według wspólnej miary.",
          ],
          [
            "Który sygnał uzasadnia poprawę szablonu?",
            "Polecenie dopisuje brakujący termin w drugim przypadku",
            [
              "Nazwa pliku ma znaki diakrytyczne",
              "Obie odpowiedzi używają tej samej kolejności kolumn",
            ],
            "Dopisywanie informacji znikąd wymaga jawnej reguły obsługi braków.",
          ],
        ],
      },
    ],
  },
];

const specials: Record<string, Partial<AuthoredQuestion>> = {
  "901-1-02": {
    kind: "multiple",
    prompt: "Które dwie kolumny zawierają kwoty budżetu?",
    choices: [
      { id: "plan", text: "Plan" },
      { id: "expense", text: "Wydano" },
      { id: "label", text: "Kategoria" },
    ],
    correct: ["plan", "expense"],
    explanation:
      "Plan zawiera założenie, a Wydano zawiera rzeczywistą kwotę. Kategoria jest etykietą.",
  },
  "901-1-05": {
    kind: "fill",
    prompt: "Wpisz liczbę wierszy w zakresie C2:C5.",
    choices: [],
    correct: ["4", "cztery"],
  },
  "901-2-02": {
    kind: "match",
    prompt: "Dopasuj znak odchylenia do jego znaczenia.",
    data: {
      context: plain,
      left: ["Wydano więcej", "Wydano mniej", "Plan zgodny z wydatkiem"],
    },
    choices: [
      { id: "plus", text: "Dodatni" },
      { id: "minus", text: "Ujemny" },
      { id: "zero", text: "Zero" },
    ],
    correct: ["plus", "minus", "zero"],
    explanation:
      "Od wydatku odejmujemy plan. Wydatek większy od planu przynosi wynik dodatni.",
  },
  "901-2-06": {
    kind: "boolean",
    prompt:
      "Jeżeli C6 jest sumą wydatków, a B6 sumą planu, formuła =C6-B6 pokazuje łączne odchylenie.",
    choices: [
      { id: "true", text: "Prawda" },
      { id: "false", text: "Fałsz" },
    ],
    correct: "true",
  },
  "901-3-10": {
    kind: "order",
    prompt: "Ułóż etapy przygotowania rekomendacji budżetowej.",
    choices: [
      { id: "input", text: "Zapisz plan i wykonanie" },
      { id: "control", text: "Sprawdź odchylenia sumą kontrolną" },
      { id: "decision", text: "Zapisz decyzję z kategorią i kwotą" },
    ],
    correct: ["input", "control", "decision"],
    explanation:
      "Najpierw przygotuj dane, potem sprawdź obliczenia, aby decyzja opierała się na prawidłowych wartościach.",
  },
  "902-1-04": {
    kind: "multiple",
    prompt: "Które fragmenty opisują format odpowiedzi?",
    choices: [
      { id: "table", text: "Tabela Dzień | Zadanie | Kontrola" },
      { id: "list", text: "Lista pięciu kroków" },
      { id: "context", text: "Odbiorca zaczyna od podstaw" },
    ],
    correct: ["table", "list"],
    explanation:
      "Tabela i lista opisują strukturę. Informacja o odbiorcy jest kontekstem.",
  },
  "902-2-01": {
    kind: "fill",
    prompt:
      "Wpisz frazę „do ustalenia”, która w szablonie zastępuje nieznany termin.",
    choices: [],
    correct: ["do ustalenia"],
  },
  "902-2-06": {
    kind: "boolean",
    prompt: "Po poprawce nadal trzeba sprawdzić wynik względem źródła.",
    choices: [
      { id: "true", text: "Prawda" },
      { id: "false", text: "Fałsz" },
    ],
    correct: "true",
  },
  "902-3-03": {
    kind: "match",
    prompt: "Dopasuj część polecenia do jej roli.",
    data: {
      context: plain,
      left: [
        "Ułóż plan nauki",
        "Zaczynam od podstaw",
        "Tabela z trzema kolumnami",
      ],
    },
    choices: [
      { id: "goal", text: "Cel" },
      { id: "context", text: "Kontekst" },
      { id: "format", text: "Format" },
    ],
    correct: ["goal", "context", "format"],
    explanation:
      "Cel podaje zadanie, kontekst wyjaśnia sytuację, a format określa strukturę.",
  },
  "902-3-10": {
    kind: "order",
    prompt: "Ułóż kroki sprawdzania poprawki.",
    choices: [
      { id: "review", text: "Porównaj wynik ze źródłem" },
      { id: "fix", text: "Nazwij rozbieżność i poproś o poprawę" },
      { id: "verify", text: "Powtórz kontrolę poprawionej odpowiedzi" },
    ],
    correct: ["review", "fix", "verify"],
    explanation:
      "Najpierw diagnozujesz problem, następnie prosisz o poprawę, a na końcu ponownie sprawdzasz wynik.",
  },
};

function item(
  row: Choice,
  code: string,
  index: number,
  module: number,
  title: string,
  objective: string,
): AuthoredQuestion {
  return {
    code,
    edition: 1,
    module,
    topic: title,
    objective,
    difficulty: (index % 3) + 1,
    points: 1,
    kind: "single",
    prompt: row[0],
    data: { context: row[4] ?? plain },
    choices: [row[1], ...row[2]].map((text, i) => ({
      id: `odp-${i + 1}`,
      text,
    })),
    correct: "odp-1",
    explanation: row[3],
    quality: "reviewed",
    published: true,
    ...specials[code],
  };
}
export const assessmentPilots = groups.map(({ course, title, modules }) => {
  const prefix = course.slice(3);
  const scope = { course, version: "1.0.0" };
  const exam = bankImport.parse({
    ...scope,
    title: `Bank egzaminu · ${title}`,
    questions: modules.flatMap((m, mi) =>
      m.questions.map((r, i) =>
        item(
          r,
          `${prefix}-${mi + 1}-${String(i + 1).padStart(2, "0")}`,
          i,
          mi + 1,
          m.title,
          m.objective,
        ),
      ),
    ),
  });
  const quizzes = modules.map((m, mi) =>
    bankImport.parse({
      ...scope,
      title: `Quiz · ${m.title}`,
      questions: m.quiz.map((r, i) => {
        const q = item(
          r,
          `${prefix}-quiz-${mi + 1}-${i + 1}`,
          i,
          mi + 1,
          m.title,
          m.objective,
        );
        if (i === 1 && mi === 0)
          return {
            ...q,
            kind: "multiple",
            prompt:
              course === "SN-901"
                ? "Co poprawia strukturę tabeli budżetowej?"
                : "Co pomaga przygotować przejrzyste polecenie?",
            choices:
              course === "SN-901"
                ? [
                    { id: "a", text: "Oddzielenie planu od wydatków" },
                    { id: "b", text: "Jedna kategoria na wiersz" },
                    { id: "c", text: "Kwoty jako tekst z dopiskiem zł" },
                  ]
                : [
                    { id: "a", text: "Określenie wyniku" },
                    { id: "b", text: "Zapis formatu odpowiedzi" },
                    { id: "c", text: "Usunięcie kontekstu odbiorcy" },
                  ],
            correct: ["a", "b"],
            explanation:
              "Obie wskazane zasady sprawiają, że rezultat można łatwo odczytać i sprawdzić.",
          };
        return q;
      }),
    }),
  );
  return {
    course,
    title,
    version: scope.version,
    exam,
    quizzes,
    competencies: modules.map((module) => module.objective),
  };
});
