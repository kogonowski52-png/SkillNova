"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Download,
  FileText,
  Flag,
  List,
  NotebookPen,
  RotateCcw,
} from "lucide-react";
import type { LearningMaterial, LessonKey } from "@/domain/learning";
import {
  addLearningReport,
  saveLearningNote,
  setLearningBookmark,
} from "@/lib/lms/actions";

const PdfReader = dynamic(() => import("./pdf-reader"), {
  ssr: false,
  loading: () => <p role="status">Otwieranie czytnika PDF…</p>,
});

function Notes({
  lesson,
  initial,
  initialRevision,
}: {
  lesson: LessonKey;
  initial: string;
  initialRevision: number;
}) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [conflict, setConflict] = useState<{
    body: string;
    revision: number;
  } | null>(null);
  const dirty = saved !== draft;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function persist(current: string, expected: number) {
    setSaving(true);
    setFailed(false);
    try {
      const result = await saveLearningNote(lesson, current, expected);
      if (result?.status === "conflict") setConflict(result);
      else if (result?.status === "saved") {
        setSaved(result.body);
        setRevision(result.revision);
        setConflict(null);
      } else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  useEffect(() => {
    if (!dirty || saving || failed || conflict) return;
    const timer = window.setTimeout(() => {
      void persist(draft, revision);
    }, 700);
    return () => window.clearTimeout(timer);
    // Each run captures this draft and its revision. In-flight changes are saved in the next run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, draft, revision, saving, failed, conflict]);

  return (
    <>
      <label className="lms-field">
        Prywatna notatka
        <textarea
          rows={7}
          maxLength={12000}
          value={draft}
          placeholder="Zapisz, co chcesz zapamiętać lub wypróbować."
          onChange={(event) => {
            setDraft(event.target.value);
            setFailed(false);
          }}
        />
      </label>
      <p className="lms-note-status" role="status">
        {saving
          ? "Zapisywanie…"
          : failed
            ? "Zapis się nie powiódł. Treść jest nadal w tym polu."
            : conflict
              ? "Ta notatka została zmieniona na innym urządzeniu."
              : dirty
                ? "Oczekuje na zapis"
                : saved
                  ? "Zapisano na koncie"
                  : "Notatka zapisuje się automatycznie."}
      </p>
      {conflict && (
        <div className="lms-feedback">
          <strong>Wersja zapisana na koncie</strong>
          <p className="lms-paragraph">
            {conflict.body || "Notatkę usunięto."}
          </p>
          <div className="lms-action-row">
            <button
              type="button"
              className="lms-button lms-secondary"
              onClick={() => {
                setDraft(conflict.body);
                setSaved(conflict.body);
                setRevision(conflict.revision);
                setConflict(null);
              }}
            >
              Wczytaj zapisaną
            </button>
            <button
              type="button"
              className="lms-button"
              disabled={saving}
              onClick={() => void persist(draft, conflict.revision)}
            >
              Zapisz moją wersję
            </button>
          </div>
        </div>
      )}
      {!conflict && (
        <div className="lms-action-row">
          <button
            type="button"
            className="lms-button lms-secondary"
            disabled={!dirty || saving}
            onClick={() => void persist(draft, revision)}
          >
            Zapisz teraz
          </button>
          {!!draft && (
            <button
              type="button"
              className="lms-button lms-secondary"
              disabled={saving}
              onClick={() => setDraft("")}
            >
              Usuń notatkę
            </button>
          )}
        </div>
      )}
    </>
  );
}

const tabs = [
  ["notes", "Notatki", NotebookPen],
  ["files", "Materiały", FileText],
  ["contents", "Spis treści", List],
  ["marks", "Zakładka", Bookmark],
  ["report", "Zgłoś błąd", Flag],
] as const;

export function LessonTools({
  lesson,
  files,
  note,
  revision,
  marked,
  headings,
}: {
  lesson: LessonKey;
  files: LearningMaterial[];
  note: string;
  revision: number;
  marked: boolean;
  headings: { id: string; title: string }[];
}) {
  const [active, setActive] = useState<(typeof tabs)[number][0]>("notes");
  const [pdf, setPdf] = useState<LearningMaterial | null>(null);
  const pdfDialog = useRef<HTMLDialogElement>(null);
  const pdfTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const current = pdfDialog.current;
    if (pdf && current && !current.open) current.showModal();
    return () => {
      if (current?.open) current.close();
    };
  }, [pdf]);
  function closePdf() {
    setPdf(null);
    requestAnimationFrame(() => pdfTrigger.current?.focus());
  }
  const [bookmark, setBookmark] = useState(marked);
  const [report, setReport] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function updateBookmark() {
    setBusy(true);
    try {
      if (await setLearningBookmark(lesson, !bookmark)) {
        setBookmark(!bookmark);
        setMessage(bookmark ? "Usunięto zakładkę." : "Dodano do zakładek.");
      } else setMessage("Nie udało się zmienić zakładki.");
    } catch {
      setMessage("Nie udało się zmienić zakładki.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="lms-tools" aria-label="Narzędzia lekcji" id="narzedzia">
      <h2>Narzędzia lekcji</h2>
      <div className="lms-tool-nav" role="group" aria-label="Wybierz narzędzie">
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={active === id}
            title={label}
            onClick={() => {
              setActive(id);
              setMessage("");
            }}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="lms-tool-panel" hidden={active !== "notes"}>
        <Notes lesson={lesson} initial={note} initialRevision={revision} />
      </div>
      {active === "files" && (
        <div className="lms-tool-panel">
          <h3>Materiały do pobrania</h3>
          {!files.length && <p>Ta lekcja nie ma dodatkowych plików.</p>}
          <ul className="lms-tool-files">
            {files.map((file) => (
              <li key={file.id}>
                <strong>{file.name}</strong>
                <small>
                  Wersja {file.version} · {Math.ceil(file.bytes / 1024)} kB
                </small>
                {file.description && <p>{file.description}</p>}
                <div className="lms-action-row">
                  {file.mime === "application/pdf" && (
                    <button
                      type="button"
                      className="lms-button lms-secondary"
                      onClick={(event) => {
                        pdfTrigger.current = event.currentTarget;
                        setPdf(file);
                      }}
                    >
                      <FileText size={15} /> Otwórz PDF
                    </button>
                  )}
                  <a className="text-link" href={`/materialy/${file.id}`}>
                    <Download size={15} /> Pobierz
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {active === "contents" && (
        <div className="lms-tool-panel">
          <h3>Spis treści</h3>
          {headings.length ? (
            <ol>
              {headings.map(({ id, title }) => (
                <li key={id}>
                  <a href={`#${id}`}>{title}</a>
                </li>
              ))}
            </ol>
          ) : (
            <p>Przejdź do treści lekcji z poziomu nagłówka.</p>
          )}
        </div>
      )}
      {active === "marks" && (
        <div className="lms-tool-panel">
          <h3>Zakładka lekcji</h3>
          <p>Wróć do tego miejsca z listy zakładek w panelu kursanta.</p>
          <button
            className="lms-button lms-secondary"
            type="button"
            aria-pressed={bookmark}
            disabled={busy}
            onClick={() => void updateBookmark()}
          >
            {bookmark ? <Check size={16} /> : <Bookmark size={16} />}{" "}
            {bookmark ? "Usuń zakładkę" : "Dodaj zakładkę"}
          </button>
        </div>
      )}
      {active === "report" && (
        <form
          className="lms-tool-panel"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            try {
              const accepted = await addLearningReport(lesson, report);
              if (accepted) setReport("");
              setMessage(
                accepted
                  ? "Zgłoszenie zostało zapisane."
                  : "Nie udało się wysłać zgłoszenia. Spróbuj później.",
              );
            } catch {
              setMessage("Nie udało się wysłać zgłoszenia.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="lms-field">
            Na czym polega błąd?
            <textarea
              rows={5}
              value={report}
              minLength={10}
              maxLength={2000}
              required
              onChange={(event) => setReport(event.target.value)}
            />
          </label>
          <button
            className="lms-button"
            disabled={busy || report.trim().length < 10}
          >
            Wyślij zgłoszenie
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="lms-tool-message">
          {message}
        </p>
      )}
      {pdf && (
        <dialog
          ref={pdfDialog}
          className="lms-pdf-dialog"
          aria-label={pdf.name}
          onCancel={(event) => {
            event.preventDefault();
            if (!document.querySelector(".lms-pdf-full")) closePdf();
          }}
        >
          <div className="lms-dialog-heading">
            <h2>{pdf.name}</h2>
            <button
              className="lms-button lms-secondary"
              type="button"
              autoFocus
              onClick={closePdf}
            >
              <RotateCcw size={15} /> Wróć do lekcji
            </button>
          </div>
          <PdfReader url={`/materialy/${pdf.id}?podglad=1`} name={pdf.name} />
          <a className="text-link" href={`/materialy/${pdf.id}`}>
            <Download size={15} /> Pobierz podręcznik
          </a>
        </dialog>
      )}
    </aside>
  );
}
