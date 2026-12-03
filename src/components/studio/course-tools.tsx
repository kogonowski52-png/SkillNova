"use client";
import { useActionState, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  GripVertical,
} from "lucide-react";
import { Hidden, Status, type Option } from "@/components/admin/forms";
import { courseTemplates } from "@/domain/studio/blocks";
import {
  createStudioCourse,
  moveStudioOrder,
  type StudioState,
} from "@/lib/studio/actions";

export function ProgramOrder({
  course,
  version,
  revision,
  module,
  items,
}: {
  course: string;
  version: string;
  revision: number;
  module?: number;
  items: { id: number; label: string }[];
}) {
  const [values, setValues] = useState(items);
  const [drag, setDrag] = useState<number | null>(null);
  const [state, setState] = useState<StudioState>({});
  const [pending, setPending] = useState(false);
  const [savedRevision, setRevision] = useState(revision);
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= values.length) return;
    const updated = [...values];
    const [entry] = updated.splice(from, 1);
    updated.splice(to, 0, entry);
    setValues(updated);
  };
  return (
    <div className="adm-stack">
      <ol className="studio-order-list">
        {values.map(({ id, label }, i) => (
          <li
            key={id}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (drag !== null) move(drag, i);
              setDrag(null);
            }}
          >
            <span
              draggable
              onDragStart={() => setDrag(i)}
              onDragEnd={() => setDrag(null)}
            >
              <GripVertical size={17} />
            </span>
            <b>{label}</b>
            <button
              className="adm-icon"
              type="button"
              aria-label={"Przesuń wyżej: " + label}
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp size={15} />
            </button>
            <button
              className="adm-icon"
              type="button"
              aria-label={"Przesuń niżej: " + label}
              disabled={i === values.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown size={15} />
            </button>
          </li>
        ))}
      </ol>
      <div>
        <button
          className="adm-button adm-secondary"
          type="button"
          disabled={pending || !values.length || state.conflict}
          onClick={async () => {
            setPending(true);
            try {
              const response = await moveStudioOrder({
                course,
                version,
                revision: savedRevision,
                module,
                order: values.map((entry) => entry.id),
              });
              setState(response);
              if (typeof response.revision === "number")
                setRevision(response.revision);
            } catch {
              setState({
                error: "Kolejności nie zapisano. Sprawdź połączenie.",
              });
            } finally {
              setPending(false);
            }
          }}
        >
          {pending ? "Zapisuję…" : "Zapisz kolejność"}
        </button>
      </div>
      <Status state={state} />
    </div>
  );
}

const steps = [
  "Podstawy",
  "Kategoria i poziom",
  "Odbiorcy",
  "Cele",
  "Wymagania",
  "Program",
  "Moduły",
  "Lekcje",
  "Materiały",
  "Quizy",
  "Egzamin",
  "Podręcznik",
  "Certyfikat",
  "Oferta i SEO",
  "Jakość",
];
const fields = [
  ["title", "Nazwa kursu"],
  ["slug", "Stabilny adres (slug)"],
  ["summary", "Opis skrócony"],
  ["description", "Opis kursu"],
  ["audience", "Grupa docelowa"],
  ["goals", "Cele edukacyjne"],
  ["prerequisites", "Wymagania wstępne"],
  ["template", "Szablon programu"],
  ["modules", "Nazwy modułów"],
  ["minutes", "Szacowany czas (min)"],
  ["formats", "Materiały planowane"],
  ["seo_title", "Tytuł SEO"],
  ["seo_description", "Opis SEO"],
  ["cover", "Identyfikator istniejącej okładki"],
] as const;
const fieldByStep: Partial<Record<number, string[]>> = {
  0: ["title", "slug"],
  2: ["audience"],
  3: ["goals"],
  4: ["prerequisites"],
  5: ["template"],
  6: ["modules"],
  7: ["minutes"],
  8: ["formats"],
  13: ["summary", "description", "seo_title", "seo_description", "cover"],
};
const notes: Partial<Record<number, string>> = {
  9: "Po zapisaniu wersji kursu dodasz bank, pytania i quizy przypisane do modułów.",
  10: "Podstawę egzaminu przygotujesz po zapisaniu wersji w sekcji Quizy i egzaminy.",
  11: "Podręcznik powstaje ze zweryfikowanej treści lekcji w oddzielnym procesie.",
  12: "Program certyfikacji skonfigurujesz po zapisaniu metadanych i egzaminu.",
  14: "Szkic trafi do Studia oraz istniejącego centrum gotowości. Sprawdzisz tam warunki publikacji.",
};
export function CourseWizard({
  categories,
  custom,
}: {
  categories: { id: string; name: string; subjects: string[] }[];
  custom: Option[];
}) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({
    category: categories[0]?.id ?? "",
    subject: categories[0]?.subjects[0] ?? "",
    level: "podstawowy",
    minutes: "30",
    formats: "tekst",
    template: "",
  });
  const [state, action, pending] = useActionState(createStudioCourse, {});
  function set(key: string, value: string) {
    setValues((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "category"
        ? {
            subject:
              categories.find((category) => category.id === value)
                ?.subjects[0] ?? "",
          }
        : {}),
    }));
  }
  return (
    <div className="studio-wizard">
      <aside>
        <ol>
          {steps.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={step === i ? "step" : undefined}
              >
                <span>{i + 1}</span>
                {label}
              </button>
            </li>
          ))}
        </ol>
      </aside>
      <section className="adm-card studio-wizard-body">
        <header>
          <p className="adm-kicker">
            Krok {step + 1} z {steps.length}
          </p>
          <h2>{steps[step]}</h2>
        </header>
        {step === 1 && (
          <div className="studio-fields">
            <label className="adm-field">
              <span>Kategoria</span>
              <select
                value={values.category}
                onChange={(e) => set("category", e.target.value)}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              <span>Podkategoria</span>
              <select
                value={values.subject}
                onChange={(e) => set("subject", e.target.value)}
              >
                {categories
                  .find((category) => category.id === values.category)
                  ?.subjects.map((subject) => (
                    <option key={subject}>{subject}</option>
                  ))}
              </select>
            </label>
            <label className="adm-field">
              <span>Poziom</span>
              <select
                value={values.level}
                onChange={(e) => set("level", e.target.value)}
              >
                <option value="podstawowy">Podstawowy</option>
                <option value="sredni">Średniozaawansowany</option>
                <option value="zaawansowany">Zaawansowany</option>
              </select>
            </label>
          </div>
        )}
        {step === 5 && (
          <label className="adm-field">
            <span>Szablon kursu</span>
            <select
              value={values.template}
              onChange={(e) => set("template", e.target.value)}
            >
              <option value="">Bez szablonu</option>
              {courseTemplates.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
              {custom.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {(fieldByStep[step] ?? [])
          .filter((key) => key !== "template")
          .map((key) => {
            const label = fields.find(([id]) => id === key)?.[1];
            const long = [
              "modules",
              "audience",
              "goals",
              "prerequisites",
              "formats",
              "description",
              "seo_description",
            ].includes(key);
            return (
              <label className="adm-field" key={key}>
                <span>{label}</span>
                {long ? (
                  <textarea
                    rows={4}
                    value={values[key] ?? ""}
                    onChange={(e) => set(key, e.target.value)}
                  />
                ) : (
                  <input
                    value={values[key] ?? ""}
                    maxLength={key === "summary" ? 500 : 180}
                    onChange={(e) => set(key, e.target.value)}
                  />
                )}
              </label>
            );
          })}
        {notes[step] && <p className="adm-message adm-info">{notes[step]}</p>}
        <form className="adm-stack" action={action}>
          <Hidden values={values} />
          <Status state={state} />
          <div className="adm-inline">
            {step > 0 && (
              <button
                type="button"
                className="adm-button adm-secondary"
                onClick={() => setStep(step - 1)}
              >
                <ArrowLeft size={15} /> Wstecz
              </button>
            )}
            {step < steps.length - 1 && (
              <button
                type="button"
                className="adm-button adm-secondary"
                onClick={() => setStep(step + 1)}
              >
                Dalej <ArrowRight size={15} />
              </button>
            )}
            <button type="submit" className="adm-button" disabled={pending}>
              {pending ? "Zapisuję…" : "Zapisz szkic kursu"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
