# Budowanie kontenera

Próba Etapu 11 używała rootless Docker z VFS. Przed pracą system plików miał 59 GB wolnego miejsca, a magazyn obrazów i wolumenów był pusty. Nie czyszczono danych. Dziennik BuildKit pokazał 5,43 MB kontekstu przy pierwszym przesłaniu. Wykluczenia obejmują historię Git, dokumentację, zrzuty, dane prywatne, testy, pliki środowiska, wygenerowane wyniki i lokalne zależności.

Zwykły build w chmurze zatrzymał się na błędzie `SELF_SIGNED_CERT_IN_CHAIN`. Budowa po podaniu zaufanego zestawu CA jako sekretu zakończyła się prawidłowo. Warstwa uruchomieniowa zawiera standalone i zasoby statyczne, działa jako `node`.

```bash
docker build --secret id=npm_ca,src="$SSL_CERT_FILE" --build-arg SITE_INDEXABLE=false -t kursavio-stage11:local .
docker run --rm -e SITE_INDEXABLE=false -e KURSAVIO_CATALOG_MODE=demo -p 127.0.0.1:3110:3000 kursavio-stage11:local
```

Przy lokalnym środowisku bez proxy korzystaj z jego normalnego zaufania TLS. Na runnerze kontroluj miejsce na warstwy budowy niezależnie od rozmiaru końcowego obrazu. Usuwaj wyłącznie rozpoznawalny, odtwarzalny cache zgodnie z polityką operacyjną.

Końcowy obraz miał 280 206 353 bajty. Uruchomiono go izolowanie na porcie 3110 z UID 1000. Health, readiness i strona katalogu dały oczekiwane odpowiedzi. Przy równoległym pobieraniu warstw dodatkowego Supabase w VFS wolne miejsce spadło do około 1,5 GB. Odzyskano około 6 GB, usuwając tylko wytworzony w tej sesji obraz pośredni, pobraną nieużywaną warstwę obrazu Realtime i dwa wpisy cache budowy aplikacji. Wolumeny nie były czyszczone.

## Odbiór obrazu z Etapu 11.1

Standardowy build ze zaufanym CA zakończył się obrazem o rozmiarze 280 211 162 bajtów. W aktualnym kontenerze potwierdzono UID 1000, odpowiedzi health, readiness, katalog i blog oraz w Chromium logowanie, prywatny materiał i ponowienie poczty przez worker. [Wyniki i ograniczenia](STAGE_11_1_REGRESSION_REPORT.md)
