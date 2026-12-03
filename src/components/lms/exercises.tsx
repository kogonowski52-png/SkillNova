"use client";

import { useId, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleHelp,
  RotateCcw,
} from "lucide-react";
import type { ExerciseData } from "@/domain/learning";

const normalize = (value: string) =>
  value.trim().replace(/\s+/gu, " ").toLocaleLowerCase("pl");
const alphabet = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function Exercise({ data }: { data: ExerciseData }) {
  const id = useId();
  const [picked, setPicked] = useState<number[]>([]);
  const [response, setResponse] = useState("");
  const [matches, setMatches] = useState<Record<number, string>>({});
  const startingOrder = data.mode === "order" ? [...data.steps].reverse() : [];
  const [order, setOrder] = useState(startingOrder);
  const [feedback, setFeedback] = useState<
    "correct" | "incorrect" | "compare" | null
  >(null);
  const select = (index: number) => {
    setFeedback(null);
    setPicked(
      data.mode === "multiple"
        ? picked.includes(index)
          ? picked.filter((value) => value !== index)
          : [...picked, index]
        : [index],
    );
  };
  const answered =
    data.mode === "order" ||
    (data.mode === "match"
      ? Object.values(matches).filter(Boolean).length === data.pairs.length
      : data.mode === "fill" || data.mode === "response"
        ? !!response.trim()
        : picked.length > 0);
  function check() {
    if (data.mode === "response") {
      setFeedback("compare");
      return;
    }
    let correct: boolean;
    switch (data.mode) {
      case "single":
      case "multiple":
        correct =
          picked.length === data.answer.length &&
          data.answer.every((index) => picked.includes(index));
        break;
      case "boolean":
        correct = picked[0] === (data.answer ? 0 : 1);
        break;
      case "fill":
        correct = data.answers.some(
          (answer) => normalize(answer) === normalize(response),
        );
        break;
      case "match":
        correct = data.pairs.every(
          ({ right }, index) => matches[index] === right,
        );
        break;
      case "order":
        correct = data.steps.every((step, index) => order[index] === step);
        break;
    }
    setFeedback(correct ? "correct" : "incorrect");
  }
  function move(index: number, change: -1 | 1) {
    const target = index + change;
    if (target < 0 || target >= order.length) return;
    const updated = [...order];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setOrder(updated);
    setFeedback(null);
  }
  const choices =
    data.mode === "boolean"
      ? ["Prawda", "Fałsz"]
      : data.mode === "single" || data.mode === "multiple"
        ? data.options
        : [];
  return (
    <section className="lms-exercise" aria-labelledby={id}>
      <div className="lms-component-label">
        <CircleHelp size={17} /> Ćwiczenie
      </div>
      <h3 id={id}>{data.question}</h3>
      {choices.length > 0 && (
        <fieldset className="lms-choices">
          <legend className="sr-only">
            {data.mode === "multiple"
              ? "Zaznacz wszystkie poprawne odpowiedzi"
              : "Wybierz jedną odpowiedź"}
          </legend>
          {choices.map((choice, index) => (
            <label key={choice}>
              <input
                type={data.mode === "multiple" ? "checkbox" : "radio"}
                name={id}
                checked={picked.includes(index)}
                onChange={() => select(index)}
              />
              <span className="choice-letter" aria-hidden="true">
                {alphabet[index]}
              </span>
              {choice}
            </label>
          ))}
        </fieldset>
      )}
      {data.mode === "fill" && (
        <label className="lms-field">
          Twoja odpowiedź
          <input
            value={response}
            maxLength={220}
            onChange={(event) => {
              setResponse(event.target.value);
              setFeedback(null);
            }}
          />
        </label>
      )}
      {data.mode === "response" && (
        <label
          className={`lms-field ${data.style === "text" ? "" : "lms-mono"}`}
        >
          Twoja odpowiedź
          <textarea
            value={response}
            rows={4}
            maxLength={6000}
            onChange={(event) => {
              setResponse(event.target.value);
              setFeedback(null);
            }}
          />
        </label>
      )}
      {data.mode === "match" && (
        <div className="lms-match">
          {data.pairs.map(({ left }, index) => (
            <label key={left}>
              {left}
              <select
                value={matches[index] ?? ""}
                onChange={(event) => {
                  setMatches({ ...matches, [index]: event.target.value });
                  setFeedback(null);
                }}
              >
                <option value="">Wybierz dopasowanie</option>
                {data.pairs
                  .map(({ right }) => right)
                  .sort((a, b) => a.localeCompare(b, "pl"))
                  .map((right) => (
                    <option key={right}>{right}</option>
                  ))}
              </select>
            </label>
          ))}
        </div>
      )}
      {data.mode === "order" && (
        <ol className="lms-order">
          {order.map((step, index) => (
            <li key={step}>
              <span>{step}</span>
              <div>
                <button
                  type="button"
                  className="lms-icon-button"
                  aria-label={`Przenieś wyżej: ${step}`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  className="lms-icon-button"
                  aria-label={`Przenieś niżej: ${step}`}
                  disabled={index === order.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="lms-action-row">
        <button
          type="button"
          className="lms-button"
          disabled={!answered}
          onClick={check}
        >
          {data.mode === "response"
            ? "Porównaj z przykładem"
            : "Sprawdź odpowiedź"}
        </button>
        {feedback && (
          <button
            type="button"
            className="lms-button lms-secondary"
            onClick={() => {
              setPicked([]);
              setResponse("");
              setMatches({});
              setOrder(startingOrder);
              setFeedback(null);
            }}
          >
            <RotateCcw size={15} /> Od początku
          </button>
        )}
      </div>
      {feedback && (
        <div role="status" className={`lms-feedback ${feedback}`}>
          <strong>
            {feedback === "correct" ? (
              <>
                <CheckCircle2 size={16} /> Poprawna odpowiedź
              </>
            ) : feedback === "incorrect" ? (
              "Spróbuj jeszcze raz"
            ) : (
              "Przykładowe rozwiązanie"
            )}
          </strong>
          <p>{data.explanation}</p>
          {data.mode === "response" && <pre>{data.sample}</pre>}
        </div>
      )}
    </section>
  );
}

export function CopyText({ value }: { value: string }) {
  const [status, setStatus] = useState("");
  return (
    <div className="lms-copy">
      <button
        type="button"
        className="lms-button lms-secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setStatus("Skopiowano");
          } catch {
            setStatus("Zaznacz tekst i skopiuj go ręcznie.");
          }
        }}
      >
        Kopiuj
      </button>
      <span role="status">{status}</span>
    </div>
  );
}
