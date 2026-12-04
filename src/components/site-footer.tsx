import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { brand } from "@/data/brand";
import { getCatalog } from "@/lib/catalog";
import { getHomepage, platformSettings, publicContent } from "@/lib/website";
import { Brand } from "./brand";

export async function SiteFooter() {
  const [{ categories }, homepage, settings, policies] = await Promise.all([
    getCatalog(),
    getHomepage(),
    platformSettings(),
    publicContent("policy"),
  ]);
  const contact = homepage.email ?? settings.brand.contact;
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
        ["Kursavio Premium", "/premium"],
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
            <Brand dark name={settings.brand.name} logo={settings.brand.logo} />
            <p>{settings.brand.tagline ?? brand.tagline}</p>
            <span>
              {homepage.footer ??
                "Praktyczna edukacja zawodowa w języku polskim."}
            </span>
            {contact && <a href={"mailto:" + contact}>{contact}</a>}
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
          <span>
            © {new Date().getFullYear()} {settings.brand.name ?? brand.name}
          </span>
          <div>
            <Link href="/polityka-prywatnosci">Prywatność</Link>
            <Link href="/regulamin">Regulamin</Link>
            {policies
              .filter(
                (row) => row.active && !row.archived && row.slug === "cookies",
              )
              .map((row) => (
                <Link key={row.slug} href="/informacje/cookies">
                  Cookies
                </Link>
              ))}
          </div>
          <span>Polski · PLN</span>
        </div>
      </div>
    </footer>
  );
}
