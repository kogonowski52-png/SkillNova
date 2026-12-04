# Środowiska płatności

| Tryb | Stan w obecnym wydaniu |
| --- | --- |
| `off` | Domyślny. Checkout i wszystkie trasy powiadomień zamknięte. |
| `simulator` | Dotychczasowy symulator Etapu 8A w izolowanym środowisku testowym. Wariant `local-gateway` uruchamia tylko laboratoryjną bramkę poza aplikacją. |
| `sandbox` | Odrębny rozpoznawany tryb. Zamknięty do czasu implementacji i odbioru oficjalnego dostawcy. |
| `live` | Twardo zablokowany zarówno przez aplikację, jak i dozwolone wartości operatorów i zdarzeń w bazie. |

Wariant laboratoryjny wymaga jawnego ustawienia, odrębnych kluczy, adresu loopback i własnego konta w bazie. Baza z włączonym kontem laboratoryjnym odmawia tworzenia prób starego symulatora. RPC symulatora nie może uznać płatności bramki laboratoryjnej. Brak lub błąd konfiguracji jawnie wybranego wariantu kończy się odmową. Ścieżki przyznawania dostępu pozostają ograniczone do zamówień testowych i syntetycznych kursów.

Kontrolę wykonano na odrębnej lokalnej bazie, kontenerach Auth, PostgREST i Storage oraz oddzielnej bazie SQLite bramki. Integracja rzeczywistego operatora wymaga osobnego zestawu poświadczeń i bazy, kontrolowanej domeny HTTPS dla powiadomień oraz procedur uruchomienia. [Konfiguracja](HOTPAY_CONFIGURATION.md)

Etap 8B.1 dodaje `hotpay-offline` jako jawny wariant SIMULATOR. Wymaga odrębnego testowego konta, syntetycznych kluczy i lokalnego transportu ograniczonego do ścieżek protokołu. Oba istniejące kanały testowe korzystają z wcześniejszych konfiguracji. SANDBOX i LIVE pozostają zablokowane, a migracja nie tworzy żadnego konta dla HotPay. [Tryb offline i sekrety](HOTPAY_CONFIGURATION.md)
