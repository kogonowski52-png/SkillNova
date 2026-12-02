"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  CirclePlay,
  Focus,
  Heart,
  LayoutDashboard,
  ListChecks,
  NotebookPen,
  PanelsTopLeft,
  Route,
  Settings2,
  ShoppingBag,
  WalletCards,
} from "lucide-react";
import { Button } from "./ui/button";

const navigation = [
  [LayoutDashboard, "Pulpit", "pulpit"],
  [BookOpen, "Moje kursy", "kursy"],
  [Route, "Ścieżki zawodowe", "sciezki"],
  [Heart, "Ulubione", "ulubione"],
  [Award, "Certyfikaty", "certyfikaty"],
  [ListChecks, "Wyniki egzaminów", "egzaminy"],
  [NotebookPen, "Notatki", "notatki"],
  [ArrowDownToLine, "Materiały do pobrania", "materialy"],
  [ShoppingBag, "Historia zamówień", "zamowienia"],
  [Settings2, "Ustawienia konta", "ustawienia"],
  [WalletCards, "Abonament", "abonament"],
] as const;
const sample = [
  {
    title: "Zdefiniuj cel",
    text: "Zapisz, jaki wynik chcesz otrzymać. Zamiast prosić „pomóż mi z raportem”, wskaż, że potrzebujesz podsumowania w trzech punktach.",
  },
  {
    title: "Ułóż pierwsze polecenie",
    text: "Do zadania dołącz kontekst i oczekiwany format. Poproś o trzy punkty do agendy spotkania i podaj dostępne tematy oraz limit czasu.",
  },
  {
    title: "Sprawdź trafność odpowiedzi",
    text: "Porównaj każdy punkt z danymi wejściowymi. Jeśli pojawiły się szczegóły, których nie podałeś, poproś o korektę na podstawie dostępnych informacji.",
  },
];

export function StudentDemo() {
  const [selected, setSelected] = useState(1);
  const [tab, setTab] = useState("Lekcja");
  const [done, setDone] = useState<number[]>([0]);
  const [focus, setFocus] = useState(false);
  const [note, setNote] = useState("");
  const [showAnswer, setShowAnswer] = useState(false);
  const [area, setArea] = useState<(typeof navigation)[number][2]>("pulpit");

  function select(index: number) {
    setSelected(index);
    setTab("Lekcja");
    setShowAnswer(false);
  }

  return (
    <div className={`dashboard ${focus ? "is-focused" : ""}`}>
      <nav className="dashboard-nav" aria-label="Przykładowe menu kursanta">
        <strong>Moja akademia</strong>
        {navigation.map(([Icon, name, id]) => (
          <a
            key={id}
            id={id}
            href={`#${id}`}
            aria-current={area === id ? "true" : undefined}
            onClick={() => {
              setArea(id);
              setFocus(false);
            }}
          >
            <Icon size={17} />
            {name}
          </a>
        ))}
      </nav>
      <div className="dashboard-main">
        <div className="dashboard-top">
          <div>
            <span className="eyebrow">Kurs przykładowy</span>
            <h2>
              {area === "pulpit" || area === "kursy"
                ? "Pierwsze polecenie dla AI"
                : navigation.find((item) => item[2] === area)?.[1]}
            </h2>
          </div>
          <Button
            variant="outline"
            aria-pressed={focus}
            onClick={() => {
              setFocus(!focus);
              setArea("pulpit");
            }}
          >
            <Focus size={17} /> {focus ? "Zakończ skupienie" : "Tryb skupienia"}
          </Button>
        </div>
        {area === "pulpit" || area === "kursy" ? (
          <>
            <div className="demo-progress">
              <label htmlFor="demo-progress">
                Przykładowy postęp{" "}
                <span>
                  {done.length}/{sample.length}
                </span>
              </label>
              <progress
                id="demo-progress"
                max={sample.length}
                value={done.length}
              />
            </div>
            <div className="demo-course-layout">
              <aside className="demo-program">
                <strong>Program lekcji</strong>
                {sample.map((lesson, index) => (
                  <button
                    key={lesson.title}
                    type="button"
                    className={selected === index ? "is-current" : ""}
                    onClick={() => select(index)}
                  >
                    {done.includes(index) ? (
                      <Check size={16} />
                    ) : (
                      <CirclePlay size={16} />
                    )}
                    <span>{lesson.title}</span>
                    <ChevronRight size={14} />
                  </button>
                ))}
              </aside>
              <div className="demo-lesson">
                <div
                  className="pill-row"
                  role="group"
                  aria-label="Obszary lekcji"
                >
                  {["Lekcja", "Notatki", "Materiały", "Quiz"].map((item) => (
                    <button
                      key={item}
                      className="pill"
                      aria-pressed={tab === item}
                      onClick={() => setTab(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                {tab === "Lekcja" && (
                  <>
                    <span className="eyebrow">
                      Lekcja {selected + 1} z {sample.length}
                    </span>
                    <h3>{sample[selected].title}</h3>
                    <p>{sample[selected].text}</p>
                    <Button
                      variant="outline"
                      disabled={done.includes(selected)}
                      onClick={() => setDone([...done, selected])}
                    >
                      <Check size={16} />
                      {done.includes(selected)
                        ? "Ukończono w podglądzie"
                        : "Oznacz jako ukończoną"}
                    </Button>
                  </>
                )}
                {tab === "Notatki" && (
                  <label className="demo-note">
                    Notatka w podglądzie
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Zapisz własny wniosek…"
                    />
                    <small>Notatka jest dostępna do odświeżenia strony.</small>
                  </label>
                )}
                {tab === "Materiały" && (
                  <>
                    <h3>Materiały dodatkowe</h3>
                    <p>
                      Zobacz publiczną lekcję i zadanie do samodzielnego
                      wykonania.
                    </p>
                    <Link
                      className="text-link"
                      href="/kursy/pierwsze-polecenie-dla-ai/lekcja"
                    >
                      Otwórz darmową lekcję <ArrowRight size={16} />
                    </Link>
                  </>
                )}
                {tab === "Quiz" && (
                  <>
                    <h3>Sprawdź swoją wiedzę</h3>
                    <p>
                      Co warto określić w poleceniu, oprócz celu i kontekstu?
                    </p>
                    <Button
                      variant="outline"
                      aria-expanded={showAnswer}
                      onClick={() => setShowAnswer(!showAnswer)}
                    >
                      {" "}
                      {showAnswer ? "Ukryj odpowiedź" : "Pokaż odpowiedź"}
                    </Button>
                    {showAnswer && (
                      <p>
                        Określ oczekiwany format, np. listę punktów albo tabelę
                        z konkretnymi kolumnami.
                      </p>
                    )}
                  </>
                )}
                <div className="demo-controls">
                  <Button
                    variant="ghost"
                    disabled={selected === 0}
                    onClick={() => select(selected - 1)}
                  >
                    <ArrowLeft size={16} /> Poprzednia
                  </Button>
                  <Button
                    disabled={selected === sample.length - 1}
                    onClick={() => select(selected + 1)}
                  >
                    Następna <ArrowRight size={16} />
                  </Button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="empty-state dashboard-empty">
            <PanelsTopLeft size={28} />
            <h3>Podgląd sekcji</h3>
            <p>
              Dane pojawią się tutaj po uruchomieniu kont kursantów i
              odpowiednich usług.
            </p>
            <Button variant="outline" onClick={() => setArea("pulpit")}>
              Wróć do pulpitu
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
