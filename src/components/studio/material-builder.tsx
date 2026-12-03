"use client";
import { useState } from "react";

const example = {
  workbooks: [
    {
      name: "dane-do-cwiczenia",
      sheets: [
        {
          title: "Zadanie",
          rows: [
            ["Podstawa", "Wynik"],
            [18, { formula: "A2*3", value: 54 }],
          ],
        },
      ],
    },
  ],
  csv: [
    {
      name: "dane-zrodlowe",
      rows: [
        ["Pozycja", "Kwota"],
        ["A", 18],
      ],
    },
  ],
  documents: [
    {
      name: "instrukcja",
      title: "Instrukcja ćwiczenia",
      sections: [
        {
          title: "Krok 1",
          paragraphs: ["Zaznacz dane, a następnie oblicz wartość pozycji."],
        },
      ],
    },
  ],
  slides: [
    {
      name: "omowienie",
      title: "Omówienie",
      slides: [
        {
          title: "Cel",
          lines: ["Porównaj wartość obliczoną z wynikiem kontrolnym."],
        },
      ],
    },
  ],
};

export function MaterialBuilder() {
  const [spec, setSpec] = useState(JSON.stringify(example, null, 2));
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  return (
    <form
      className="adm-form adm-form-stack"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setStatus("");
        try {
          const answer = await fetch("/administracja/studio/narzedzia/plik", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: spec,
          });
          if (!answer.ok) {
            const body = await answer.json();
            setStatus(body.error ?? "Nie udało się wygenerować plików.");
            return;
          }
          const url = URL.createObjectURL(await answer.blob());
          const link = document.createElement("a");
          link.href = url;
          link.download = "kursavio-materialy.zip";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          setStatus("Paczka jest gotowa do pobrania.");
        } catch {
          setStatus("Nie udało się wygenerować plików. Spróbuj ponownie.");
        } finally {
          setPending(false);
        }
      }}
    >
      <label className="adm-field">
        <span>Specyfikacja XLSX, CSV, DOCX i PPTX</span>
        <textarea
          rows={18}
          value={spec}
          onChange={(event) => setSpec(event.target.value)}
          spellCheck={false}
          required
        />
      </label>
      <div className="adm-inline">
        <button className="adm-button" type="submit" disabled={pending}>
          {pending ? "Generuję…" : "Wygeneruj ZIP"}
        </button>
        <button
          className="adm-button adm-secondary"
          type="button"
          disabled={pending}
          onClick={() => setSpec(JSON.stringify(example, null, 2))}
        >
          Wstaw przykład
        </button>
      </div>
      <p role="status">{status}</p>
    </form>
  );
}
