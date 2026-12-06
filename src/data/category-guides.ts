export const categoryGuides: Record<
  string,
  { intro: string; next: string; question: string; answer: string }
> = {
  ai: {
    intro:
      "Zacznij od polecenia z jasnym zadaniem i przykładem wyniku. Na prostych danych przećwicz ocenę odpowiedzi, zanim użyjesz modelu do raportu lub automatyzacji.",
    next: "Po opanowaniu poleceń porównaj sposoby pracy z tekstem, danymi i grafiką. Do automatyzacji wybierz jedno powtarzalne zadanie z ręcznym odbiorem wyniku.",
    question: "Czy trzeba umieć programować?",
    answer:
      "Do bezpłatnej lekcji wystarczy przeglądarka. W kursach technicznych sprawdź wymagania w opisie programu.",
  },
  excel: {
    intro:
      "Opanuj tabelę, odwołania i formuły, żeby dane dało się uzupełniać bez ręcznego poprawiania raportu. W ścieżce Office znajdziesz też pracę z dokumentami i prezentacjami.",
    next: "Przejdź do tabel przestawnych lub Power Query, gdy masz już poprawnie zbudowaną tabelę. Przygotuj mały zestaw danych do porównania wyniku przed i po odświeżeniu.",
    question: "Co przećwiczyć przed tabelą przestawną?",
    answer:
      "Uporządkuj zakres z unikalnymi nagłówkami i stałymi jednostkami. Sprawdź typ dat, kwot oraz pola, po którym chcesz grupować dane.",
  },
  grafika: {
    intro:
      "Dobierz hierarchię tekstu, kontrast i format publikacji do zadania. Porównaj projekt w rzeczywistym rozmiarze na telefonie, monitorze lub wydruku.",
    next: "Po prostym projekcie rozwiń umiejętności w obróbce zdjęć, montażu, projektowaniu marki lub przygotowaniu publikacji.",
    question: "Czy do pierwszego projektu potrzebna jest płatna aplikacja?",
    answer:
      "Sprawdź wymagania wybranego programu. Pracę nad układem, czytelnością i szkicem możesz zacząć niezależnie od płatnych funkcji.",
  },
  marketing: {
    intro:
      "Połącz znajomość odbiorcy z przygotowaniem treści, stroną docelową i pomiarem. Dobierz cel kampanii do rzeczywistego etapu decyzji klienta.",
    next: "Po napisaniu komunikatu naucz się weryfikować stronę docelową i podsumować wyniki z uwzględnieniem udokumentowanych kosztów.",
    question: "Czy na początek potrzebuję budżetu reklamowego?",
    answer:
      "Założenia, treść, formularz i sposób pomiaru przećwicz na przykładowym scenariuszu bez uruchamiania kampanii.",
  },
  ecommerce: {
    intro:
      "Sprawdź cały proces sklepu od informacji o produkcie, przez marżę i dostawy, po obsługę klienta po transakcji.",
    next: "Gdy umiesz przygotować ofertę, porównaj różne kanały sprzedaży, uwzględniając opłaty i nakład pracy po zakupie.",
    question: "Od czego zacząć porównanie kanałów sprzedaży?",
    answer:
      "Przygotuj jeden produkt i oszacuj cenę, koszty, zwroty, opłaty kanału oraz czas obsługi zamówienia.",
  },
  biuro: {
    intro:
      "Przećwicz tworzenie dokumentów, porządkowanie zadań i prowadzenie komunikacji, którą mogą przejąć inne osoby w zespole.",
    next: "Gdy opanujesz pojedynczą czynność, przygotuj checklistę i sprawdź, czy inna osoba odtworzy proces na przykładowej sprawie.",
    question: "Jak sprawdzić, czy instrukcja biurowa jest czytelna?",
    answer:
      "Poproś kogoś o wykonanie zadania według instrukcji. Zanotuj miejsca, w których potrzebował dodatkowego wyjaśnienia.",
  },
  programowanie: {
    intro:
      "Zacznij od struktury strony i elementów, które odwiedzający może obsłużyć klawiaturą. Potem przejdź do konfiguracji CMS, hostingu lub kodu aplikacji.",
    next: "Po uruchomieniu przykładowej strony porównaj wersję lokalną ze stagingiem i przećwicz odtworzenie jej z kopii.",
    question: "Czy muszę od razu kupić domenę?",
    answer:
      "Pierwsze strony i ćwiczenia możesz przetestować lokalnie. Zakup domeny jest potrzebny dopiero na wybranym etapie publikacji.",
  },
  biznes: {
    intro:
      "Przećwicz uporządkowanie decyzji finansowych, organizacji projektu i rozmów z klientami na przykładach małych zespołów.",
    next: "Po przygotowaniu planu rozpisz koszty, terminy i osoby odpowiedzialne. Wybierz wskaźnik, po którym poznasz rezultat.",
    question: "Czy ćwiczenia zastąpią poradę księgową?",
    answer:
      "Przykłady pomagają zrozumieć sposób pracy. Decyzję podatkową lub księgową sprawdź dla swojej sytuacji u specjalisty.",
  },
  rozwoj: {
    intro:
      "Wybierz umiejętność, którą możesz przećwiczyć w krótkiej sesji. Zapisz oczekiwany rezultat i warunki jego sprawdzenia.",
    next: "Ułóż tygodniowy plan z jednym widocznym rezultatem i regularną oceną przeszkód. W kolejnym tygodniu zmień jedną regułę, by ocenić jej wpływ.",
    question: "Jak zacząć, jeśli trudno wygospodarować czas?",
    answer:
      "Zarezerwuj krótkie okno i wybierz konkretne ćwiczenie. Łatwiej ocenisz postęp na podstawie gotowego rezultatu.",
  },
  kariera: {
    intro:
      "Przećwicz opis kompetencji, rozmowę rekrutacyjną i przedstawienie efektów pracy. Buduj przekaz na przykładach, które możesz wyjaśnić.",
    next: "Gdy przygotujesz pierwszą wersję CV lub portfolio, poproś o recenzję i dopasuj przykłady do rodzaju zadań w docelowej roli.",
    question: "Czy mogę pokazać w portfolio pracę dla poprzedniego klienta?",
    answer:
      "Sprawdź zakres udzielonej zgody i usuń prywatne dane. W razie wątpliwości przygotuj niezależny przykład na fikcyjnych materiałach.",
  },
};
