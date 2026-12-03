import Link from "next/link";
import { ArrowRight, BookOpen, Heart, ShoppingBag } from "lucide-react";
import { categories } from "@/data/categories";
import { featuredCourses, publicCourses } from "@/data/catalog";
import { normalize } from "@/domain/text";
import { Brand } from "./brand";
import { CategoryIcon, categoryStyle } from "./category-visual";
import { MenuDisclosure } from "./menus";
import { HeaderSearch } from "./search";
import { Button } from "./ui/button";

const navigation = [
  ["Wszystkie kursy", "/kursy"],
  ["Ścieżki zawodowe", "/sciezki"],
  ["Pakiety edukacyjne", "/pakiety"],
  ["Darmowa nauka", "/kursy?darmowe=1&dostepnosc=published"],
  ["Dla firm", "/akademia#dla-firm"],
];

const searchItems = publicCourses.map(({ title, slug, tags }) => ({
  title,
  slug,
  terms: normalize([title, ...tags].join(" ")),
}));

export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="skip-link" href="#tresc">
        Przejdź do treści
      </a>
      <div className="header-main container">
        <Brand />
        <HeaderSearch items={searchItems} />
        <div className="header-user">
          <Link
            className="icon-button"
            href="/akademia#zakupy"
            aria-label="Koszyk — zapowiedź"
          >
            <ShoppingBag size={21} />
          </Link>
          <Link
            className="icon-button"
            href="/ulubione"
            aria-label="Ulubione kursy"
          >
            <Heart size={21} />
          </Link>
          <Link className="login-link" href="/akademia#konto">
            Konto · w planie
          </Link>
          <Button asChild className="header-join">
            <Link href="/kursy/pierwsze-polecenie-dla-ai/lekcja">
              Wypróbuj lekcję
            </Link>
          </Button>
        </div>
        <MenuDisclosure mobile>
          <nav aria-label="Nawigacja mobilna">
            {navigation.map(([label, href]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
            <Link href="/#kategorie">Kategorie</Link>
            <Link href="/panel">Panel demo</Link>
            <Link href="/akademia#zakupy">Koszyk</Link>
            <Link href="/ulubione">Ulubione</Link>
            <Link href="/akademia#konto">Konta · w planie</Link>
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
