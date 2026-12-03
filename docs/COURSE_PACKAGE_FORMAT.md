# Paczka kursu `kursavio.course/1`

Źródło robocze zawiera `package.json` z identyfikatorem paczki, kursem, slugiem, wydaniem, datą i pochodzeniem. Pole `sourceVersion` odnosi się do wersji aktualnej w katalogu. Pole `version` wskazuje wydanie docelowe. Komenda `courses:pack` tworzy `manifest.json` z wymaganymi możliwościami oraz SHA-256 i długością każdego pliku.

| Wpis ZIP                           | Zawartość                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------- |
| `manifest.json`                    | Format, identyfikacja i pełny spis plików                                  |
| `course.json`                      | Oferta, cele, odbiorcy, wersje, zakres i SEO                               |
| `curriculum.json`                  | Moduły, lekcje z adresami oraz przypisanie plików                          |
| `lessons/*.json`                   | Dokumenty zgodne z LMS. `@kod` wskazuje plik tej samej lekcji              |
| `sources.json`                     | Źródła HTTPS, rodzaj, oprogramowanie, data kontroli i prawa                |
| `assessments/banks.json`           | Robocze banki, konfiguracja losowania i opcjonalne kompetencje certyfikatu |
| `materials/`, `images/`            | Prywatne pliki i ilustracje. Ilustracja ma autora i licencję               |
| `README.md`, `quality-report.json` | Opcjonalne notatki w archiwum                                              |

Limity to 40 MiB ZIP, 96 MiB po dekompresji, 25 MiB jednego wpisu, maksymalnie 800 wpisów i 500 importowanych lekcji na kurs. Wpisy bez dodatkowych katalogów i deskryptorów tworzy wbudowana komenda. Ścieżki przyjmują ASCII. Obsługiwane są PDF, XLSX, DOCX, PPTX, CSV, TXT, ZIP jako załącznik oraz PNG, JPG, WEBP, MP3 i MP4. Dodatkowe kontrole typów i sygnatur przeprowadza [walidator](../src/lib/studio/inspect.ts).

Kod testu lokalnego może odczytywać klucze z prywatnego katalogu, a paczka dystrybucyjna pozostaje w magazynie właściciela. Eksport raportu nie zawiera treści egzaminu.
