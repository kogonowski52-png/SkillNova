<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Zasady Kursavio

- W interfejsie, treściach, testach użytkowych i dokumentacji używaj naturalnego języka polskiego. Kwoty w logice i danych przechowuj w groszach. Formatowanie zachowuje polskie ustawienia regionalne.
- Utrzymuj identyfikację z `docs/DESIGN_SYSTEM.md`. Projektuj dla urządzeń mobilnych i komputera. Sprawdzaj hierarchię, kontrast, fokus, klawiaturę, powiększenie, ograniczenie animacji i układ od 320 px.
- Weryfikuj zachowanie na rzeczywistych trasach. Po zmianach wizualnych uruchom Playwright i porównaj zrzuty widoków, których dotyczy zmiana.
- Dane katalogu trzymamy poza komponentami. Zmiany rekordów przechodzą schemat Zod. Plany `coming_soon` mogą mieć publiczną zapowiedź z `noindex`. Wersje `draft`, materiały robocze i płatne treści pozostają prywatne. Nie pokazuj fikcyjnych ocen, promocji, instruktorów, danych firmy ani niedostępnych usług jako działających.
- Stan dostępu i płatności należy rozstrzygać po stronie serwera. Klucze, dane osobowe i prywatne materiały nie trafiają do Git ani publicznego storage. Przyszłe integracje muszą respektować reguły z `docs/SECURITY.md`.
- W tym środowisku pracuj na istniejącym checkoutcie. Prowadź postęp w `PROGRESS.md`, zakres w `PLAN.md` oraz kolejność rozwoju w `docs/ROADMAP.md`.
- Przed oddaniem zmian uruchom `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` oraz odpowiednie testy Playwright. Raportuj odrębnie wykonane i pominięte kontrole.
- Produkcyjny katalog czyta zapowiedzi z bazy. Brak bazy wyłącza konta. Tryb demo musi być oznaczony. Zachowuj UUID konta, identyfikatory SN-xxx i wersjonowane zgody. RLS testuj na rzeczywistym połączeniu, także poza interfejsem.
- Lekcje LMS importuj w formacie `src/domain/learning.ts`. Wersjonuj program i stabilne slugi. Weryfikuj konkretną lekcję, stan publikacji i uprawnienie po stronie PostgreSQL. Pilotaże i prywatne zasoby nie trafiają do publicznego katalogu.
- Banki produkcyjne trzymaj w prywatnym schemacie i waliduj przed importem. Oceniaj przypiętą migawkę w PostgreSQL. Klucz odpowiedzi zachowuj poza projekcjami otwartego podejścia i egzaminu końcowego. Przykładowe dane certyfikatów oznaczaj w formularzach i plikach PDF.
- W administracji stosuj centralną macierz ról w aplikacji i PostgreSQL, wymagaj AAL2 dla krytycznych operacji i używaj rewizji do rozwiązywania konfliktów. Kwalifikacje recenzenta oraz gotowość publikacji sprawdzaj w bazie. Zasobnik materiałów pozostaje prywatny.
