"use client";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileDown,
  FileUp,
  History,
  Maximize2,
  Minimize2,
  Monitor,
  Plus,
  Redo2,
  Save,
  Search,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Drawer, Field, Hidden, Status } from "@/components/admin/forms";
import { LessonBlocks } from "@/components/lms/blocks";
import {
  blockKeys,
  blockTypes,
  lessonTemplates,
  newBlock,
  validateDocument,
  type BlockType,
  type EditableBlock,
} from "@/domain/studio/blocks";
import type { LearningMaterial, LessonContent } from "@/domain/learning";
import {
  loadStudioRevision,
  saveStudioLesson,
  studioForm,
  type StudioState,
} from "@/lib/studio/actions";
import { BlockFields } from "./block-fields";

type Draft = {
  title: string;
  minutes: number;
  required: boolean;
  format: string;
  goals: string;
  blocks: EditableBlock[];
};
type LessonLink = { title: string; href: string | null; ready: boolean };
type History = { revision: number; date: string };
type Note = {
  id: string;
  block: number;
  revision: number;
  body: string;
  status: string;
};
type Props = {
  course: string;
  version: string;
  slug: string;
  initial: Draft;
  revision: number;
  locked: boolean;
  materials: LearningMaterial[];
  units: { title: string; lessons: LessonLink[] }[];
  history: History[];
  notes: Note[];
  mayReview: boolean;
  courseTitle: string;
};
type View = "desktop" | "tablet" | "phone";
const typeLabels = { desktop: "Komputer", tablet: "Tablet", phone: "Telefon" };
const move = <T,>(entries: T[], from: number, to: number) => {
  const items = [...entries];
  const [entry] = items.splice(from, 1);
  items.splice(to, 0, entry);
  return items;
};
export function StudioForm({
  mode,
  children,
  label = "Zapisz",
  layout = "grid",
}: {
  mode: Parameters<typeof studioForm>[0];
  children: React.ReactNode;
  label?: string;
  layout?: "grid" | "stack";
}) {
  const [state, action, pending] = useActionState(
    studioForm.bind(null, mode),
    {},
  );
  return (
    <form className={"adm-form adm-form-" + layout} action={action}>
      {children}
      <div className="adm-form-end">
        <button className="adm-button adm-secondary" disabled={pending}>
          {pending ? "Zapisuję…" : label}
        </button>
        <Status state={state} />
      </div>
    </form>
  );
}
export function LessonEditor(props: Props) {
  const {
    course,
    version,
    slug,
    initial,
    locked,
    materials,
    units,
    notes,
    mayReview,
    courseTitle,
  } = props;
  const [state, setState] = useState({
    past: [] as Draft[],
    draft: initial,
    future: [] as Draft[],
  });
  const [revision, setRevision] = useState(props.revision);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [active, setActive] = useState(0);
  const [feedback, setFeedback] = useState<StudioState>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Szkic gotowy do pracy");
  const [preview, setPreview] = useState(false);
  const [view, setView] = useState<View>("desktop");
  const [focus, setFocus] = useState(false);
  const [search, setSearch] = useState("");
  const [blockSearch, setBlockSearch] = useState("");
  const [localHistory, setLocalHistory] = useState(props.history);
  const [comparison, setComparison] = useState<LessonContent | null>(null);
  const [importProblem, setImportProblem] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const pendingRef = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const draft = state.draft;
  const serial = JSON.stringify(draft);
  const dirty = serial !== saved;
  const checked = validateDocument({
    version: 1,
    goals: draft.goals
      .split(/\r?\n/)
      .map((text) => text.trim())
      .filter(Boolean),
    blocks: draft.blocks,
  });
  const valid = checked.data;
  const scoped = { course, version, lesson: slug };
  const edit = (change: (previous: Draft) => Draft) => {
    if (locked) return;
    setFeedback((previous) => (previous.conflict ? previous : {}));
    setState(({ past, draft }) => ({
      past: [...past.slice(-39), draft],
      draft: change(draft),
      future: [],
    }));
  };
  const save = useCallback(
    async (manual = false) => {
      if (locked || pendingRef.current || !dirty) return;
      const content = validateDocument({
        version: 1,
        goals: draft.goals
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean),
        blocks: draft.blocks,
      });
      if (!content.data) {
        if (manual) setFeedback({ error: content.error });
        return;
      }
      pendingRef.current = true;
      setBusy(true);
      setFeedback({});
      try {
        const response = await saveStudioLesson({
          course,
          version,
          lesson: slug,
          revision,
          title: draft.title,
          minutes: draft.minutes,
          required: draft.required,
          format: draft.format,
          content: content.data,
        });
        if (typeof response.revision === "number") {
          const value = response.revision;
          setRevision(value);
          setSaved(serial);
          setStatus("Zapisano rewizję " + value);
          setLocalHistory((previous) =>
            [
              {
                revision: value,
                date: new Intl.DateTimeFormat("pl-PL", {
                  timeStyle: "short",
                }).format(new Date()),
              },
              ...previous,
            ].slice(0, 40),
          );
        } else setFeedback(response);
      } catch {
        setFeedback({
          error:
            "Połączenie zostało przerwane. Zmiany pozostają w tej karcie. Ponów zapis po odzyskaniu połączenia.",
        });
      } finally {
        pendingRef.current = false;
        setBusy(false);
      }
    },
    [course, version, slug, revision, draft, dirty, serial, locked],
  );
  useEffect(() => {
    if (
      locked ||
      !dirty ||
      busy ||
      feedback.error ||
      !valid ||
      draft.title.trim().length < 2
    )
      return;
    const timeout = setTimeout(() => void save(), 1050);
    return () => clearTimeout(timeout);
  }, [dirty, busy, feedback.error, valid, locked, save, draft.title]);
  useEffect(() => {
    if (!dirty || locked) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, locked]);
  const reorder = (from: number, to: number) => {
    if (to < 0 || to >= draft.blocks.length || from === to || locked) return;
    edit((previous) => ({
      ...previous,
      blocks: move(previous.blocks, from, to),
    }));
    setActive(to);
  };
  const choose = (type: BlockType) => {
    if (draft.blocks.length >= 120) return;
    edit((previous) => ({
      ...previous,
      blocks: [...previous.blocks, newBlock(type)],
    }));
    setActive(draft.blocks.length);
    dialog.current?.close();
  };
  const saveJson = () => {
    if (!valid) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(valid, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = slug + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  return (
    <div
      className={"studio-editor" + (focus ? " studio-focus" : "")}
      data-preview={preview || undefined}
    >
      <header className="studio-editor-bar">
        <div>
          <small>
            {courseTitle} · {version}
          </small>
          <strong>{draft.title}</strong>
          <span role="status">
            {busy ? "Zapisuję…" : dirty ? "Zmiany oczekują na zapis" : status}
          </span>
        </div>
        <div className="adm-inline">
          <button
            type="button"
            className="adm-icon adm-outline"
            aria-label="Cofnij"
            disabled={locked || !state.past.length}
            onClick={() =>
              setState(({ past, draft, future }) => ({
                past: past.slice(0, -1),
                draft: past.at(-1) ?? draft,
                future: [draft, ...future],
              }))
            }
          >
            <Undo2 size={17} />
          </button>
          <button
            type="button"
            className="adm-icon adm-outline"
            aria-label="Ponów"
            disabled={locked || !state.future.length}
            onClick={() =>
              setState(({ past, draft, future }) => ({
                past: [...past, draft],
                draft: future[0] ?? draft,
                future: future.slice(1),
              }))
            }
          >
            <Redo2 size={17} />
          </button>
          <button
            type="button"
            className="adm-icon adm-outline"
            aria-label={focus ? "Opuść tryb skupienia" : "Tryb skupienia"}
            onClick={() => setFocus(!focus)}
          >
            {focus ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          <button
            type="button"
            className="adm-button adm-secondary"
            onClick={() => setPreview(!preview)}
          >
            <BookOpen size={16} /> {preview ? "Edytuj" : "Podgląd"}
          </button>
          {!locked && (
            <button
              type="button"
              className="adm-button"
              disabled={busy || !dirty || feedback.conflict}
              onClick={() => void save(true)}
            >
              <Save size={16} /> Zapisz
            </button>
          )}
        </div>
      </header>
      {locked && (
        <p className="adm-message adm-info">
          To wydanie jest opublikowane. Do edycji przygotuj nową wersję kursu.
        </p>
      )}
      {feedback.error && (
        <div className="studio-notice">
          <Status state={feedback} />
          {feedback.conflict && (
            <button
              className="adm-button adm-secondary"
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Aktualna treść z serwera zastąpi zmiany w tej karcie. Wczytać?",
                  )
                )
                  location.reload();
              }}
            >
              Wczytaj aktualną rewizję
            </button>
          )}
        </div>
      )}
      <div className="studio-editor-grid">
        <aside className="studio-index">
          <h2>Program kursu</h2>
          <Link
            className="adm-text-link"
            href={
              "/administracja/studio/" + course + "/program?wersja=" + version
            }
          >
            Edytuj program
          </Link>
          <label className="adm-filter-search">
            <Search size={16} />
            <input
              aria-label="Szukaj lekcji"
              placeholder="Szukaj lekcji"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {units.map((unit, index) => (
            <details key={index} open>
              <summary>{unit.title}</summary>
              {unit.lessons
                .filter((lesson) =>
                  lesson.title
                    .toLocaleLowerCase("pl")
                    .includes(search.toLocaleLowerCase("pl")),
                )
                .map((lesson, n) =>
                  lesson.href ? (
                    <Link
                      key={n}
                      href={lesson.href}
                      onClick={(event) => {
                        if (
                          dirty &&
                          !window.confirm(
                            "Przejść do innej lekcji mimo niezapisanych zmian?",
                          )
                        )
                          event.preventDefault();
                      }}
                      aria-current={
                        lesson.href.includes("/lekcje/" + slug + "?")
                          ? "page"
                          : undefined
                      }
                    >
                      {lesson.ready ? <Check size={14} /> : <i />}
                      {lesson.title}
                    </Link>
                  ) : (
                    <span key={n}>{lesson.title}</span>
                  ),
                )}
            </details>
          ))}
        </aside>
        <div
          className="studio-canvas"
          role="region"
          aria-label={preview ? "Podgląd dokumentu" : "Edytor dokumentu"}
        >
          {preview ? (
            <>
              <div
                className="studio-preview-switch"
                aria-label="Szerokość podglądu"
              >
                {(
                  [
                    ["desktop", Monitor],
                    ["tablet", Tablet],
                    ["phone", Smartphone],
                  ] as const
                ).map(([id, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    className="adm-button adm-secondary"
                    aria-pressed={view === id}
                    onClick={() => setView(id)}
                  >
                    <Icon size={16} />
                    {typeLabels[id]}
                  </button>
                ))}
              </div>
              <article className="studio-preview lms-article" data-view={view}>
                <header>
                  <span>Lekcja · {course}</span>
                  <h2>{draft.title}</h2>
                </header>
                {valid ? (
                  <>
                    <ul>
                      {valid.goals.map((goal, index) => (
                        <li key={index}>{goal}</li>
                      ))}
                    </ul>
                    <LessonBlocks
                      blocks={valid.blocks}
                      materials={materials}
                      studio
                    />
                  </>
                ) : (
                  <p className="adm-message adm-error">{checked.error}</p>
                )}
              </article>
            </>
          ) : (
            <>
              <div className="studio-document-head">
                <small>Lekcja · {version}</small>
                <label>
                  <span className="sr-only">Tytuł lekcji</span>
                  <input
                    aria-label="Tytuł lekcji"
                    value={draft.title}
                    maxLength={180}
                    readOnly={locked}
                    onChange={(e) =>
                      edit((value) => ({ ...value, title: e.target.value }))
                    }
                  />
                </label>
                <label className="adm-field">
                  <span>Cele lekcji</span>
                  <textarea
                    rows={2}
                    placeholder="Jeden mierzalny cel w wierszu"
                    value={draft.goals}
                    readOnly={locked}
                    onChange={(e) =>
                      edit((value) => ({ ...value, goals: e.target.value }))
                    }
                  />
                </label>
              </div>
              {draft.blocks.map((block, index) => (
                <section
                  className="studio-block"
                  key={index}
                  data-selected={active === index}
                  onDragOver={(event) => {
                    if (!locked) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragging !== null) reorder(dragging, index);
                    setDragging(null);
                  }}
                >
                  <header>
                    <button
                      type="button"
                      draggable={!locked}
                      className="studio-block-label"
                      onDragStart={() => setDragging(index)}
                      onDragEnd={() => setDragging(null)}
                      aria-expanded={active === index}
                      onClick={() => setActive(index)}
                    >
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      {blockTypes[block.type][0]}
                    </button>
                    {!locked && (
                      <div className="adm-inline">
                        <button
                          type="button"
                          className="adm-icon"
                          aria-label="Przesuń blok wyżej"
                          disabled={index === 0}
                          onClick={() => reorder(index, index - 1)}
                        >
                          <ChevronUp size={16} />
                        </button>
                        <button
                          type="button"
                          className="adm-icon"
                          aria-label="Przesuń blok niżej"
                          disabled={index === draft.blocks.length - 1}
                          onClick={() => reorder(index, index + 1)}
                        >
                          <ChevronDown size={16} />
                        </button>
                        <button
                          type="button"
                          className="adm-icon"
                          aria-label="Powiel blok"
                          disabled={draft.blocks.length >= 120}
                          onClick={() => {
                            edit((prev) => ({
                              ...prev,
                              blocks: [
                                ...prev.blocks.slice(0, index + 1),
                                structuredClone(block),
                                ...prev.blocks.slice(index + 1),
                              ],
                            }));
                            setActive(index + 1);
                          }}
                        >
                          <Copy size={15} />
                        </button>
                        <button
                          type="button"
                          className="adm-icon"
                          aria-label="Usuń blok"
                          onClick={() => {
                            edit((prev) => ({
                              ...prev,
                              blocks: prev.blocks.filter((_, i) => i !== index),
                            }));
                            setActive(Math.max(0, index - 1));
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </header>
                  {active === index && !locked ? (
                    <BlockFields
                      block={block}
                      materials={materials}
                      change={(next) =>
                        edit((prev) => ({
                          ...prev,
                          blocks: prev.blocks.map((item, i) =>
                            i === index ? next : item,
                          ),
                        }))
                      }
                    />
                  ) : (
                    <p className="studio-block-summary">
                      {String(
                        block.text ||
                          block.title ||
                          block.caption ||
                          block.term ||
                          block.front ||
                          "",
                      ).slice(0, 160) ||
                        "Otwórz blok, aby zobaczyć jego zawartość."}
                    </p>
                  )}
                </section>
              ))}
              {!locked && (
                <button
                  type="button"
                  className="studio-add"
                  onClick={() => {
                    setBlockSearch("");
                    dialog.current?.showModal();
                  }}
                >
                  <Plus size={19} /> Dodaj blok
                </button>
              )}
              {!draft.blocks.length && !locked && (
                <p className="adm-meta">
                  Dodaj pierwszy blok lub wstaw strukturę z szablonu.
                </p>
              )}
            </>
          )}
        </div>
        <aside className="studio-inspector">
          <section>
            <h2>Ustawienia lekcji</h2>
            <label className="adm-field">
              <span>Czas w minutach</span>
              <input
                type="number"
                min={1}
                max={600}
                value={draft.minutes}
                readOnly={locked}
                onChange={(e) =>
                  edit((value) => ({
                    ...value,
                    minutes: Number(e.target.value),
                  }))
                }
              />
            </label>
            <label className="adm-field">
              <span>Format</span>
              <select
                value={draft.format}
                disabled={locked}
                onChange={(e) =>
                  edit((value) => ({ ...value, format: e.target.value }))
                }
              >
                <option value="reading">Czytanie</option>
                <option value="practice">Praktyka</option>
                <option value="audio">Audio</option>
                <option value="video">Wideo</option>
              </select>
            </label>
            <label className="adm-check">
              <input
                type="checkbox"
                checked={draft.required}
                disabled={locked}
                onChange={(e) =>
                  edit((value) => ({ ...value, required: e.target.checked }))
                }
              />{" "}
              Wymagana do ukończenia
            </label>
          </section>
          <section>
            <h2>Walidacja</h2>
            <p>{draft.blocks.length} / 120 bloków</p>
            <p className={valid ? "adm-good" : "adm-bad"}>
              {valid ? "Dokument zgodny ze schematem LMS." : checked.error}
            </p>
          </section>
          <section>
            <h2>Materiały</h2>
            {materials.map((item) => (
              <Link
                className="adm-text-link"
                href={"/administracja/materialy/pobierz/" + item.id}
                key={item.id}
              >
                {item.name}
              </Link>
            ))}
            <Link
              className="adm-text-link"
              href={
                "/administracja/studio/" +
                course +
                "/materialy?wersja=" +
                version
              }
            >
              Biblioteka kursu
            </Link>
          </section>
          <section>
            <h2>Dane lekcji</h2>
            <div className="adm-inline">
              <button
                type="button"
                className="adm-button adm-secondary"
                disabled={!valid}
                onClick={saveJson}
              >
                <FileDown size={15} /> Eksport
              </button>
              {!locked && (
                <button
                  type="button"
                  className="adm-button adm-secondary"
                  onClick={() => file.current?.click()}
                >
                  <FileUp size={15} /> Import JSON
                </button>
              )}
            </div>
            {importProblem && <p role="alert">{importProblem}</p>}
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={async (event) => {
                const target = event.currentTarget;
                const picked = target.files?.[0];
                target.value = "";
                if (!picked) return;
                try {
                  if (picked.size > 300000) throw new Error();
                  const result = validateDocument(
                    JSON.parse(await picked.text()),
                  );
                  if (!result.data) {
                    setImportProblem(result.error);
                    return;
                  }
                  const content = result.data;
                  edit((prev) => ({
                    ...prev,
                    goals: content.goals.join("\n"),
                    blocks: content.blocks,
                  }));
                  setImportProblem("");
                  setActive(0);
                } catch {
                  setImportProblem(
                    "Plik nie jest poprawnym dokumentem lekcji.",
                  );
                }
              }}
            />
            {!locked && (
              <Drawer title="Wstaw strukturę lekcji" button="Szablony lekcji">
                <div className="adm-stack">
                  {lessonTemplates.map(([id, label, types]) => (
                    <button
                      type="button"
                      className="adm-button adm-secondary"
                      key={id}
                      disabled={draft.blocks.length + types.length > 120}
                      onClick={() =>
                        edit((prev) => ({
                          ...prev,
                          blocks: [...prev.blocks, ...types.map(newBlock)],
                        }))
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Drawer>
            )}
          </section>
          <section>
            <h2>
              <History size={16} /> Historia
            </h2>
            <Drawer title="Historia treści lekcji" button="Porównaj rewizje">
              <div className="adm-stack">
                {localHistory.length ? (
                  localHistory.map((entry) => (
                    <div className="studio-history" key={entry.revision}>
                      <div>
                        <b>Rewizja {entry.revision}</b>
                        <small>{entry.date}</small>
                      </div>
                      <button
                        type="button"
                        className="adm-button adm-secondary"
                        onClick={async () => {
                          const result = await loadStudioRevision({
                            ...scoped,
                            revision: entry.revision,
                          });
                          setComparison(result);
                        }}
                      >
                        Porównaj
                      </button>
                      {!locked && !dirty && entry.revision !== revision && (
                        <RestoreButton
                          values={{
                            ...scoped,
                            revision,
                            restore: entry.revision,
                          }}
                          refresh={() => location.reload()}
                        />
                      )}
                    </div>
                  ))
                ) : (
                  <p>Historia pojawi się po pierwszym zapisie.</p>
                )}
                {comparison && (
                  <div className="adm-stack">
                    <p>Porównanie z aktualną wersją</p>
                    <ul>
                      {Array.from(
                        {
                          length: Math.max(
                            comparison.blocks.length,
                            draft.blocks.length,
                          ),
                        },
                        (_, i) => i,
                      )
                        .filter(
                          (i) =>
                            JSON.stringify(comparison.blocks[i]) !==
                            JSON.stringify(draft.blocks[i]),
                        )
                        .map((i) => (
                          <li key={i}>
                            Blok {i + 1}:{" "}
                            {comparison.blocks[i]
                              ? blockTypes[comparison.blocks[i].type][0]
                              : "brak"}{" "}
                            →{" "}
                            {draft.blocks[i]
                              ? blockTypes[draft.blocks[i].type][0]
                              : "brak"}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>
            </Drawer>
          </section>
          <section>
            <h2>Uwagi recenzenta</h2>
            {notes.map((note) => (
              <div className="adm-thread" key={note.id}>
                <small>
                  Blok {note.block || "ogólny"} · rewizja {note.revision} ·{" "}
                  {note.status === "open" ? "otwarta" : "rozwiązana"}
                </small>
                <p>{note.body}</p>
                {mayReview && !locked && note.status === "open" && (
                  <StudioForm mode="resolve" label="Oznacz jako rozwiązane">
                    <Hidden values={{ ...scoped, id: note.id }} />
                  </StudioForm>
                )}
              </div>
            ))}
            {mayReview && !locked && !dirty && (
              <StudioForm mode="note" label="Dodaj uwagę" layout="stack">
                <Hidden
                  values={{
                    ...scoped,
                    revision,
                    block: draft.blocks.length ? active + 1 : 0,
                  }}
                />
                <Field
                  label="Uwaga do wybranego bloku"
                  name="body"
                  required
                  maxLength={4000}
                />
              </StudioForm>
            )}
            <button
              type="button"
              className="adm-button adm-secondary"
              onClick={() => router.refresh()}
              disabled={dirty}
            >
              Odśwież uwagi
            </button>
          </section>
        </aside>
      </div>
      <dialog
        ref={dialog}
        className="studio-block-menu"
        aria-label="Menu bloków"
      >
        <header>
          <div>
            <h2>Wstaw blok</h2>
            <p>{blockKeys.length} typy treści</p>
          </div>
          <button
            type="button"
            className="adm-icon"
            aria-label="Zamknij menu bloków"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <label className="adm-filter-search">
          <Search size={16} />
          <input
            aria-label="Szukaj typu bloku"
            placeholder="Szukaj typu bloku"
            value={blockSearch}
            onChange={(e) => setBlockSearch(e.target.value)}
          />
        </label>
        <div className="studio-block-grid">
          {blockKeys
            .filter((type) =>
              blockTypes[type]
                .join(" ")
                .toLocaleLowerCase("pl")
                .includes(blockSearch.toLocaleLowerCase("pl")),
            )
            .map((type) => (
              <button
                type="button"
                key={type}
                onClick={() => choose(type)}
                className="studio-block-option"
              >
                <span>{blockTypes[type][1]}</span>
                <b>{blockTypes[type][0]}</b>
                <Plus size={15} />
              </button>
            ))}
        </div>
      </dialog>
    </div>
  );
}
function RestoreButton({
  values,
  refresh,
}: {
  values: Record<string, string | number>;
  refresh: () => void;
}) {
  const [result, action, pending] = useActionState(
    studioForm.bind(null, "restore"),
    {},
  );
  return (
    <form action={action}>
      <Hidden values={values} />
      <button
        type="submit"
        className="adm-button adm-secondary"
        disabled={pending}
      >
        Przywróć jako nową rewizję
      </button>
      <Status state={result} />
      {result.notice && (
        <button type="button" className="adm-button" onClick={refresh}>
          Wczytaj przywróconą treść
        </button>
      )}
    </form>
  );
}
