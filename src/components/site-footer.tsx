import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { categories } from "@/data/categories";
import { Brand } from "./brand";

export function SiteFooter() {
  const groups = [
    {
      title: "Katalog",
      items: categories
        .slice(0, 5)
        .map((category) => [category.short, `/kategorie/${category.id}`]),
    },
    {
      title: "Rozwijaj się",
      items: [
        ["Wszystkie kursy", "/kursy"],
        ["Ścieżki zawodowe", "/sciezki"],
        ["Pakiety edukacyjne", "/pakiety"],
        ["Darmowa nauka", "/kursy/pierwsze-polecenie-dla-ai/lekcja"],
        ["Blog edukacyjny", "/blog"],
      ],
    },
    {
      title: "Akademia",
      items: [
        ["O nas", "/akademia"],
        ["Centrum pomocy", "/akademia#pomoc"],
        ["Kontakt", "/akademia#kontakt"],
        ["Płatności", "/akademia#zakupy"],
        ["Weryfikacja certyfikatu", "/akademia#certyfikaty"],
      ],
    },
  ];
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <Brand />
            <p>
              Nowe umiejętności.
              <br />
              Nowe możliwości.
            </p>
            <span>Praktyczna edukacja zawodowa w języku polskim.</span>
          </div>
          {groups.map(({ title, items }) => (
            <div key={title}>
              <h2>{title}</h2>
              <ul>
                {items.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href}>{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="footer-news">
            <Mail size={21} />
            <h2>Newsletter</h2>
            <p>Zapisy otworzymy przed premierą kursów.</p>
            <Link href="/akademia#newsletter">
              Informacje o premierze <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} SkillNova</span>
          <div>
            <Link href="/akademia#prywatnosc">Prywatność</Link>
            <Link href="/akademia#regulamin">
              Regulamin sprzedaży — w planie
            </Link>
          </div>
          <span>Polski · PLN</span>
        </div>
      </div>
    </footer>
  );
}
