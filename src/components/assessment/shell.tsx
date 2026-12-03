"use client";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, Moon, Sun } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
const key = "kursavio-assessment-dark";
function subscribe(update: () => void) {
  window.addEventListener("kursavio-assessment-theme", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("kursavio-assessment-theme", update);
    window.removeEventListener("storage", update);
  };
}
function theme() {
  try {
    return localStorage.getItem(key) === "dark";
  } catch {
    return false;
  }
}
export function ExamShell({
  children,
  back = "/panel/egzaminy",
  title,
}: {
  children: ReactNode;
  back?: string;
  title: string;
}) {
  const stored = useSyncExternalStore(subscribe, theme, () => false);
  const [fallback, setFallback] = useState<boolean | null>(null);
  const dark = fallback ?? stored;
  return (
    <div className={`exam-shell ${dark ? "exam-dark" : ""}`}>
      <a className="skip-link" href="#tresc-egzaminu">
        Przejdź do treści
      </a>
      <header className="exam-topbar">
        <Link
          className="exam-brand"
          href="/panel"
          aria-label="Kursavio · panel kursanta"
        >
          <Image src="/brand/mark.svg" width={34} height={34} alt="" />
          <strong>Kursavio</strong>
        </Link>
        <Link href={back} className="exam-back">
          <ChevronLeft size={18} /> <span>Powrót do nauki</span>
        </Link>
        <span className="exam-top-title">{title}</span>
        <button
          type="button"
          className="exam-icon"
          aria-label="Tryb ciemny"
          aria-pressed={dark}
          onClick={() => {
            try {
              localStorage.setItem(key, dark ? "light" : "dark");
              window.dispatchEvent(new Event("kursavio-assessment-theme"));
            } catch {
              setFallback(!dark);
            }
          }}
        >
          {dark ? <Sun size={21} /> : <Moon size={21} />}
        </button>
      </header>
      <main id="tresc-egzaminu" className="exam-main">
        {children}
      </main>
    </div>
  );
}
