"use client";
import Image from "next/image";
import { ArrowDown, ArrowUp } from "lucide-react";
import type {
  AnswerValue,
  AssignedQuestion,
  QuestionContext,
} from "@/domain/assessment";

export const questionLabels = {
  single: "Jedna odpowiedź",
  multiple: "Wiele odpowiedzi",
  boolean: "Prawda lub fałsz",
  fill: "Uzupełnij odpowiedź",
  match: "Dopasuj elementy",
  order: "Ułóż kolejność",
};

function Context({ item }: { item: QuestionContext }) {
  switch (item.kind) {
    case "plain":
      return null;
    case "scenario":
      return (
        <aside className="exam-context">
          <strong>{item.title}</strong>
          <p>{item.text}</p>
        </aside>
      );
    case "image":
      return (
        <figure className="exam-context exam-figure">
          <Image src={item.source} alt={item.alt} width={760} height={420} />
          <figcaption>{item.caption}</figcaption>
        </figure>
      );
    case "code":
      return (
        <div className="exam-context exam-code">
          <strong>{item.language}</strong>
          <pre tabIndex={0}>
            <code>{item.text}</code>
          </pre>
        </div>
      );
    case "formula":
      return (
        <div className="exam-context exam-code">
          <strong>Arkusz Excel</strong>
          <pre tabIndex={0}>
            <code>{item.text}</code>
          </pre>
        </div>
      );
    case "table":
      return (
        <div
          className="exam-context exam-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={item.caption}
        >
          <table>
            <caption>{item.caption}</caption>
            <thead>
              <tr>
                {item.columns.map((column, i) => (
                  <th key={i} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {item.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}
export function Question({
  question,
  value,
  onChange,
}: {
  question: AssignedQuestion;
  value: AnswerValue;
  onChange: (value: AnswerValue) => void;
}) {
  const chosen = Array.isArray(value) ? value : [];
  const choices = question.choices;
  const order = chosen.length ? chosen : choices.map(({ id }) => id);
  function reorder(index: number, delta: number) {
    const next = [...order];
    const at = index + delta;
    if (at < 0 || at >= next.length) return;
    [next[index], next[at]] = [next[at], next[index]];
    onChange(next);
  }
  return (
    <div className="exam-question">
      <div className="exam-eyebrow">
        {questionLabels[question.kind]} <span>·</span> {question.points} pkt
      </div>
      <h1 id="current-question">{question.prompt}</h1>
      <Context item={question.context.context} />
      {(["single", "multiple", "boolean"] as const).some(
        (kind) => kind === question.kind,
      ) && (
        <fieldset className="exam-choices">
          <legend className="sr-only">{questionLabels[question.kind]}</legend>
          {choices.map(({ id, text }, index) => (
            <label key={id} className="exam-option">
              <input
                type={question.kind === "multiple" ? "checkbox" : "radio"}
                name={`question-${question.position}`}
                checked={
                  question.kind === "multiple"
                    ? chosen.includes(id)
                    : value === id
                }
                onChange={() =>
                  onChange(
                    question.kind === "multiple"
                      ? chosen.includes(id)
                        ? chosen.filter((item) => item !== id)
                        : [...chosen, id]
                      : id,
                  )
                }
              />
              <span className="exam-option-letter" aria-hidden="true">
                {String.fromCharCode(65 + index)}
              </span>
              <span>{text}</span>
            </label>
          ))}
        </fieldset>
      )}
      {question.kind === "fill" && (
        <label className="exam-response">
          Twoja odpowiedź
          <input
            type="text"
            value={typeof value === "string" ? value : ""}
            maxLength={240}
            onChange={(e) => onChange(e.target.value || null)}
            autoComplete="off"
          />
        </label>
      )}
      {question.kind === "match" && (
        <div className="exam-match">
          {question.context.left?.map((text, index) => (
            <label key={text}>
              {text}
              <select
                value={chosen[index] ?? ""}
                onChange={(e) => {
                  const partial = (question.context.left ?? []).map(
                    (_, i) => chosen[i] ?? "",
                  );
                  partial[index] = e.target.value;
                  onChange(partial.some(Boolean) ? partial : null);
                }}
              >
                <option value="">Wybierz dopasowanie</option>
                {choices.map(({ id, text: option }) => (
                  <option
                    key={id}
                    value={id}
                    disabled={chosen.includes(id) && chosen[index] !== id}
                  >
                    {option}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      {question.kind === "order" && (
        <div className="exam-order-wrap">
          <ol className="exam-order">
            {order.map((id, index) => (
              <li key={id}>
                <span>{choices.find((option) => option.id === id)?.text}</span>
                <div>
                  <button
                    type="button"
                    className="exam-icon"
                    aria-label={`Przenieś element ${index + 1} wyżej`}
                    disabled={index === 0}
                    onClick={() => reorder(index, -1)}
                  >
                    <ArrowUp size={18} />
                  </button>
                  <button
                    type="button"
                    className="exam-icon"
                    aria-label={`Przenieś element ${index + 1} niżej`}
                    disabled={index === order.length - 1}
                    onClick={() => reorder(index, 1)}
                  >
                    <ArrowDown size={18} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="exam-button secondary"
            onClick={() => onChange(order)}
          >
            Zapisz tę kolejność
          </button>
        </div>
      )}
    </div>
  );
}
