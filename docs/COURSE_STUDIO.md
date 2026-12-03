# Kursavio Studio

Studio jest dostępne w **Administracja → Akademia → Studio Kursów** dla redaktora, administratora i właściciela. Używa katalogu i uprawnień Etapu 5. Kurs zachowuje identyfikator oraz adres, a wydanie robocze pozostaje prywatne do czasu odrębnej publikacji.

| Adres pod `/administracja/studio`                              | Zastosowanie                                        |
| -------------------------------------------------------------- | --------------------------------------------------- |
| `/` i `/produkcja`                                             | Pulpit, filtry, tablica i lista produkcji           |
| `/nowy`, `/szablony`                                           | Kreator oraz struktury kursów i lekcji              |
| `/[course]`                                                    | Zadania, odpowiedzialność, źródła i bieżące wydanie |
| `/[course]/program`                                            | Moduły, lekcje i kolejność                          |
| `/[course]/lekcje/[lesson]`                                    | Edytor, zapis, podgląd, rewizje i uwagi             |
| `/[course]/materialy`, `/[course]/podrecznik`                  | Pliki prywatne i generator PDF                      |
| `/[course]/egzaminy`, `/[course]/jakosc`, `/[course]/recenzja` | Oceny, kontrola i recenzja                          |
| `/import`, `/import/[job]`                                     | Przesłanie paczek, raport oraz stan kolejki         |

Parametr `wersja` przypina robocze wydanie. Zmiana kolejności w module zachowuje identyfikatory lekcji. Edytor używa 33 bloków LMS i siedmiu trybów ćwiczeń. Zapis po przerwie w pisaniu, cofanie i ponawianie działają na dokumencie lekcji. Konflikt rewizji wymaga odświeżenia aktualnego stanu. Historia przechowuje do 40 rewizji. Przywrócenie zapisuje kolejną rewizję.

Zobacz [produkcję](COURSE_PRODUCTION.md), [import dla właściciela](COURSE_IMPORT.md) i [wdrożenie workera](CONTENT_WORKER.md).

W roboczym programie wybierz **Przenieś** przy lekcji i wskaż moduł docelowy. Adres i UUID lekcji oraz identyfikatory plików zostają zachowane. Treść, materiały, historia i uwagi podążają za lekcją, a recenzja wraca do przygotowania. Lekcja z przypisanym quizem wymaga najpierw dostosowania tego powiązania w edytorze egzaminów. Widok `/produkcja` obejmuje nowe mierniki dla całej kategorii, niezależnie od paginacji kolejki.
