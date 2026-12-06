-- Edition 1 has no effective_at. Existing slugs and histories take precedence.
with drafts as (
  select article->>'slug' as slug,article-'slug' as content
  from jsonb_array_elements($articles$
[
  {
    "slug": "excel-start",
    "title": "Jak zacząć naukę Excela od podstaw?",
    "description": "Zbuduj pierwszy arkusz z wydatkami i naucz się sprawdzać wynik po dodaniu wiersza.",
    "category": "Excel i Microsoft Office",
    "minutes": 4,
    "art": 15,
    "sections": [
      [
        "Przygotuj dziennik pięciu transakcji",
        "Zapisz datę, nazwę, kategorię i kwotę każdej transakcji w osobnym wierszu. Wpisz kwoty jako liczby i dopiero potem zastosuj format walutowy. Daty z tego samego miesiąca wpisz w jednym formacie. Sprawdź sortowanie od najwcześniejszej daty."
      ],
      [
        "Oblicz sumę na małym zbiorze",
        "Użyj =SUMA(D2:D6). Wpisz po kolei kwoty 12, 8, 30, 15 i 5 zł. Wynik powinien wynieść 70 zł. Zamień dane w tabelę i dodaj szósty wiersz za 10 zł. Porównaj zmianę sumy z ręcznym wynikiem 80 zł."
      ],
      [
        "Wynik do powtórzenia",
        "Zbuduj kopię dla innego tygodnia, używając pustego arkusza. Zastosuj filtr według kategorii i zdecyduj, czy chcesz pokazać sumę wszystkich kwot, czy tylko widocznych. Wyraźnie podpisz wybraną sumę."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Pomoc i szkolenia Microsoft 365",
        "https://support.microsoft.com/pl-pl/microsoft-365"
      ]
    ],
    "related_courses": [
      "excel-od-podstaw"
    ]
  },
  {
    "slug": "excel-funkcje-podstawy",
    "title": "Najważniejsze funkcje Excela dla początkujących",
    "description": "Dobierz SUMĘ, ŚREDNIĄ, LICZ.JEŻELI i JEŻELI do prostego raportu zgłoszeń.",
    "category": "Excel i Microsoft Office",
    "minutes": 4,
    "art": 15,
    "sections": [
      [
        "Jedna tabela do ćwiczeń",
        "Utwórz trzy zgłoszenia z czasami 12, 18 i 30 minut oraz stanami Otwarte, Zamknięte, Zamknięte. SUMA powinna zwrócić 60, a ŚREDNIA 20. Zapisz jednostkę w nagłówku zamiast dopisywać ją do każdej liczby."
      ],
      [
        "Sprawdź warunek tekstowy",
        "Dla stanów w C2:C4 formuła =LICZ.JEŻELI(C2:C4;\"Zamknięte\") powinna zwrócić 2. Zmień stan jednego zamkniętego zgłoszenia i sprawdź, czy licznik spada do 1. Porównaj też komórkę z końcową spacją."
      ],
      [
        "Ustal, jak działa próg",
        "Dodaj =JEŻELI(B2>20;\"Przekroczony\";\"W limicie\") i skopiuj w dół. Zmień drugą wartość na dokładnie 20. Na tej granicy formuła używająca > ma dać „W limicie”. Rozdziel próg w opisie raportu od kryterium w formule."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Pomoc i szkolenia Microsoft 365",
        "https://support.microsoft.com/pl-pl/microsoft-365"
      ]
    ],
    "related_courses": [
      "formuly-i-funkcje-excel"
    ]
  },
  {
    "slug": "excel-budzet-miesieczny",
    "title": "Jak przygotować miesięczny budżet w Excelu?",
    "description": "Oddziel plan od wykonania i sprawdź odchylenia według kategorii.",
    "category": "Excel i Microsoft Office",
    "minutes": 4,
    "art": 15,
    "sections": [
      [
        "Rozdziel plan i wydatki",
        "W tabeli Plan zapisz planowane kwoty dla mieszkania, transportu i żywności. W tabeli Transakcje dodaj pozycje z datą, wspólną nazwą kategorii i kwotą. Zachowaj osobny wiersz dla każdego wydatku, także gdy płacisz kilka razy tego samego dnia."
      ],
      [
        "Zdefiniuj znak odchylenia",
        "Dla transportu zaplanuj 300 zł. Zsumuj rzeczywiste wydatki 110 i 220 zł. Przy definicji plan minus wykonanie wskaźnik wynosi −30 zł. Nazwij kolumnę Pozostało, żeby ujemny wynik nie wyglądał jak oszczędność."
      ],
      [
        "Próba nowego miesiąca",
        "Zachowaj źródłową tabelę transakcji, a raport ogranicz do wybranego miesiąca. Dodaj wydatki z ostatniego dnia kwietnia i pierwszego dnia maja. Sprawdź, czy raport kwietnia uwzględnia wyłącznie pierwszą pozycję."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Pomoc i szkolenia Microsoft 365",
        "https://support.microsoft.com/pl-pl/microsoft-365"
      ]
    ],
    "related_courses": [
      "excel-od-podstaw"
    ]
  },
  {
    "slug": "excel-tabele-przestawne-przyklad",
    "title": "Tabele przestawne na praktycznym przykładzie",
    "description": "Porównaj przychód ze sprzedaży według kanału i tygodnia.",
    "category": "Excel i Microsoft Office",
    "minutes": 4,
    "art": 15,
    "sections": [
      [
        "Przygotuj rekordy sprzedaży",
        "Zapisz osobno każdy zakup. Dla tygodnia 1 wpisz Internet 120 zł i Salon 70 zł, a dla tygodnia 2 Internet 180 zł i Salon 90 zł. Zachowaj jedną kolumnę kanału i jedną kwoty."
      ],
      [
        "Zbuduj przekrój",
        "Umieść kanał w wierszach, tydzień w kolumnach i kwotę w wartościach z agregacją suma. Porównaj wynik Internet 300 zł i sumę całości 460 zł. Jeśli narzędzie liczy pozycje zamiast kwot, zweryfikuj typ kolumny źródłowej."
      ],
      [
        "Przetestuj aktualizację",
        "Dodaj kolejny zakup 20 zł w Salonie w tygodniu 1. Odśwież tabelę przestawną i porównaj sumę 480 zł. Jeżeli wiersza nie ma w raporcie, sprawdź, czy źródło rozszerza się wraz z tabelą."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Pomoc i szkolenia Microsoft 365",
        "https://support.microsoft.com/pl-pl/microsoft-365"
      ]
    ],
    "related_courses": [
      "tabele-przestawne"
    ]
  },
  {
    "slug": "power-query-porzadkowanie-danych",
    "title": "Power Query – jak automatyzować porządkowanie danych?",
    "description": "Zapisz powtarzalne kroki importu i przetestuj je na dwóch zestawach CSV.",
    "category": "Excel i Microsoft Office",
    "minutes": 4,
    "art": 15,
    "sections": [
      [
        "Porównaj dwa pliki źródłowe",
        "Przygotuj dwa pliki sprzedaży z kolumnami Produkt, Data i Kwota. W pierwszym dodaj zbędne spacje w nazwach. W drugim dodaj pusty wiersz. Zanim połączysz dane, zapisz liczbę poprawnych rekordów w obu plikach."
      ],
      [
        "Ustal kolejność przekształceń",
        "Promuj nagłówki, usuń puste wiersze, oczyść nazwy i ustaw typy. Przy odczycie kwot z przecinkiem dziesiętnym sprawdź ustawienia regionalne źródła. Załaduj wynik jako tabelę, pozostawiając oryginalne CSV bez zmian."
      ],
      [
        "Zasymuluj zmianę schematu",
        "Zmień nazwę nagłówka Kwota w kopii pliku, odśwież zapytanie i sprawdź, na którym kroku powstał błąd. Przywróć nazwę i ponownie porównaj liczbę rekordów oraz sumę kwot z niezależnym obliczeniem."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Pomoc i szkolenia Microsoft 365",
        "https://support.microsoft.com/pl-pl/microsoft-365"
      ]
    ],
    "related_courses": [
      "power-query"
    ]
  },
  {
    "slug": "word-najczestsze-bledy",
    "title": "Najczęstsze błędy w dokumentach Word",
    "description": "Popraw strukturę dokumentu używając stylów, podziałów i czytelnego eksportu.",
    "category": "Excel i Microsoft Office",
    "minutes": 4,
    "art": 15,
    "sections": [
      [
        "Usuń ręczne formatowanie nagłówków",
        "W dokumencie z trzema rozdziałami przypisz nagłówkom właściwe style. Otwórz panel nawigacyjny i sprawdź poziomy. Jeżeli rozdział nie pojawia się w strukturze, sprawdź styl akapitu zamiast zwiększać rozmiar pisma."
      ],
      [
        "Sprawdź podziały",
        "Usuń serię pustych akapitów przed nowym rozdziałem i zastosuj podział strony. Dodaj akapit przed podziałem. Nagłówek następnego rozdziału powinien nadal rozpoczynać się od nowej strony."
      ],
      [
        "Porównaj plik wyjściowy",
        "Wygeneruj spis treści ze stylów i zaktualizuj go po korekcie tekstu. Wyeksportuj kopię do PDF i sprawdź nagłówki, numery stron oraz czytelność linków. Zachowaj edytowalny plik źródłowy."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Pomoc i szkolenia Microsoft 365",
        "https://support.microsoft.com/pl-pl/microsoft-365"
      ]
    ],
    "related_courses": [
      "microsoft-word-od-podstaw"
    ]
  },
  {
    "slug": "powerpoint-czytelna-prezentacja",
    "title": "Jak przygotować profesjonalną prezentację PowerPoint?",
    "description": "Przygotuj krótką prezentację rekomendacyjną z wnioskiem i mierzalnym celem.",
    "category": "Excel i Microsoft Office",
    "minutes": 4,
    "art": 15,
    "sections": [
      [
        "Rozpocznij od decyzji",
        "Wyobraź sobie spotkanie o liczbie zgłoszeń. Na pierwszym slajdzie podaj decyzję, której potrzebujesz, np. „Zwiększmy obsadę w poniedziałki”. Na kolejnych slajdach pokaż wielkość problemu, porównanie opcji i koszt."
      ],
      [
        "Wprowadź hierarchię",
        "Zmień tytuł „Wolumen tygodniowy” na „Na poniedziałek przypada 40% zgłoszeń”. Pokaż pięć słupków, wyróżnij poniedziałek i podpisz jednostkę. Sprawdź, czy slajd daje się odczytać z końca pomieszczenia."
      ],
      [
        "Sprawdź wersję do udostępnienia",
        "Użyj kontrastujących kolorów, unikaj przekazywania wniosku wyłącznie kolorem i opisz ważną grafikę. Sprawdź kolejność czytania, a potem wyeksportuj kopię i otwórz ją na innym urządzeniu."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Pomoc i szkolenia Microsoft 365",
        "https://support.microsoft.com/pl-pl/microsoft-365"
      ]
    ],
    "related_courses": [
      "profesjonalne-prezentacje-powerpoint"
    ]
  },
  {
    "slug": "chatgpt-pierwsze-zadanie",
    "title": "Jak korzystać z ChatGPT od podstaw?",
    "description": "Wykonaj pierwsze zadanie na danych fikcyjnych i zweryfikuj rezultat.",
    "category": "Sztuczna inteligencja",
    "minutes": 4,
    "art": 13,
    "sections": [
      [
        "Wybierz zadanie z małym ryzykiem",
        "Przygotuj cztery fikcyjne punkty agendy. Poproś o propozycję 30-minutowego spotkania z czasem każdej części. Podaj uczestnikom ogólne role, bez nazwisk i danych organizacji."
      ],
      [
        "Oceń odpowiedź według instrukcji",
        "Porównaj wynik z listą wejściową. Zsumuj minuty samodzielnie. Jeżeli model pomija jeden punkt albo dopowiada nieuzgodnioną decyzję, podaj mu dokładnie brakujący warunek i ponów próbę."
      ],
      [
        "Zachowaj wersję użytkową",
        "Skopiuj użyteczną agendę do roboczego dokumentu i dopisz osobę prowadzącą oraz rzeczywisty termin poza rozmową z modelem. Zapisz polecenie osobno, żeby później powtórzyć ćwiczenie bez przekazywania prywatnego kontekstu."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy OpenAI",
        "https://help.openai.com/"
      ]
    ],
    "related_courses": [
      "chatgpt-od-podstaw"
    ]
  },
  {
    "slug": "pisanie-skutecznych-promptow",
    "title": "Jak tworzyć skuteczne prompty?",
    "description": "Porównaj ogólne polecenie z wersją zawierającą kontekst, limit i kryteria odbioru.",
    "category": "Sztuczna inteligencja",
    "minutes": 4,
    "art": 13,
    "sections": [
      [
        "Skonstruuj sprawdzalny wynik",
        "Zamiast „Napisz opis wydarzenia” podaj nazwę fikcyjnego warsztatu, jego publiczność, datę, trzy tematy i limit 70 słów. Poproś o nagłówek i trzy punkty."
      ],
      [
        "Przygotuj test akceptacji",
        "Utwórz listę: data zgodna z wejściem, trzy rzeczywiste tematy, brak dopisanej ceny. Oceń obie odpowiedzi według tej samej listy. Zapisz, które ograniczenie poprawiło przydatność wyniku."
      ],
      [
        "Przekaż brak danych jawnie",
        "Usuń datę z wejścia i dodaj regułę „Brakującą datę oznacz jako do ustalenia”. Sprawdź, czy odpowiedź zachowuje pole bez wymyślania terminu. Taką regułę można powtórzyć dla ceny, adresu lub nazwiska prowadzącego."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy OpenAI",
        "https://help.openai.com/"
      ]
    ],
    "related_courses": [
      "sztuka-tworzenia-skutecznych-promptow"
    ]
  },
  {
    "slug": "ai-praca-biurowa-przyklady",
    "title": "Przykłady zastosowania AI w pracy biurowej",
    "description": "Porównaj trzy zadania biurowe, które można przećwiczyć na publicznych lub fikcyjnych danych.",
    "category": "Sztuczna inteligencja",
    "minutes": 4,
    "art": 13,
    "sections": [
      [
        "Ułóż plan spotkania z agendy",
        "Weź publiczny harmonogram wydarzenia lub fikcyjną listę tematów. Poproś o porządek według pilności i zapisz na osobnej kartce własną kolejność. Porównaj oba wyniki przed rozdaniem agendy."
      ],
      [
        "Zmień instrukcję w listę kontroli",
        "Na podstawie krótkiej instrukcji konfiguracji sali poproś o checklistę z etapami „przed”, „w trakcie” i „po”. Sprawdź każdy punkt z pierwotną instrukcją, zwłaszcza czynności pominięte lub dopisane."
      ],
      [
        "Przygotuj prostszy komunikat",
        "Napisz dwuzdaniowy fikcyjny komunikat o zmianie terminu i poproś o wersję bardziej zrozumiałą. Upewnij się, że odbiorca nadal widzi nowy termin, miejsce i następny krok."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy OpenAI",
        "https://help.openai.com/"
      ]
    ],
    "related_courses": [
      "ai-w-pracy-biurowej"
    ]
  },
  {
    "slug": "ai-weryfikacja-zrodel",
    "title": "Jak sprawdzać odpowiedzi sztucznej inteligencji?",
    "description": "Naucz się oddzielać sprawdzalne twierdzenia od interpretacji i prowadzić rejestr dowodów.",
    "category": "Sztuczna inteligencja",
    "minutes": 4,
    "art": 13,
    "sections": [
      [
        "Zaznacz ryzykowne twierdzenia",
        "Na przykładzie fikcyjnego raportu zaznacz kwoty, daty i przytoczone cytaty. Każde twierdzenie przenieś do osobnego wiersza własnego rejestru. Wniosek o trendzie może zależeć od kilku źródeł i wymaga oddzielnej oceny."
      ],
      [
        "Wróć do dowodu",
        "Do twierdzenia o wzroście z 80 do 100 oblicz (100−80)/80 samodzielnie. Sprawdź, czy oba okresy są porównywalne. Przy cytacie wejdź do oryginału i porównaj brzmienie i kontekst."
      ],
      [
        "Wstrzymaj niepewny wynik",
        "Dodaj kolumny Źródło i Decyzja. Ustaw przy wierszu bez źródła „do weryfikacji” i usuń go z wersji do publikacji. Niezależna kontrola ma być możliwa na podstawie zapisanych dowodów."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy OpenAI",
        "https://help.openai.com/"
      ]
    ],
    "related_courses": [
      "chatgpt-od-podstaw"
    ]
  },
  {
    "slug": "ai-w-malej-firmie-praktyka",
    "title": "Jak wykorzystać AI w małej firmie?",
    "description": "Wybierz proces do pilotażu i porównaj czas pracy z liczbą niezbędnych korekt.",
    "category": "Sztuczna inteligencja",
    "minutes": 4,
    "art": 13,
    "sections": [
      [
        "Wybierz powtarzalny proces",
        "Zacznij od tworzenia roboczych opisów produktów na podstawie fikcyjnego katalogu. Zapisz, jakie elementy zawsze sprawdza człowiek: cechy, warunki gwarancji i brak nieudokumentowanych obietnic."
      ],
      [
        "Porównaj nakład pracy",
        "Dla pięciu pozycji zmierz czas przygotowania bez wsparcia i czas pracy z narzędziem wraz z recenzją. Policz odrębnie poprawki merytoryczne i redakcyjne. Ustal wcześniej, ile błędów dyskwalifikuje tekst."
      ],
      [
        "Ogranicz pilotaż",
        "Po tygodniu zdecyduj, czy utrzymać wykorzystanie w zadaniach o podobnym ryzyku. Nie rozszerzaj go automatycznie na umowy, sprawy pracownicze lub dane klientów. Udokumentuj zakres dopuszczonych źródeł."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy OpenAI",
        "https://help.openai.com/"
      ]
    ],
    "related_courses": [
      "ai-dla-przedsiebiorcow"
    ]
  },
  {
    "slug": "prywatnosc-podczas-korzystania-z-ai",
    "title": "Jak nie ujawniać prywatnych danych podczas korzystania z AI?",
    "description": "Ćwiczenie z ograniczania danych wejściowych i kontroli informacji pośrednio identyfikujących.",
    "category": "Sztuczna inteligencja",
    "minutes": 4,
    "art": 13,
    "sections": [
      [
        "Zastąp dane przed pracą",
        "Do ćwiczenia z notatką ze spotkania utwórz nowe dane: osoba A, projekt X i przykładowe terminy. Zastąp dokument fragmentem potrzebnym do zadania. Samo usunięcie nazwy firmy może być niewystarczające, jeśli inne szczegóły pozostają rozpoznawalne."
      ],
      [
        "Sprawdź pełną zawartość pliku",
        "Przed użyciem załącznika sprawdź komentarze, metadane, ukryte arkusze i historię zmian. W razie wątpliwości przepisz neutralny przykład do świeżego pliku zamiast wysyłać kopię dokumentu."
      ],
      [
        "Ustal zasady służbowe",
        "Sprawdź zatwierdzone narzędzia i zasady Twojej organizacji. Jeśli przetwarzania nie potrafisz uzasadnić albo nie wiesz, jak serwis zapisuje dane, opisz problem abstrakcyjnie i przekaż pytanie osobie odpowiedzialnej za ochronę danych."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy OpenAI",
        "https://help.openai.com/"
      ]
    ],
    "related_courses": [
      "bezpieczne-korzystanie-ze-sztucznej-inteligencji"
    ]
  },
  {
    "slug": "excel-i-ai-weryfikacja",
    "title": "Jak łączyć Excel i sztuczną inteligencję?",
    "description": "Przygotuj opis formuły na fikcyjnej tabeli i sprawdź wpływ nietypowych danych.",
    "category": "Sztuczna inteligencja",
    "minutes": 4,
    "art": 13,
    "sections": [
      [
        "Podaj model tabeli, a nie plik",
        "Wymyśl zakres A1:C5 z Datą, Kategorią i Kwotą. Podaj trzy przykładowe wiersze. Poproś o formułę sumującą kategorię „Transport” i wyjaśnienie każdego argumentu."
      ],
      [
        "Testuj na granicach",
        "Sprawdź jeden brak kwoty, wpis z ujemną korektą i kategorię ze spacją na końcu. Oblicz oczekiwane wyniki ręcznie. Zwróć uwagę na wersję aplikacji, język funkcji i separatory."
      ],
      [
        "Zapisz warunki wdrożenia",
        "Do arkusza dodaj opis oczekiwanego koloru i separatora liczb, a przede wszystkim zaznacz, co oznacza pusta komórka. Po przeniesieniu formuły na właściwe dane powtórz próbę na ręcznie sprawdzonej próbce."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy OpenAI",
        "https://help.openai.com/"
      ]
    ],
    "related_courses": [
      "excel-i-sztuczna-inteligencja"
    ]
  },
  {
    "slug": "canva-pierwszy-projekt",
    "title": "Jak zacząć projektować w Canvie?",
    "description": "Zaprojektuj czytelne ogłoszenie i sprawdź je w rzeczywistym rozmiarze publikacji.",
    "category": "Grafika i projektowanie",
    "minutes": 4,
    "art": 2,
    "sections": [
      [
        "Rozpisz komunikat",
        "Dla fikcyjnego warsztatu przygotuj nagłówek, termin, miejsce i jedno działanie. Dopasuj format projektu do miejsca publikacji. Zdecyduj, która informacja ma być odczytana jako pierwsza."
      ],
      [
        "Zbuduj układ z dwóch stref",
        "Umieść nagłówek i datę w górze lub po lewej, a zdjęcie w drugiej części. Zastosuj dwa stopnie pisma i wspólną linię wyrównania. Jeśli tekst leży na fotografii, dobierz jednolite pole za treścią."
      ],
      [
        "Oceń eksport",
        "Pokaż plik w rozmiarze, w jakim odbiorca zobaczy go na telefonie. Sprawdź kontrast, odległość od krawędzi i widoczność daty. Zweryfikuj licencję materiałów przed publikacją."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy Canva",
        "https://www.canva.com/help/"
      ]
    ],
    "related_courses": [
      "canva-od-podstaw"
    ]
  },
  {
    "slug": "grafiki-reklamowe-bledy",
    "title": "Najczęstsze błędy w grafikach reklamowych",
    "description": "Skoryguj przeładowaną kreację i ustaw właściwą hierarchię komunikatu.",
    "category": "Grafika i projektowanie",
    "minutes": 4,
    "art": 2,
    "sections": [
      [
        "Zbuduj dwa warianty",
        "W pierwszym umieść od razu wszystkie informacje o wydarzeniu. W drugim pozostaw nagłówek, termin i jedno wezwanie do działania. Pokaż oba warianty przez kilka sekund osobie, która nie zna oferty. Zapisz, co zapamiętała."
      ],
      [
        "Kontroluj kadrowanie",
        "Umieść datę z marginesem, a nie na skraju projektu. Wyświetl wariant kwadratowy i pionowy. Jeżeli w którymś układzie CTA przesuwa się poza widok, przygotuj odrębną kompozycję."
      ],
      [
        "Sprawdź obietnicę i prawa",
        "Porównaj hasło z rzeczywistą ofertą. Usuń nieweryfikowalną promocję albo nieaktualną cenę. Zapisz pochodzenie grafiki i zakres licencji. Wykonaj próbę także w skali szarości, aby sprawdzić hierarchię."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy Canva",
        "https://www.canva.com/help/"
      ]
    ],
    "related_courses": [
      "tworzenie-grafik-reklamowych"
    ]
  },
  {
    "slug": "identyfikacja-wizualna-malej-marki",
    "title": "Jak przygotować identyfikację wizualną marki?",
    "description": "Zbuduj niewielki system barw, typografii i przykładów zastosowania dla fikcyjnej marki.",
    "category": "Grafika i projektowanie",
    "minutes": 4,
    "art": 2,
    "sections": [
      [
        "Zacznij od potrzeb",
        "Dla fikcyjnego studia wyznacz dwie główne sytuacje: oferta PDF i post na telefonie. Opisz słowami pożądany charakter i informacje, które zawsze mają być czytelne."
      ],
      [
        "Przypisz role elementom",
        "Wybierz kolor tła, tekstu i akcentu oraz zestaw typograficzny z czytelnymi polskimi znakami. Na dwóch kompozycjach sprawdź kontrast i to, czy akcent pozostaje rozpoznawalny bez nadmiaru ozdobników."
      ],
      [
        "Napisz prostą instrukcję",
        "Zapisz zasady użycia pełnego znaku i wersji uproszczonej. Dodaj przykład właściwego i niewłaściwego tła, a potem praktyczną regułę minimalnego marginesu wokół logo. Przekaż przykładowy materiał w edytowalnym formacie."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy Canva",
        "https://www.canva.com/help/"
      ]
    ],
    "related_courses": [
      "identyfikacja-wizualna-marki"
    ]
  },
  {
    "slug": "fotografia-produktowa-swiatlo",
    "title": "Jak zrobić dobre zdjęcie produktowe?",
    "description": "Porównaj położenie światła i zachowaj spójny kadr serii produktowej.",
    "category": "Grafika i projektowanie",
    "minutes": 4,
    "art": 2,
    "sections": [
      [
        "Ustaw scenę",
        "Na neutralnym tle połóż produkt obok okna i oprzyj telefon na statywie. Zrób zdjęcie z boku i z góry. Zapisz odległość, żeby móc powtórzyć wybrany kadr przy następnym produkcie."
      ],
      [
        "Zmiękcz cień",
        "Po ciemnej stronie postaw biały karton. Wykonaj drugie zdjęcie przy tym samym ustawieniu. Porównaj szczegóły produktu w cieniu oraz kolor, zwłaszcza przy mieszanym świetle."
      ],
      [
        "Zachowaj wartość informacyjną",
        "Sprawdź odbicia, widoczność krawędzi i zgodność barwy z produktem. Policz, ile miejsca wokół przedmiotu potrzebuje każdy format publikacji. Zachowaj oryginał oraz skorygowaną kopię."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Wytyczne dostępności W3C",
        "https://www.w3.org/TR/WCAG22/"
      ]
    ],
    "related_courses": [
      "fotografia-produktowa"
    ]
  },
  {
    "slug": "figma-pierwsze-kroki",
    "title": "Figma dla początkujących – od czego zacząć?",
    "description": "Przygotuj pierwszy czytelny widok i sprawdź go na małym ekranie.",
    "category": "Grafika i projektowanie",
    "minutes": 4,
    "art": 2,
    "sections": [
      [
        "Utwórz ramkę ekranu",
        "Zacznij od widoku szerokości 360 px z nagłówkiem, krótkim opisem i przyciskiem. Ustal jeden margines boczny i odstęp pionowy pomiędzy elementami."
      ],
      [
        "Przetestuj dłuższy tekst",
        "Ułóż elementy w automatycznym układzie. Zamień krótki napis w przycisku na „Zobacz pełny program szkolenia”. Sprawdź zachowanie po zwężeniu ramki do 320 px."
      ],
      [
        "Powtórz element bez kopiowania poprawek",
        "Zamień przycisk na komponent i użyj jego instancji w drugim widoku. Zmień wspólny odstęp w komponencie. Sprawdź, czy oba widoki respektują zmianę, zachowując indywidualne etykiety."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Centrum pomocy Figma",
        "https://help.figma.com/"
      ]
    ],
    "related_courses": [
      "figma-od-podstaw"
    ]
  },
  {
    "slug": "projektowanie-ebooka",
    "title": "Jak zaprojektować profesjonalny e-book?",
    "description": "Zbuduj próbkę dokumentu i sprawdź dostępność struktury po eksporcie.",
    "category": "Grafika i projektowanie",
    "minutes": 4,
    "art": 2,
    "sections": [
      [
        "Wybierz układ dla czytelnika",
        "Zaprojektuj trzy strony: tytułową, rozdział z ćwiczeniem i stronę ze źródłami. Dostosuj szerokość tekstu, margines oraz hierarchię do najważniejszego urządzenia, na którym materiał będzie czytany."
      ],
      [
        "Utwórz system typograficzny",
        "Zapisz style tytułów, tekstu głównego i podpisów. Użyj prawdziwych nagłówków dokumentu. Na stronie z ćwiczeniem odróżnij treść polecenia od rozwiązania również bez użycia koloru."
      ],
      [
        "Sprawdź plik przed przekazaniem",
        "W PDF sprawdź działanie spisu treści, obecność tekstu do zaznaczenia i kolejność odczytu. Otwórz plik na telefonie i monitorze. Zanotuj licencje ilustracji oraz fontów i zachowaj wersję źródłową."
      ]
    ],
    "tags": [],
    "updated": "2026-12-06",
    "sources": [
      [
        "Wytyczne dostępności W3C",
        "https://www.w3.org/TR/WCAG22/"
      ]
    ],
    "related_courses": [
      "projektowanie-e-bookow"
    ]
  }
]
$articles$::jsonb) article
), new_entries as (
  insert into app_private.website_entries(kind,slug,revision,current_edition)
  select 'blog',slug,1,1 from drafts
  on conflict(kind,slug) do nothing returning slug
)
insert into app_private.website_editions(kind,slug,edition,content)
select 'blog',d.slug,1,d.content from drafts d join new_entries e using(slug);
