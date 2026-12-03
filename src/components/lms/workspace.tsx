"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheckBig,
  Focus,
  Menu,
  Moon,
  Sun,
  Wrench,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { progressPercent, type LessonKey } from "@/domain/learning";
import { recordLearning } from "@/lib/lms/actions";
import { signOut } from "@/lib/auth/actions";

function subscribe(update: () => void) {
  window.addEventListener("kursavio-learning-theme", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("kursavio-learning-theme", update);
    window.removeEventListener("storage", update);
  };
}
function darkMode() {
  try {
    return localStorage.getItem("kursavio-learning-theme") === "dark";
  } catch {
    return false;
  }
}

export function Workspace({
  title,
  name,
  done,
  total,
  sidebar,
  children,
  tools,
}: {
  title: string;
  name: string;
  done: number;
  total: number;
  sidebar: ReactNode;
  children: ReactNode;
  tools: ReactNode;
}) {
  const dark = useSyncExternalStore(subscribe, darkMode, () => false);
  const [themeFallback, setThemeFallback] = useState<boolean | null>(null);
  const useDark = themeFallback ?? dark;
  const [focus, setFocus] = useState(false);
  const [menu, setMenu] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const current = dialog.current;
    if (menu && current && !current.open) current.showModal();
    if (!menu && current?.open) {
      current.close();
      menuButton.current?.focus();
    }
  }, [menu]);
  useEffect(() => {
    const exit = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector("dialog[open]")
      )
        setFocus(false);
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, []);
  const percent = progressPercent(done, total);
  return (
    <div
      className={`lms-workspace ${useDark ? "lms-dark" : ""} ${focus ? "lms-focus" : ""}`}
    >
      <a className="skip-link" href="#tresc-lekcji">
        Przejdź do treści lekcji
      </a>
      <header className="lms-header">
        <Link
          href="/panel"
          className="lms-brand"
          aria-label="Kursavio · panel kursanta"
        >
          {/* The existing mark is a local, fixed-size brand asset. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.svg" alt="" width={33} height={33} />
          <strong>Kursavio</strong>
        </Link>
        <Link href="/panel/kursy" className="lms-back">
          <ChevronLeft size={17} /> Moje kursy
        </Link>
        <span className="lms-header-course">{title}</span>
        <div className="lms-header-meter" aria-label="Postęp kursu">
          <progress
            value={done}
            max={Math.max(total, 1)}
            aria-label="Ukończone lekcje"
          />
          <strong>{percent}%</strong>
        </div>
        <div className="lms-header-actions">
          <button
            type="button"
            className="lms-icon-button lms-menu-button"
            onClick={() => setMenu(true)}
            ref={menuButton}
            aria-label="Otwórz program kursu"
          >
            <Menu size={21} />
          </button>
          <a
            href="#narzedzia"
            className="lms-icon-button lms-tools-link"
            aria-label="Przejdź do narzędzi lekcji"
            onClick={() => setFocus(false)}
          >
            <Wrench size={19} />
          </a>
          <button
            type="button"
            className="lms-icon-button"
            aria-label="Tryb skupienia"
            title="Tryb skupienia"
            aria-pressed={focus}
            onClick={() => setFocus(!focus)}
          >
            <Focus size={20} />
          </button>
          <button
            type="button"
            className="lms-icon-button"
            aria-label="Tryb ciemny"
            title="Tryb ciemny"
            aria-pressed={useDark}
            onClick={() => {
              try {
                localStorage.setItem(
                  "kursavio-learning-theme",
                  useDark ? "light" : "dark",
                );
                window.dispatchEvent(new Event("kursavio-learning-theme"));
              } catch {
                setThemeFallback(!useDark);
              }
            }}
          >
            {useDark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <details className="lms-user">
            <summary aria-label="Menu użytkownika">
              <span>
                {name.trim().slice(0, 1).toLocaleUpperCase("pl") || "K"}
              </span>
              <ChevronDown size={14} />
            </summary>
            <div>
              <Link href="/panel">Panel kursanta</Link>
              <Link href="/panel/ustawienia">Ustawienia konta</Link>
              <form action={signOut}>
                <button>Wyloguj się</button>
              </form>
            </div>
          </details>
        </div>
      </header>
      <div className="lms-columns">
        <aside className="lms-sidebar" aria-label="Program kursu">
          {sidebar}
        </aside>
        <main className="lms-main" id="tresc-lekcji">
          {children}
        </main>
        {tools}
      </div>
      <dialog
        className="lms-drawer"
        ref={dialog}
        aria-label="Program kursu"
        onCancel={(event) => {
          event.preventDefault();
          setMenu(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setMenu(false);
        }}
      >
        <div>
          <div className="lms-dialog-heading">
            <strong>
              <BookOpen size={19} /> Program kursu
            </strong>
            <button
              type="button"
              className="lms-icon-button"
              onClick={() => setMenu(false)}
              aria-label="Zamknij program kursu"
            >
              <X size={21} />
            </button>
          </div>
          {menu && (
            <div
              onClick={(event) => {
                if (
                  event.target instanceof Element &&
                  event.target.closest("a")
                )
                  setMenu(false);
              }}
            >
              {sidebar}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}

export function LessonCompletion({
  lesson,
  complete,
  previous,
  next,
}: {
  lesson: LessonKey;
  complete: boolean;
  previous: { href: string; title: string } | null;
  next: { href: string; title: string } | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const { target, edition, section, item } = lesson;
  useEffect(() => {
    void recordLearning({ target, edition, section, item }, "open").catch(
      () => undefined,
    );
  }, [target, edition, section, item]);
  return (
    <section className="lms-completion" aria-label="Ukończenie i nawigacja">
      <div className="lms-completion-state">
        <div>
          <CircleCheckBig size={23} />
          <div>
            <h2>{complete ? "Lekcja ukończona" : "Gotowe na kolejny krok?"}</h2>
            <p>
              {complete
                ? "Ukończenie zostało zapisane na Twoim koncie."
                : "Oznacz lekcję jako ukończoną po przepracowaniu materiału."}
            </p>
          </div>
        </div>
        <button
          className={`lms-button ${complete ? "lms-secondary" : ""}`}
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              try {
                const result = await recordLearning(
                  lesson,
                  complete ? "undo" : "complete",
                );
                if (result) {
                  setMessage(
                    complete ? "Cofnięto ukończenie." : "Zapisano ukończenie.",
                  );
                  router.refresh();
                } else
                  setMessage(
                    "Nie udało się zapisać. Sprawdź dostęp do lekcji.",
                  );
              } catch {
                setMessage("Nie udało się połączyć. Spróbuj ponownie.");
              }
            })
          }
        >
          {complete ? (
            "Cofnij ukończenie"
          ) : (
            <>
              <Check size={17} /> Ukończ lekcję
            </>
          )}
        </button>
      </div>
      <p role="status">{message}</p>
      <nav className="lms-lesson-nav" aria-label="Kolejne lekcje">
        {previous && (
          <Link href={previous.href} prefetch={false}>
            <ChevronLeft size={19} />
            <span>
              <small>Poprzednia lekcja</small>
              {previous.title}
            </span>
          </Link>
        )}
        {next && (
          <Link href={next.href} prefetch={false}>
            <span>
              <small>Następna lekcja</small>
              {next.title}
            </span>
            <ChevronRight size={19} />
          </Link>
        )}
      </nav>
    </section>
  );
}
