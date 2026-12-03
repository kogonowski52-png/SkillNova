# Kursavio Studio w Chromium

Ujęcia przedstawiają realną aplikację podłączoną do lokalnego Supabase. Przykład raportu, konto operatora i błędne archiwum są syntetyczne. Ujęcia kursu Excel pokazują program, jeden widok redakcyjny, listę plików i konfiguracje sprawdzianów. Podgląd PDF przedstawia okładkę demonstracyjnego dokumentu wygenerowanego przez workera i pobranego z prywatnego Storage.

| Obszar | Zrzuty |
| --- | --- |
| Produkcja | [Pulpit](01-pulpit.png) · [Tablica](02-tablica.png) · [Kreator](03-kreator.png) · [Program](04-program.png) |
| Edycja | [Lekcja](05-edytor-lekcji.png) · [Menu 33 bloków](06-menu-blokow.png) · [Tabela](07-tabela.png) · [Diagram](08-diagram.png) · [Ćwiczenie](09-cwiczenie.png) · [Formuła](10-formula.png) |
| Materiały i podgląd | [Materiały](11-edytor-materialow.png) · [Komputer](12-podglad.png) · [Telefon](13-podglad-telefon.png) · [Rewizje](14-rewizje.png) · [Generator PDF](15-generator-pdf.png) · [Podgląd PDF](16-podglad-pdf.png) |
| Import | [Kreator](17-import.png) · [Raport próbny](18-raport-probny.png) · [Kolejka](19-kolejka.png) · [Odrzucenie błędnego archiwum](20-raport-bledow.png) |
| Kontrola | [Jakość](21-kontrola-jakosci.png) · [Recenzja](22-recenzja.png) |
| Excel | [Kompletny program](23-program-excel.png) · [Lekcja](24-lekcja-excel.png) · [Pliki](25-materialy-excel.png) · [Egzamin i quizy](26-egzamin.png) |
| Wygląd | [Ciemny](27-tryb-ciemny.png) · [Mobilny](28-mobilne-studio.png) |

Pulpit, edytor i program sprawdzono przy szerokościach 320, 390, 768, 1024, 1440 i 1920 px. Zrzuty można odtworzyć poleceniem `npm run screenshots:stage6` po włączeniu lokalnych testów administracji, ustawieniu `KURSAVIO_STUDIO_CAPTURE=true` i wskazaniu bezpiecznego folderu `KURSAVIO_STUDIO_PRIVATE_QA_DIR`.
