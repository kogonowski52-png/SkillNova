import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Bookmark, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand";

export function AuthFrame({
  title,
  intro,
  children,
  foot,
}: {
  title: string;
  intro: string;
  children: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <section className="container auth-area">
      <Link href="/kursy" className="text-link auth-back">
        <ArrowLeft size={17} /> Wróć do katalogu
      </Link>
      <div className="auth-layout">
        <aside className="auth-story">
          <div className="auth-story-brand">
            <BrandMark />
            <span>Twoja przestrzeń do nauki</span>
          </div>
          <h2>
            Wiedza, która
            <br />
            otwiera możliwości.
          </h2>
          <ul>
            <li>
              <Bookmark size={20} />
              <span>
                <b>Ulubione na każdym urządzeniu</b>Zapisuj interesujące Cię
                kursy na liście.
              </span>
            </li>
            <li>
              <BookOpen size={20} />
              <span>
                <b>Zacznij od darmowej lekcji</b>Przećwicz pisanie skutecznych
                poleceń dla AI.
              </span>
            </li>
            <li>
              <ShieldCheck size={20} />
              <span>
                <b>Kontrola nad kontem</b>Zarządzaj danymi i zgodami w
                ustawieniach.
              </span>
            </li>
          </ul>
        </aside>
        <div className="auth-card">
          <div className="auth-heading">
            <span className="eyebrow">Konto Kursavio</span>
            <h1>{title}</h1>
            <p>{intro}</p>
          </div>
          {children}
          {foot && <div className="auth-foot">{foot}</div>}
        </div>
      </div>
    </section>
  );
}
