"use client";
import { useState } from "react";
import { Question } from "@/components/assessment/question";
import type { AnswerValue, AssignedQuestion } from "@/domain/assessment";
import Link from "next/link";
import { questionKey } from "@/lib/admin/actions";
import { questionKinds } from "@/lib/admin/question-kinds";
import {
  AdminForm,
  Area,
  Check,
  Field,
  Hidden,
  Select,
  type Option,
} from "./forms";

const contextOptions: Option[] = [
  ["plain", "Bez dodatkowego materiału"],
  ["scenario", "Scenariusz praktyczny"],
  ["image", "Ilustracja"],
  ["table", "Tabela"],
  ["code", "Kod"],
  ["formula", "Formuła Excel"],
];
type Item = Record<string, unknown>;
const obj = (value: unknown): Item =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Item)
    : {};
const string = (value: unknown) => (typeof value === "string" ? value : "");
const line = (value: unknown) =>
  Array.isArray(value)
    ? value
        .map((part) => (Array.isArray(part) ? part.join(" | ") : String(part)))
        .join("\n")
    : string(value);
const number = (value: unknown, fallback: number) =>
  typeof value === "number" ? value : fallback;

export function QuestionEditor({
  id,
  bank,
  edition,
  revision,
  initial,
  mfa,
}: {
  id?: string;
  bank: string;
  edition: number;
  revision: number;
  initial: Item;
  mfa: boolean;
}) {
  const [unlocked, setUnlocked] = useState(!id);
  const [secret, setSecret] = useState<Item>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [kind, setKind] = useState(string(initial.kind) || "single");
  const content = obj(obj(initial.data).context);
  const [context, setContext] = useState(string(content.kind) || "plain");
  return (
    <div className="adm-stack">
      {!mfa && (
        <div className="adm-message adm-info">
          <Link className="adm-text-link" href="/administracja/mfa">
            Potwierdź dostęp MFA, aby edytować pytanie i klucz.
          </Link>
        </div>
      )}
      {id && !unlocked && mfa && (
        <div>
          <button
            className="adm-button adm-secondary"
            type="button"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              setError("");
              try {
                const response = await questionKey(id, edition);
                if (response.error) setError(response.error);
                if (response.key) {
                  setSecret(response.key);
                  setUnlocked(true);
                }
              } catch {
                setError("Nie udało się odczytać klucza.");
              } finally {
                setLoading(false);
              }
            }}
          >
            {loading ? "Otwieranie…" : "Otwórz klucz odpowiedzi"}
          </button>
        </div>
      )}
      {error && (
        <p className="adm-message adm-error" role="alert">
          {error}
        </p>
      )}
      {unlocked && mfa && (
        <AdminForm
          mode="question"
          label={initial.published ? "Utwórz nowe wydanie" : "Zapisz szkic"}
          critical
          mfa={mfa}
        >
          <Hidden
            values={{
              id,
              bank,
              edition,
              revision,
              new_edition: initial.published === true,
              ...(id
                ? {
                    code: string(initial.code),
                    module: number(initial.module, 1),
                  }
                : {}),
            }}
          />
          {id ? (
            <p className="adm-span">
              Kod {string(initial.code)} · moduł {number(initial.module, 1)} ·
              wydanie {edition}
            </p>
          ) : (
            <>
              <Field name="code" label="Stabilny kod pytania" required />
              <Field
                name="module"
                label="Moduł"
                type="number"
                value={1}
                min={1}
                max={9999}
                required
              />
            </>
          )}
          <Field
            name="topic"
            label="Temat"
            value={string(initial.topic)}
            required
            maxLength={240}
          />
          <Field
            name="objective"
            label="Cel edukacyjny"
            value={string(initial.objective)}
            required
            maxLength={240}
          />
          <label className="adm-field">
            <span>Mechanika odpowiedzi</span>
            <select
              name="kind"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              {questionKinds.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Select
            name="difficulty"
            label="Poziom"
            options={[
              ["1", "Podstawowy"],
              ["2", "Średniozaawansowany"],
              ["3", "Zaawansowany"],
            ]}
            value={number(initial.difficulty, 1)}
          />
          <Field
            name="points"
            label="Punkty"
            type="number"
            min={1}
            max={100}
            value={number(initial.points, 1)}
            required
          />
          <Area
            name="prompt"
            label="Treść pytania"
            value={string(initial.prompt)}
            required
            maxLength={4000}
          />
          <label className="adm-field">
            <span>Kontekst</span>
            <select
              name="context"
              value={context}
              onChange={(event) => setContext(event.target.value)}
            >
              {contextOptions.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {["scenario", "table", "code", "image"].includes(context) && (
            <Field
              name="context_label"
              label={
                context === "image"
                  ? "Tekst alternatywny"
                  : context === "code"
                    ? "Język kodu"
                    : "Tytuł materiału"
              }
              value={
                string(content.title) ||
                string(content.alt) ||
                string(content.language) ||
                string(content.caption)
              }
              required
            />
          )}
          {context === "image" && (
            <Field
              name="context_source"
              label="Adres grafiki w /images/"
              value={string(content.source)}
              required
            />
          )}
          {context === "table" && (
            <Field
              name="context_columns"
              label="Nagłówki kolumn"
              value={
                Array.isArray(content.columns)
                  ? content.columns.join(" | ")
                  : ""
              }
              hint="Oddziel kreską |"
              required
            />
          )}
          {context !== "plain" && (
            <Area
              name="context_text"
              label={
                context === "image"
                  ? "Podpis ilustracji"
                  : context === "table"
                    ? "Wiersze tabeli"
                    : "Materiał przy pytaniu"
              }
              hint={
                context === "table"
                  ? "Jeden wiersz tabeli w linii, pola oddzielone kreską |"
                  : undefined
              }
              value={
                context === "table"
                  ? line(content.rows)
                  : string(content.text) || string(content.caption)
              }
              required
              maxLength={4000}
            />
          )}
          {kind !== "fill" && (
            <Area
              name="choices"
              label="Warianty odpowiedzi"
              key={kind}
              value={
                kind === "boolean" && !initial.kind
                  ? "true | Prawda\nfalse | Fałsz"
                  : Array.isArray(initial.choices)
                    ? initial.choices
                        .map(
                          (choice) =>
                            string(obj(choice).id) +
                            " | " +
                            string(obj(choice).text),
                        )
                        .join("\n")
                    : ""
              }
              hint="Każdy wariant w nowym wierszu jako identyfikator | treść."
              required
            />
          )}
          {kind === "match" && (
            <Area
              name="left"
              label="Elementy po lewej stronie"
              value={line(obj(initial.data).left)}
              required
            />
          )}
          <Area
            name="correct"
            label="Prawidłowa odpowiedź"
            value={line(secret.correct)}
            required
            hint={
              kind === "fill"
                ? "Wpisz akceptowane odpowiedzi tekstowe, po jednej w wierszu."
                : "Wpisz identyfikatory wariantów. Dla kolejności i par zachowaj kolejność wierszy."
            }
          />
          {kind === "fill" && (
            <>
              <Check
                name="case_sensitive"
                label="Uwzględniaj wielkość liter"
                checked={obj(secret.normalization).caseSensitive === true}
              />
              <Check
                name="collapse"
                label="Ujednolicaj odstępy"
                checked={obj(secret.normalization).collapseSpaces !== false}
              />
            </>
          )}
          <Area
            name="explanation"
            label="Wyjaśnienie odpowiedzi"
            value={string(secret.explanation)}
            required
            maxLength={4000}
          />
          <Field
            name="source"
            label="Źródło HTTPS"
            type="url"
            value={string(initial.source)}
            maxLength={1000}
          />
          <Check
            name="expert"
            label="Wymaga recenzji eksperckiej"
            checked={["expert-pending", "expert-approved"].includes(
              string(initial.quality),
            )}
          />
        </AdminForm>
      )}
    </div>
  );
}

export function QuestionPreview({ question }: { question: AssignedQuestion }) {
  const [value, setValue] = useState<AnswerValue>(null);
  return (
    <div className="adm-question-preview">
      <Question question={question} value={value} onChange={setValue} />
    </div>
  );
}
