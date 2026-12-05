import Link from "next/link";
import type { ReactNode } from "react";
import {
  Award,
  BookOpen,
  Bookmark,
  NotebookPen,
  ChartNoAxesColumn,
  CircleHelp,
  ClipboardCheck,
  Heart,
  LayoutDashboard,
  Layers3,
  Route,
  Sparkles,
  LogOut,
  PlayCircle,
  Settings2,
  ShoppingBag,
} from "lucide-react";
import { signOut } from "@/lib/auth/actions";

const menu = [
  ["Pulpit", "/panel", LayoutDashboard],
  ["Moje kursy", "/panel/kursy", BookOpen],
  ["Moje pakiety", "/panel/pakiety", Layers3],
  ["Moje ścieżki", "/panel/sciezki", Route],
  ["Moje kompetencje", "/panel/kompetencje", Award],
  ["Mój dostęp Premium", "/panel/premium", Sparkles],
  ["Kontynuuj naukę", "/panel/kursy?stan=w-trakcie", PlayCircle],
  ["Ulubione", "/ulubione", Heart],
  ["Notatki", "/panel/notatki", NotebookPen],
  ["Zakładki", "/panel/zakladki", Bookmark],
  ["Postępy", "/panel#postepy", ChartNoAxesColumn],
  ["Egzaminy i wyniki", "/panel/egzaminy", ClipboardCheck],
  ["Certyfikaty", "/panel/certyfikaty", Award],
  ["Zamówienia", "/panel/zamowienia", ShoppingBag],
  ["Moje dokumenty", "/panel/dokumenty", NotebookPen],
  ["Reklamacje", "/panel/reklamacje", CircleHelp],
  ["Zwroty", "/panel/zwroty", ShoppingBag],
  ["Komunikacja", "/panel/ustawienia/komunikacja", Settings2],
  ["Polecenia", "/panel/polecenia", Heart],
  ["Ustawienia konta", "/panel/ustawienia", Settings2],
  ["Zgłoszenia", "/panel/zgloszenia", CircleHelp],
] as const;

export function AccountShell({
  title,
  intro,
  name,
  current,
  children,
}: {
  title: string;
  intro: string;
  name: string;
  current: string;
  children: ReactNode;
}) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toLocaleUpperCase("pl"))
      .join("") || "K";
  return (
    <section className="container account-area">
      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-nav-heading">
            <span className="account-avatar" aria-hidden="true">
              {initials}
            </span>
            <div>
              <strong>{name || "Moje konto"}</strong>
              <small>Panel kursanta</small>
            </div>
          </div>
          <nav aria-label="Menu konta">
            {menu.map(([label, href, Icon]) => (
              <Link
                key={href}
                href={href}
                aria-current={current === href ? "page" : undefined}
              >
                <Icon size={17} />
                {label}
              </Link>
            ))}
          </nav>
          <form action={signOut}>
            <button type="submit">
              <LogOut size={17} /> Wyloguj się
            </button>
          </form>
        </aside>
        <div className="account-content">
          <header>
            <span className="eyebrow">Moja akademia</span>
            <h1>{title}</h1>
            <p>{intro}</p>
          </header>
          {children}
        </div>
      </div>
    </section>
  );
}
