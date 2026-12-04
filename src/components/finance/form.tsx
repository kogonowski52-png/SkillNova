"use client";

import { useActionState, useState, type ReactNode } from "react";
import { FinanceResult, financeAction } from "@/lib/commerce/finance-actions";
import { financeLabel } from "@/lib/commerce/finance-model";
import { gross } from "@/lib/commerce/model";

const initial: FinanceResult = {};

export function FinanceForm({
  operation,
  submit,
  children,
  settlement,
}: {
  operation: string;
  submit: string;
  children: ReactNode;
  settlement?: boolean;
}) {
  const [result, action, pending] = useActionState(
    financeAction.bind(null, operation),
    initial,
  );
  const [csv, setCsv] = useState("");
  const rows = Array.isArray(result.data?.rows) ? result.data.rows : null;
  return (
    <form action={action} className="finance-form">
      <div className="finance-fields">{children}</div>
      {settlement && (
        <label>
          Raport operatora w formacie testowym
          <textarea
            name="rows"
            required
            value={csv}
            onChange={(event) => setCsv(event.currentTarget.value)}
            placeholder={
              "rodzaj;referencja;kwota_grosze;data\npayout;TEST-WYPLATA-1;2900;2026-12-04"
            }
          />
        </label>
      )}
      <div className="finance-actions">
        <button
          className="finance-button"
          type="submit"
          name="intent"
          value="preview"
          disabled={pending}
        >
          {pending ? "Zapisywanie…" : submit}
        </button>
        {settlement && (
          <button
            className="finance-button finance-secondary"
            type="submit"
            name="intent"
            value="commit"
            disabled={pending}
          >
            Zapisz raport z MFA
          </button>
        )}
      </div>
      {result.error && (
        <p className="commerce-alert" role="alert">
          {result.error}
        </p>
      )}
      {result.notice && (
        <p className="finance-notice" role="status">
          {result.notice}
        </p>
      )}
      {rows && (
        <div className="finance-results">
          <strong>
            Saldo z raportu {gross(Number(result.data?.balance ?? 0))}
          </strong>
          <ul>
            {rows.map((row) => (
              <li key={row.kind + row.reference}>
                {row.reference} · {financeLabel(row.kind)} · {gross(row.amount)}{" "}
                · {financeLabel(row.match)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
