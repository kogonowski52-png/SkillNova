# Podstawowy tryb zgód

Mapowanie Kursavio przy braku aktualnej decyzji ustawia cztery pola w stanie `denied`. Zgoda analityczna może zmienić `analytics_storage`, a reklamowa `ad_storage`. Cele `ad_user_data` i `ad_personalization` pozostają niedostępne w obecnym zakresie. Moduł nie ładuje tagu Google i nie wysyła sygnałów bezciasteczkowych. Wycofanie zgody blokuje nowe żądania lokalne przez kontrolę cookie w przeglądarce i API.

Przy przyszłej integracji kolejność obejmuje domyślną odmowę, odczyt aktualnej decyzji, zgodę na konkretny cel, dopiero potem załadowanie dostawcy. Cofnięcie wymaga zatrzymania przyszłych wywołań i kontroli ciasteczek dostawcy, w razie potrzeby przy pełnym przeładowaniu. Próba odczytu dokumentacji 6 grudnia 2026 r. zakończyła się HTTP 403 od proxy. [Google Consent Mode](https://developers.google.com/tag-platform/security/guides/consent)
