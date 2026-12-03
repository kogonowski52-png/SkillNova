"use client";
import { useId } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  exerciseModes,
  newExercise,
  type EditableBlock,
} from "@/domain/studio/blocks";
import type { LearningMaterial } from "@/domain/learning";

type Data = Record<string, unknown>;
type Option = readonly [string, string];
const string = (v: unknown) => (typeof v === "string" ? v : "");
const array = (v: unknown) => (Array.isArray(v) ? v : []);
const object = (v: unknown): Data =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Data) : {};
const changed = (values: unknown[], at: number, value: unknown) =>
  values.map((entry, i) => (i === at ? value : entry));
const removed = (values: unknown[], at: number) =>
  values.filter((_, i) => i !== at);
type FieldProps = {
  label: string;
  value: unknown;
  change: (value: string) => void;
  long?: boolean;
  placeholder?: string;
};
function Text({ label, value, change, long, placeholder }: FieldProps) {
  return (
    <label className="adm-field">
      <span>{label}</span>
      {long ? (
        <textarea
          rows={4}
          maxLength={9000}
          value={string(value)}
          onChange={(e) => change(e.target.value)}
          placeholder={placeholder}
        />
      ) : (
        <input
          maxLength={220}
          value={string(value)}
          onChange={(e) => change(e.target.value)}
          placeholder={placeholder}
        />
      )}
    </label>
  );
}
function Select({
  label,
  value,
  change,
  options,
}: {
  label: string;
  value: unknown;
  change: (value: string) => void;
  options: readonly Option[];
}) {
  return (
    <label className="adm-field">
      <span>{label}</span>
      <select
        value={typeof value === "number" ? String(value) : string(value)}
        onChange={(e) => change(e.target.value)}
      >
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
function Remove({ label, click }: { label: string; click: () => void }) {
  return (
    <button
      className="adm-icon adm-outline"
      type="button"
      aria-label={label}
      onClick={click}
    >
      <Trash2 size={15} />
    </button>
  );
}
function Repeater({
  label,
  value,
  change,
  render,
  empty,
  min,
  max,
}: {
  label: string;
  value: unknown;
  change: (value: unknown[]) => void;
  render: (
    value: unknown,
    change: (value: unknown) => void,
    index: number,
  ) => React.ReactNode;
  empty: () => unknown;
  min: number;
  max: number;
}) {
  const values = array(value);
  return (
    <fieldset className="studio-fieldset">
      <legend>{label}</legend>
      {values.map((entry, i) => (
        <div className="studio-repeat" key={i}>
          <div>
            {render(entry, (next) => change(changed(values, i, next)), i)}
          </div>
          {values.length > min && (
            <Remove
              label={"Usuń element " + (i + 1)}
              click={() => change(removed(values, i))}
            />
          )}
        </div>
      ))}
      {values.length < max && (
        <button
          type="button"
          className="adm-button adm-secondary"
          onClick={() => change([...values, empty()])}
        >
          <Plus size={14} /> Dodaj element
        </button>
      )}
    </fieldset>
  );
}
function TextList({
  label,
  value,
  change,
  min = 1,
  max = 30,
}: {
  label: string;
  value: unknown;
  change: (value: unknown[]) => void;
  min?: number;
  max?: number;
}) {
  return (
    <Repeater
      label={label}
      value={value}
      change={change}
      min={min}
      max={max}
      empty={() => ""}
      render={(entry, update, i) => (
        <Text label={"Pozycja " + (i + 1)} value={entry} change={update} />
      )}
    />
  );
}
function Media({
  ...props
}: {
  label: string;
  value: unknown;
  change: (v: string) => void;
  items: LearningMaterial[];
  mime?: RegExp;
  optional?: boolean;
}) {
  const options = props.items
    .filter((item) => !props.mime || props.mime.test(item.mime))
    .map((item) => [item.id, item.name] as const);
  return (
    <Select
      label={props.label}
      value={props.value}
      change={props.change}
      options={[
        ["", props.optional ? "Bez załącznika" : "Wybierz z materiałów lekcji"],
        ...options,
      ]}
    />
  );
}

function Picture({
  data,
  change,
  materials,
}: {
  data: Data;
  change: (value: Data) => void;
  materials: LearningMaterial[];
}) {
  const set = (key: string, value: string) => {
    const next = { ...data, [key]: value };
    if (key === "caption" && !value) delete next.caption;
    change(next);
  };
  return (
    <div className="studio-fields">
      <Media
        label="Prywatna grafika z tej lekcji"
        value={data.source}
        change={(v) => set("source", v)}
        items={materials}
        mime={/^image\//}
      />
      <Text
        label="Źródło grafiki"
        value={data.source}
        change={(v) => set("source", v)}
        placeholder="Wybierz plik lub wpisz lokalną ścieżkę /images/…"
      />
      <Text
        label="Tekst alternatywny"
        value={data.alt}
        change={(v) => set("alt", v)}
      />
      <Text
        label="Podpis"
        value={data.caption}
        change={(v) => set("caption", v)}
      />
    </div>
  );
}
function TableEditor({
  block,
  change,
}: {
  block: EditableBlock;
  change: (value: EditableBlock) => void;
}) {
  const cols = array(block.columns),
    rows = array(block.rows).map(array);
  const set = (columns: unknown[], rows: unknown[][]) =>
    change({ ...block, columns, rows });
  return (
    <div className="studio-fields">
      <Text
        label="Podpis tabeli"
        value={block.caption}
        change={(caption) => change({ ...block, caption })}
      />
      <div className="studio-table-editor">
        <table>
          <thead>
            <tr>
              {cols.map((column, i) => (
                <th key={i}>
                  <input
                    aria-label={"Nagłówek kolumny " + (i + 1)}
                    value={string(column)}
                    onChange={(e) =>
                      set(changed(cols, i, e.target.value), rows)
                    }
                  />
                  {cols.length > 2 && (
                    <Remove
                      label={"Usuń kolumnę " + (i + 1)}
                      click={() =>
                        set(
                          removed(cols, i),
                          rows.map((r) => removed(r, i)),
                        )
                      }
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {cols.map((_, j) => (
                  <td key={j}>
                    <input
                      aria-label={"Wiersz " + (i + 1) + ", kolumna " + (j + 1)}
                      value={string(row[j])}
                      onChange={(e) =>
                        set(
                          cols,
                          rows.map((r, k) =>
                            k === i ? changed(r, j, e.target.value) : r,
                          ),
                        )
                      }
                    />
                  </td>
                ))}
                {rows.length > 1 && (
                  <td>
                    <Remove
                      label={"Usuń wiersz " + (i + 1)}
                      click={() =>
                        set(
                          cols,
                          rows.filter((_, j) => j !== i),
                        )
                      }
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="adm-inline">
        {cols.length < 8 && (
          <button
            className="adm-button adm-secondary"
            type="button"
            onClick={() =>
              set(
                [...cols, ""],
                rows.map((row) => [...row, ""]),
              )
            }
          >
            <Plus size={14} /> Kolumna
          </button>
        )}
        {rows.length < 32 && (
          <button
            className="adm-button adm-secondary"
            type="button"
            onClick={() => set(cols, [...rows, cols.map(() => "")])}
          >
            <Plus size={14} /> Wiersz
          </button>
        )}
      </div>
    </div>
  );
}
function ExerciseEditor({
  value,
  change,
}: {
  value: unknown;
  change: (value: unknown) => void;
}) {
  const radioGroup = useId();
  const data = object(value),
    mode = string(data.mode);
  const set = (key: string, value: unknown) =>
    change({ ...data, [key]: value });
  return (
    <div className="studio-fields">
      <Select
        label="Mechanika ćwiczenia"
        value={mode}
        options={exerciseModes}
        change={(value) => {
          const entry = exerciseModes.find(([id]) => id === value);
          if (entry)
            change({
              ...newExercise(entry[0]),
              question: data.question,
              explanation: data.explanation,
            });
        }}
      />
      <Text
        label="Pytanie"
        value={data.question}
        change={(text) => set("question", text)}
      />
      {(mode === "single" || mode === "multiple") && (
        <>
          <TextList
            label="Warianty"
            value={data.options}
            change={(value) => {
              change({
                ...data,
                options: value,
                answer: array(data.answer).filter(
                  (i) => typeof i === "number" && i < value.length,
                ),
              });
            }}
            min={2}
            max={8}
          />
          <fieldset className="studio-fieldset">
            <legend>Prawidłowe warianty</legend>
            {array(data.options).map((text, index) => (
              <label className="adm-check" key={index}>
                <input
                  type={mode === "single" ? "radio" : "checkbox"}
                  name={mode === "single" ? radioGroup : undefined}
                  checked={array(data.answer).includes(index)}
                  onChange={(e) => {
                    set(
                      "answer",
                      mode === "single"
                        ? [index]
                        : e.target.checked
                          ? [...array(data.answer), index]
                          : array(data.answer).filter((item) => item !== index),
                    );
                  }}
                />
                {string(text) || "Wariant " + (index + 1)}
              </label>
            ))}
          </fieldset>
        </>
      )}
      {mode === "boolean" && (
        <Select
          label="Prawidłowa odpowiedź"
          value={data.answer === true ? "true" : "false"}
          options={[
            ["true", "Prawda"],
            ["false", "Fałsz"],
          ]}
          change={(v) => set("answer", v === "true")}
        />
      )}
      {mode === "fill" && (
        <TextList
          label="Akceptowane odpowiedzi"
          value={data.answers}
          change={(v) => set("answers", v)}
          max={10}
        />
      )}
      {mode === "order" && (
        <TextList
          label="Poprawna kolejność"
          value={data.steps}
          change={(v) => set("steps", v)}
          min={2}
          max={8}
        />
      )}
      {mode === "match" && (
        <Repeater
          label="Pary"
          value={data.pairs}
          change={(v) => set("pairs", v)}
          min={2}
          max={8}
          empty={() => ({ left: "", right: "" })}
          render={(value, update, i) => (
            <div className="studio-pairs">
              <Text
                label={"Lewa strona " + (i + 1)}
                value={object(value).left}
                change={(left) => update({ ...object(value), left })}
              />
              <Text
                label={"Prawa strona " + (i + 1)}
                value={object(value).right}
                change={(right) => update({ ...object(value), right })}
              />
            </div>
          )}
        />
      )}
      {mode === "response" && (
        <>
          <Select
            label="Forma rozwiązania"
            value={data.style}
            options={[
              ["text", "Tekst"],
              ["code", "Kod"],
              ["formula", "Formuła"],
            ]}
            change={(v) => set("style", v)}
          />
          <Text
            label="Wzorcowa odpowiedź"
            value={data.sample}
            change={(v) => set("sample", v)}
            long
          />
        </>
      )}
      <Text
        label="Wyjaśnienie po rozwiązaniu"
        value={data.explanation}
        change={(v) => set("explanation", v)}
        long
      />
    </div>
  );
}

export function BlockFields({
  block,
  change,
  materials,
}: {
  block: EditableBlock;
  change: (v: EditableBlock) => void;
  materials: LearningMaterial[];
}) {
  const set = (key: string, value: unknown, optional = false) => {
    const next = { ...block, [key]: value };
    if (optional && value === "") delete next[key];
    change(next);
  };
  const field = (
    key: string,
    label: string,
    long = false,
    optional = false,
  ) => (
    <Text
      label={label}
      value={block[key]}
      long={long}
      change={(value) => set(key, value, optional)}
    />
  );
  const items = (key: string, label: string, min = 1, max = 30) => (
    <TextList
      label={label}
      value={block[key]}
      change={(value) => set(key, value)}
      min={min}
      max={max}
    />
  );
  const media = (mime?: RegExp, optional = false) => (
    <Media
      label="Plik źródłowy"
      value={block.material}
      change={(value) => set("material", value, optional)}
      items={materials}
      mime={mime}
      optional={optional}
    />
  );
  let content: React.ReactNode;
  switch (block.type) {
    case "heading":
      content = (
        <>
          {field("text", "Treść nagłówka")}
          <Select
            label="Poziom"
            value={block.level}
            options={[
              ["2", "Główny"],
              ["3", "Podrzędny"],
            ]}
            change={(value) => set("level", Number(value))}
          />
        </>
      );
      break;
    case "paragraph":
      content = field("text", "Akapit", true);
      break;
    case "quote":
      content = (
        <>
          {field("text", "Tekst cytatu", true)}
          {field("author", "Autor", false, true)}
        </>
      );
      break;
    case "list":
      content = (
        <>
          {items("items", "Elementy listy")}
          <label className="adm-check">
            <input
              type="checkbox"
              checked={block.ordered === true}
              onChange={(e) => set("ordered", e.target.checked)}
            />{" "}
            Lista numerowana
          </label>
        </>
      );
      break;
    case "steps":
      content = items("items", "Kroki instrukcji");
      break;
    case "mistakes":
      content = items("items", "Błędy do uniknięcia");
      break;
    case "checklist":
      content = items("items", "Kryteria do sprawdzenia");
      break;
    case "summary":
      content = items("items", "Najważniejsze wnioski");
      break;
    case "illustration":
    case "screenshot":
      content = (
        <Picture
          data={block}
          materials={materials}
          change={(data) => change({ ...data, type: block.type })}
        />
      );
      break;
    case "gallery":
      content = (
        <Repeater
          label="Ilustracje w galerii"
          value={block.images}
          change={(v) => set("images", v)}
          min={2}
          max={6}
          empty={() => ({ source: "", alt: "" })}
          render={(value, update) => (
            <Picture
              data={object(value)}
              materials={materials}
              change={update}
            />
          )}
        />
      );
      break;
    case "definition":
    case "concept":
      content = (
        <>
          {field("term", "Pojęcie")}
          {field("text", "Wyjaśnienie", true)}
        </>
      );
      break;
    case "tip":
    case "important":
    case "warning":
      content = (
        <>
          {field("title", "Nagłówek ramki", false, true)}
          {field("text", "Treść ramki", true)}
        </>
      );
      break;
    case "table":
      return <TableEditor block={block} change={change} />;
    case "chart":
      content = (
        <>
          {field("title", "Tytuł wykresu")}
          {field("unit", "Jednostka")}
          <Repeater
            label="Serie danych"
            value={block.values}
            change={(value) => set("values", value)}
            min={1}
            max={8}
            empty={() => ({ label: "", value: 0 })}
            render={(entry, update) => (
              <div className="studio-pairs">
                <Text
                  label="Etykieta"
                  value={object(entry).label}
                  change={(label) => update({ ...object(entry), label })}
                />
                <label className="adm-field">
                  <span>Wartość</span>
                  <input
                    type="number"
                    min={0}
                    max={1000000000}
                    step="any"
                    value={Number(object(entry).value ?? 0)}
                    onChange={(e) =>
                      update({
                        ...object(entry),
                        value: Number(e.target.value),
                      })
                    }
                  />
                </label>
              </div>
            )}
          />
        </>
      );
      break;
    case "diagram":
      content = (
        <>
          {field("title", "Tytuł diagramu")}
          {items("nodes", "Kolejne etapy", 2, 8)}
        </>
      );
      break;
    case "flashcard":
      content = (
        <>
          {field("front", "Przód karty")}
          {field("back", "Tył karty", true)}
        </>
      );
      break;
    case "compare":
      content = (
        <div className="studio-pairs">
          <div className="studio-fields">
            {field("leftTitle", "Tytuł pierwszego wariantu")}
            {field("left", "Pierwszy wariant", true)}
          </div>
          <div className="studio-fields">
            {field("rightTitle", "Tytuł drugiego wariantu")}
            {field("right", "Drugi wariant", true)}
          </div>
        </div>
      );
      break;
    case "code":
      content = (
        <>
          {field("language", "Język programowania")}
          {field("text", "Fragment kodu", true)}
        </>
      );
      break;
    case "formula":
      content = (
        <div className="studio-code">
          {field("text", "Formuła i odwołania", true)}
          <p className="adm-meta">
            Przykład zapisu w polskim Excelu: =SUMA(B2:B8)
          </p>
        </div>
      );
      break;
    case "task":
      content = (
        <>
          {field("title", "Nazwa zadania")}
          {field("text", "Instrukcja zadania", true)}
          {media(undefined, true)}
        </>
      );
      break;
    case "download":
      content = media();
      break;
    case "audio":
    case "video":
      content = (
        <>
          {field("title", "Tytuł nagrania")}
          {media(block.type === "audio" ? /^audio\// : /^video\//)}
          {field("transcript", "Transkrypcja i opis", true)}
        </>
      );
      break;
    case "exercise":
      return (
        <ExerciseEditor
          value={block.exercise}
          change={(value) => set("exercise", value)}
        />
      );
    case "simulator":
      content = (
        <Select
          label="Scenariusz symulatora"
          value={block.name}
          options={[
            ["spreadsheet", "Arkusz kalkulacyjny"],
            ["prompt", "Warsztat promptów"],
          ]}
          change={(value) => set("name", value)}
        />
      );
      break;
    case "example":
    case "solution":
    case "prompt":
    case "reveal":
      content = (
        <>
          {field("title", "Tytuł")}
          {field(
            "text",
            block.type === "prompt" ? "Treść promptu" : "Treść bloku",
            true,
          )}
        </>
      );
      break;
  }
  return <div className="studio-fields">{content}</div>;
}
