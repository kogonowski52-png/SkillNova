import Link from "next/link";
import type { ReactNode } from "react";
import { adminDate, num, str, type RecordData } from "@/lib/admin/data";
import { financeLabel } from "@/lib/commerce/finance-model";
import { gross } from "@/lib/commerce/model";
import "../../app/finance.css";

export const financeLinks = [
  ["Pulpit", "/administracja/finanse"],
  ["Wpłaty", "/administracja/finanse/wplaty"],
  ["Zwroty", "/administracja/zwroty"],
  ["Reklamacje", "/administracja/reklamacje"],
  ["Dokumenty", "/administracja/finanse/dokumenty"],
  ["Sprzedaż", "/administracja/finanse/ewidencja"],
  ["Koszty", "/administracja/finanse/koszty"],
  ["Rozliczenia", "/administracja/finanse/rozliczenia"],
  ["Limit", "/administracja/finanse/limit"],
  ["Ustawienia", "/administracja/finanse/ustawienia"],
] as const;

export const customerFinanceLinks = [
  ["Zamówienia", "/panel/zamowienia"],
  ["Zgłoszenia", "/panel/zgloszenia"],
  ["Reklamacje", "/panel/reklamacje"],
  ["Zwroty", "/panel/zwroty"],
  ["Moje dokumenty", "/panel/dokumenty"],
] as const;

export function FinanceNav({ admin }: { admin: boolean }) {
  return (
    <nav className="finance-nav" aria-label="Sekcje posprzedażowe">
      {(admin ? financeLinks : customerFinanceLinks).map(([label, path]) => (
        <Link key={path} href={path}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function FinanceTitle({
  title,
  intro,
  admin = false,
}: {
  title: string;
  intro: string;
  admin?: boolean;
}) {
  return (
    <header className="finance-title">
      <div>
        <p className="eyebrow">
          {admin ? "Centrum finansowe" : "Obsługa posprzedażowa"}
        </p>
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
      <span className="finance-test">Środowisko testowe</span>
    </header>
  );
}

export function FinanceCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="finance-card">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

export function FinanceMfa({ mfa }: { mfa: boolean }) {
  return (
    <div className="finance-notice">
      {mfa ? (
        "Sesja potwierdzona kodem MFA."
      ) : (
        <>
          Operacje zatwierdzające wymagają MFA.{" "}
          <Link href="/panel/ustawienia">Otwórz ustawienia bezpieczeństwa</Link>
          .
        </>
      )}
    </div>
  );
}

export function FinanceTable({
  columns,
  rows,
  empty = "Brak zapisów.",
}: {
  columns: string[];
  rows: { key: string; cells: ReactNode[] }[];
  empty?: string;
}) {
  if (!rows.length) return <p className="finance-muted">{empty}</p>;
  return (
    <div
      className="finance-table-window"
      tabIndex={0}
      role="region"
      aria-label="Tabela danych finansowych"
    >
      <table className="finance-table">
        <thead>
          <tr>
            {columns.map((column, i) => (
              <th scope="col" key={column + i}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, i) => (
                <td key={i}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FinanceFilter({
  q,
  status,
  states,
}: {
  q: string;
  status: string;
  states: string[];
}) {
  return (
    <form className="finance-actions" method="get">
      <label>
        Szukaj po numerze
        <input name="q" defaultValue={q} maxLength={100} />
      </label>
      <label>
        Status
        <select name="status" defaultValue={status}>
          <option value="">Wszystkie</option>
          {states.map((state) => (
            <option key={state} value={state}>
              {financeLabel(state)}
            </option>
          ))}
        </select>
      </label>
      <button className="finance-button" type="submit">
        Filtruj
      </button>
    </form>
  );
}

export function FinancePagination({
  path,
  page,
  total,
  q,
  status,
}: {
  path: string;
  page: number;
  total: number;
  q: string;
  status: string;
}) {
  function href(value: number) {
    return path + "?" + new URLSearchParams({ page: String(value), q, status });
  }
  return (
    <nav className="finance-actions" aria-label="Strony wyników">
      {page > 1 && <Link href={href(page - 1)}>Poprzednia</Link>}
      <span className="finance-muted">
        Wyniki {total ? (page - 1) * 20 + 1 : 0}–{Math.min(page * 20, total)} z{" "}
        {total}
      </span>
      {page * 20 < total && <Link href={href(page + 1)}>Następna</Link>}
    </nav>
  );
}

export function FinanceStatus({ value }: { value: unknown }) {
  return (
    <span className="finance-status" data-status={str(value)}>
      {financeLabel(value)}
    </span>
  );
}

export function FinanceEvents({ events }: { events: RecordData[] }) {
  return events.length ? (
    <ol className="finance-events">
      {events.map((event) => (
        <li key={str(event.id)}>
          <div>
            <strong>{financeLabel(event.status ?? event.kind)}</strong>
            <time>{adminDate(event.recorded_at, true)}</time>
          </div>
          <p>{str(event.note ?? event.body)}</p>
        </li>
      ))}
    </ol>
  ) : (
    <p className="finance-muted">Brak zdarzeń.</p>
  );
}

export function FinanceOrdersField({
  orders,
  label = "Zamówienie",
  selected,
}: {
  orders: RecordData[];
  label?: string;
  selected?: string;
}) {
  return (
    <label>
      {label}
      <select name="order" required defaultValue={selected ?? ""}>
        <option value="">Wybierz zamówienie</option>
        {orders.map((o) => (
          <option key={str(o.id)} value={str(o.id)}>
            {str(o.number)} · {gross(num(o.total_grosze))}
          </option>
        ))}
      </select>
    </label>
  );
}
