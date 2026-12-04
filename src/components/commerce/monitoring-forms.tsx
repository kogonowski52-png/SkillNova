"use client";

import { useActionState } from "react";
import { saveLimit, saveReportingEntry } from "@/lib/commerce/admin-actions";
import { reportingLabels } from "@/lib/commerce/monitoring";

export function LimitForms({ year }: { year: number }) {
  const [cap, capAction, capPending] = useActionState(saveLimit, {});
  const [entry, entryAction, entryPending] = useActionState(
    saveReportingEntry,
    {},
  );
  return (
    <div className="sale-double">
      <form className="sale-filters sale-setting" action={capAction}>
        <h2>Nowa wersja limitu</h2>
        <label>
          Rok
          <input
            name="year"
            type="number"
            min="2026"
            max="2100"
            required
            defaultValue={year}
          />
        </label>
        <label>
          Limit kwartalny w zł
          <input
            name="amount"
            inputMode="decimal"
            required
            placeholder="10813,50"
          />
        </label>
        <label className="sale-inline-input">
          <input name="approval" type="checkbox" /> Oznacz wersję jako
          sprawdzoną na potrzeby testu
        </label>
        {cap.error && <p role="alert">{cap.error}</p>}
        {cap.notice && <p role="status">{cap.notice}</p>}
        <button className="adm-button" disabled={capPending}>
          Zapisz wersję
        </button>
      </form>
      <form className="sale-filters sale-setting" action={entryAction}>
        <h2>Wpis z dokumentu testowego</h2>
        <label>
          Rodzaj
          <select name="kind">
            {Object.entries(reportingLabels).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kwota w zł
          <input name="amount" inputMode="decimal" required />
        </label>
        <label>
          Data ujęcia
          <input name="date" type="date" required />
        </label>
        <label>
          Opis dokumentu
          <input
            name="note"
            required
            minLength={8}
            maxLength={180}
            placeholder="Identyfikator dokumentu testowego"
          />
        </label>
        {entry.error && <p role="alert">{entry.error}</p>}
        {entry.notice && <p role="status">{entry.notice}</p>}
        <button className="adm-button" disabled={entryPending}>
          Dodaj wpis
        </button>
      </form>
    </div>
  );
}
