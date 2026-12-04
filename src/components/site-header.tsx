import Link from "next/link";
import { ArrowRight, BookOpen, ChevronDown, Heart } from "lucide-react";
import { platformSettings } from "@/lib/website";
import { getCatalog } from "@/lib/catalog";
import { getAccount } from "@/lib/auth/session";
import { can } from "@/lib/admin/access";
import { signOut } from "@/lib/auth/actions";
import { normalize } from "@/domain/text";
import { Brand } from "./brand";
import { CategoryIcon, categoryStyle } from "./category-visual";
import { CartHeader } from "./commerce/cart";
import { MenuDisclosure } from "./menus";
import { HeaderSearch } from "./search";
import { Button } from "./ui/button";

const navigation = [
  ["Wszystkie kursy", "/kursy"],
  ["Ścieżki zawodowe", "/sciezki"],
  ["Pakiety edukacyjne", "/pakiety"],
  ["Kursavio Premium", "/premium"],
  ["Darmowa nauka", "/kursy?darmowe=1&dostepnosc=published"],
  ["Dla firm", "/akademia#dla-firm"],
];

export async function SiteHeader() {
  const [
    { categories, courses, featured: featuredCourses },
    account,
    settings,
  ] = await Promise.all([getCatalog(), getAccount(), platformSettings()]);
  const searchItems = courses.map(({ title, slug, tags }) => ({
    title,
    slug,
    terms: normalize([title, ...tags].join(" ")),
  }));
  const accountLinks = (
    <>
      <Link href="/panel">Pulpit</Link>
      <Link href="/panel/kursy">Moje kursy</Link>
      <Link href="/panel/zamowienia">Moje zamówienia</Link>
      <Link href="/ulubione">Ulubione</Link>
      <Link href="/panel/ustawienia">Ustawienia konta</Link>
      {account && can(account.role, "desk") && (
        <Link href="/administracja">Administracja</Link>
      )}
      <form action={signOut}>
        <button type="submit">Wyloguj się</button>
      </form>
    </>
  );
  return (
    <header className="site-header">
      <a className="skip-link" href="#tresc">
        Przejdź do treści
      </a>
      <div className="header-main container">
        <Brand name={settings.brand.name} logo={settings.brand.logo} />
        <HeaderSearch items={searchItems} />
        <div className="header-user">
          <CartHeader />
          <Link
            className="icon-button"
            href="/ulubione"
            aria-label="Ulubione kursy"
          >
            <Heart size={21} />
          </Link>
          {account ? (
            <details className="header-account">
              <summary aria-label="Otwórz menu konta">
                <span className="account-avatar" aria-hidden="true">
                  {Array.from(
                    account.profile.first_name.trim(),
                  )[0]?.toLocaleUpperCase("pl") || "K"}
                </span>
                <span>Moje konto</span>
                <ChevronDown size={16} />
              </summary>
              <nav aria-label="Nawigacja profilu">{accountLinks}</nav>
            </details>
          ) : (
            <>
              <Link className="login-link" href="/logowanie">
                Zaloguj się
              </Link>
              <Button asChild className="header-join">
                <Link href="/rejestracja">Załóż konto</Link>
              </Button>
            </>
          )}
        </div>
        <div className="header-shopping-mobile">
          <CartHeader />
        </div>
        <MenuDisclosure mobile>
          <nav aria-label="Nawigacja mobilna">
            {navigation.map(([label, href]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
            <Link href="/#kategorie">Kategorie</Link>
            <Link href="/koszyk">Koszyk</Link>
            {account ? (
              accountLinks
            ) : (
              <>
                <Link href="/ulubione">Ulubione</Link>
                <Link href="/logowanie">Zaloguj się</Link>
                <Link href="/rejestracja">Załóż konto</Link>
              </>
            )}
          </nav>
        </MenuDisclosure>
      </div>
      <div className="header-nav-wrap">
        <nav className="header-nav container" aria-label="Nawigacja główna">
          <MenuDisclosure>
            <div className="mega-content">
              <div className="mega-grid">
                {categories.map((category) => (
                  <div key={category.id} style={categoryStyle(category)}>
                    <Link
                      className="mega-category"
                      href={`/kategorie/${category.id}`}
                    >
                      <CategoryIcon category={category} size={17} />
                      {category.short}
                    </Link>
                    <ul>
                      {category.subjects.map((subject) => (
                        <li key={subject}>
                          <Link
                            href={`/kursy?kategoria=${category.id}&q=${encodeURIComponent(subject)}`}
                          >
                            {subject}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="mega-highlight">
                <div className="mega-feature">
                  <BookOpen size={19} />
                  <strong>Na początek</strong>
                  <span>
                    Przejrzyj zapowiedzi lub zacznij od lekcji dostępnej od
                    ręki.
                  </span>
                </div>
                {featuredCourses.slice(0, 3).map((course) => (
                  <Link href={`/kursy/${course.slug}`} key={course.id}>
                    {course.title}
                    <ArrowRight size={15} />
                  </Link>
                ))}
                <Link
                  className="mega-sample"
                  href="/kursy/pierwsze-polecenie-dla-ai/lekcja"
                >
                  Darmowa lekcja <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </MenuDisclosure>
          {navigation.map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
