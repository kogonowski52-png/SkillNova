"use client";

import { useState } from "react";
import { Braces, Table2 } from "lucide-react";
import { budget, promptChoices, spreadsheetResult } from "@/domain/workshop";
import { CopyText } from "./exercises";

export function Spreadsheet() {
  const [formula, setFormula] = useState("=SUMA(C2:C5)");
  const [result, setResult] = useState<number | null | undefined>();
  const money = new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
  });
  return (
    <section className="lms-workshop">
      <div className="lms-component-label">
        <Table2 size={17} /> Symulator arkusza
      </div>
      <h3>Policz wydatki we własnej formule</h3>
      <p>
        Ten arkusz ćwiczeniowy rozpoznaje SUMA, ŚREDNIA, MIN i MAX w zakresie
        jednej kolumny oraz dodawanie i odejmowanie dwóch komórek.
      </p>
      <div
        className="lms-table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Arkusz domowego budżetu"
      >
        <table className="lms-sheet">
          <thead>
            <tr>
              <th scope="col">Wiersz</th>
              <th scope="col">A · Kategoria</th>
              <th scope="col">B · Plan (zł)</th>
              <th scope="col">C · Wydano (zł)</th>
            </tr>
          </thead>
          <tbody>
            {budget.map(([name, plan, spent], index) => (
              <tr key={name}>
                <th scope="row">{index + 2}</th>
                <td>{name}</td>
                <td>{plan}</td>
                <td>{spent}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        className="lms-formula-entry"
        onSubmit={(event) => {
          event.preventDefault();
          setResult(spreadsheetResult(formula));
        }}
      >
        <label className="lms-field lms-mono">
          Formuła
          <input
            value={formula}
            spellCheck={false}
            maxLength={100}
            onChange={(event) => {
              setFormula(event.target.value);
              setResult(undefined);
            }}
          />
        </label>
        <button className="lms-button">Oblicz</button>
      </form>
      <div role="status" className="lms-formula-result">
        {result === null ? (
          "Sprawdź nazwę funkcji lub zakres. Przykład: =SUMA(C2:C5)."
        ) : result !== undefined ? (
          <>
            <span>Wynik</span> <strong>{money.format(result)}</strong>
          </>
        ) : (
          "Zmień zakres, aby policzyć inną część budżetu."
        )}
      </div>
    </section>
  );
}

export function PromptWorkshop() {
  const [selections, setSelections] = useState([0, 0, 0, 0]);
  const prompt = promptChoices
    .map(
      ({ title, options }, index) => `${title}: ${options[selections[index]]}.`,
    )
    .join("\n");
  return (
    <section className="lms-workshop">
      <div className="lms-component-label">
        <Braces size={17} /> Warsztat promptów
      </div>
      <h3>Zbuduj polecenie z czterech części</h3>
      <p>
        Dobierz cel, kontekst, ograniczenia i format. Warsztat składa tekst
        lokalnie. Odpowiedź modelu możesz później ocenić według kryteriów
        lekcji.
      </p>
      <div className="lms-prompt-grid">
        {promptChoices.map(({ title, options }, index) => (
          <label className="lms-field" key={title}>
            {title}
            <select
              value={selections[index]}
              onChange={(event) =>
                setSelections(
                  selections.map((value, at) =>
                    at === index ? Number(event.target.value) : value,
                  ),
                )
              }
            >
              {options.map((option, i) => (
                <option key={option} value={i}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="lms-code">
        <pre>{prompt}</pre>
        <CopyText value={prompt} />
      </div>
    </section>
  );
}
