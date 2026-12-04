# Uprawnienia z Premium

Premium zapisuje odrębne wiersze `course_entitlements` typu `subscription` z odniesieniem do pozycji zamówienia. Zakres obejmuje wyłącznie kursy z migawki. Istniejące źródła darmowe, ręczne i zakupowe współistnieją. LMS dopuszcza dostęp, gdy co najmniej jedno źródło jest aktywne. Źródło rozpoczyna się w `starts_at` i wygasa dokładnie w `expires_at`.

Kontrola działa w PostgreSQL przed otwarciem LMS, prywatnego materiału lub egzaminu. Wygaszenie działa także bez workera. Zachowane postępy, notatki, wyniki i certyfikaty nadal należą do użytkownika. Przy ponownym dostępie LMS wybiera aktualnie opublikowane wydanie. Jeśli kurs zmienił program, postęp ze starego wydania pozostaje historią.
