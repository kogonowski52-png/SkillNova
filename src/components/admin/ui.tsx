import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Inbox,
  Search,
} from "lucide-react";
import { adminHref } from "@/lib/admin/access";
import {
  list,
  num,
  param,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import type { Option } from "./forms";

export const statusLabels: Record<string, string> = {
  draft: "Szkic",
  coming_soon: "Zapowiedź",
  published: "Opublikowany",
  archived: "Zarchiwizowany",
  planned: "Zaplanowany",
  preparing: "W przygotowaniu",
  review: "Do recenzji",
  changes: "Wymaga poprawek",
  approved: "Zatwierdzony",
  valid: "Ważny",
  revoked: "Unieważniony",
  verified: "Zweryfikowane",
  unverified: "Do weryfikacji",
  suspended: "Zawieszone",
  new: "Nowe",
  working: "W trakcie",
  waiting: "Oczekuje na odpowiedź",
  resolved: "Rozwiązane",
  closed: "Zamknięte",
  normal: "Standardowy",
  low: "Niski",
  urgent: "Pilny",
  ready: "Sprawdzony",
  retired: "Wycofany",
  imported: "Zaimportowany",
  open: "W toku",
  passed: "Zaliczony",
  failed: "Niezaliczony",
  expired: "Czas minął",
  reviewed: "Sprawdzony",
  "expert-pending": "Do recenzji eksperckiej",
  "expert-approved": "Recenzja ekspercka",
};
export function Badge({
  status,
  children,
}: {
  status: unknown;
  children?: React.ReactNode;
}) {
  const value = typeof status === "string" ? status : "";
  const variant = [
    "published",
    "approved",
    "valid",
    "verified",
    "resolved",
    "ready",
    "passed",
    "reviewed",
    "expert-approved",
  ].includes(value)
    ? "green"
    : [
          "archived",
          "revoked",
          "suspended",
          "changes",
          "urgent",
          "failed",
        ].includes(value)
      ? "red"
      : [
            "coming_soon",
            "planned",
            "preparing",
            "waiting",
            "unverified",
            "review",
            "expert-pending",
          ].includes(value)
        ? "amber"
        : "lavender";
  return (
    <span className={`adm-badge adm-badge-${variant}`}>
      <i aria-hidden="true" />
      {children ?? (statusLabels[value] || value || "—")}
    </span>
  );
}
export function PageTitle({
  title,
  description,
  kicker,
  action,
}: {
  title: string;
  description?: string;
  kicker?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="adm-title">
      <div>
        {kicker && <p className="adm-kicker">{kicker}</p>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="adm-title-actions">{action}</div>}
    </header>
  );
}
export function Card({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`adm-card ${className}`}>
      {(title || action) && (
        <header className="adm-card-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function Empty({
  children = "Brak wyników dla tych ustawień.",
}: {
  children?: React.ReactNode;
}) {
  return (
    <div className="adm-empty">
      <Inbox size={24} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
export function ReadProblem() {
  return (
    <p className="adm-message adm-error" role="alert">
      <CircleAlert size={18} /> Nie udało się odczytać danych. Odśwież stronę.
    </p>
  );
}
export type Column<Row extends RecordData = RecordData> = {
  title: string;
  cell: (row: Row) => React.ReactNode;
  compact?: boolean;
};
export function Table<Row extends RecordData>({
  columns,
  rows,
  keyOf,
  caption,
  empty,
}: {
  columns: Column<Row>[];
  rows: Row[];
  keyOf: (row: Row) => React.Key;
  caption: string;
  empty?: string;
}) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div
      className="adm-table-scroll"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className="adm-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map(({ title, compact }, index) => (
              <th
                key={index}
                scope="col"
                className={compact ? "adm-narrow" : undefined}
              >
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={keyOf(row)}>
              {columns.map(({ cell }, index) => (
                <td key={index}>{cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function withQuery(
  path: string,
  query: Query,
  overrides: Record<string, string | number | null> = {},
) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (typeof value === "string" && value) next.set(key, value);
  for (const [key, value] of Object.entries(overrides)) {
    if (value === null || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  const suffix = next.toString();
  return suffix ? `${path}?${suffix}` : path;
}
export function PageNav({
  data,
  query,
  path,
}: {
  data: RecordData;
  query: Query;
  path: string;
}) {
  const total = num(data.total);
  const page = num(data.page, 1);
  const size = num(data.size, 25);
  const end = Math.max(1, Math.ceil(total / size));
  return (
    <footer className="adm-pagination">
      <span>
        {total
          ? `${Math.min((page - 1) * size + 1, total)}–${Math.min(page * size, total)} z ${new Intl.NumberFormat("pl-PL").format(total)}`
          : "0 wyników"}
      </span>
      <div>
        {page > 1 && (
          <Link
            className="adm-icon adm-outline"
            aria-label="Poprzednia strona"
            href={withQuery(path, query, { page: page - 1 })}
          >
            <ArrowLeft size={16} />
          </Link>
        )}
        <span>
          Strona {page} z {end}
        </span>
        {page < end && (
          <Link
            className="adm-icon adm-outline"
            aria-label="Następna strona"
            href={withQuery(path, query, { page: page + 1 })}
          >
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </footer>
  );
}
export function Filters({
  path,
  query,
  search = "Szukaj",
  filters = [],
  fields = [],
  extra,
}: {
  path: string;
  query: Query;
  search?: string;
  filters?: { name: string; label: string; options: readonly Option[] }[];
  fields?: { name: string; label: string }[];
  extra?: React.ReactNode;
}) {
  return (
    <form className="adm-filters" action={path} method="get">
      <label className="adm-filter-search">
        <Search size={16} />
        <input
          aria-label={search}
          name="q"
          placeholder={search}
          defaultValue={param(query, "q")}
          maxLength={120}
        />
      </label>
      {filters.map(({ name, label, options }) => (
        <label key={name}>
          <span className="sr-only">{label}</span>
          <select name={name} defaultValue={param(query, name)}>
            <option value="">{label}</option>
            {options.map(([id, text]) => (
              <option key={id} value={id}>
                {text}
              </option>
            ))}
          </select>
        </label>
      ))}
      {fields.map(({ name, label }) => (
        <label key={name}>
          <span className="sr-only">{label}</span>
          <input
            name={name}
            defaultValue={param(query, name)}
            placeholder={label}
            maxLength={80}
          />
        </label>
      ))}
      <button className="adm-button adm-secondary" type="submit">
        Filtruj
      </button>
      {extra}
    </form>
  );
}
export function DownloadCsv({ query }: { query: Query }) {
  return (
    <Link
      className="adm-button adm-secondary"
      href={withQuery(adminHref("kursy/eksport"), query, { page: null })}
    >
      <ArrowDownToLine size={16} /> Eksport CSV
    </Link>
  );
}
export function LinkButton({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: React.ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link
      className={`adm-button${secondary ? " adm-secondary" : ""}`}
      href={href}
    >
      {children}
    </Link>
  );
}
export function Tabs({
  tabs,
  active,
  path,
  query,
}: {
  tabs: readonly Option[];
  active: string;
  path: string;
  query: Query;
}) {
  return (
    <nav className="adm-tabs" aria-label="Sekcje rekordu">
      {tabs.map(([id, title]) => (
        <Link
          aria-current={active === id ? "page" : undefined}
          href={withQuery(path, query, { tab: id })}
          key={id}
        >
          {title}
        </Link>
      ))}
    </nav>
  );
}
export function listOfOptions(
  data: unknown,
  value: string,
  label: string,
): Option[] {
  return list(data).flatMap((row) =>
    typeof row[value] === "string" && typeof row[label] === "string"
      ? ([[row[value], row[label]]] as Option[])
      : [],
  );
}
