import {
  Activity,
  BadgeCheck,
  BookOpen,
  Boxes,
  ChartNoAxesColumn,
  ClipboardList,
  FileCheck2,
  Files,
  Layers,
  UserRound,
  Users,
} from "lucide-react";
import { adminHref } from "@/lib/admin/access";
import {
  adminDate,
  list,
  num,
  obj,
  param,
  readAdmin,
  str,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { Badge, Card, Empty, LinkButton, PageTitle, ReadProblem } from "./ui";

const periodLabels = [
  ["7", "Ostatnie 7 dni"],
  ["30", "Ostatnie 30 dni"],
  ["90", "Ostatnie 90 dni"],
  ["month", "Bieżący miesiąc"],
  ["custom", "Własny zakres"],
];
const series = [
  ["registrations", "Rejestracje", "#7362ec"],
  ["learning", "Aktywność edukacyjna", "#147d91"],
  ["completed", "Ukończenia", "#2b9069"],
  ["attempts", "Podejścia", "#bf6d30"],
  ["certificates", "Certyfikaty", "#ac4580"],
] as const;
const toDate = (date: Date) => date.toISOString().slice(0, 10);
function period(query: Query) {
  const type = param(query, "period", "30");
  const defaultEnd = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const endDate = new Date(`${defaultEnd}T00:00:00Z`);
  if (type === "custom") {
    const from = param(query, "from"),
      to = param(query, "to");
    const span = (Date.parse(to) - Date.parse(from)) / 86400000;
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(from) &&
      /^\d{4}-\d{2}-\d{2}$/.test(to) &&
      span >= 0 &&
      span <= 366
    )
      return { type, from, to };
  }
  if (type === "month")
    return { type, from: `${defaultEnd.slice(0, 7)}-01`, to: defaultEnd };
  endDate.setUTCDate(
    endDate.getUTCDate() - (type === "7" ? 6 : type === "90" ? 89 : 29),
  );
  return { type, from: toDate(endDate), to: defaultEnd };
}
function Trend({
  rows,
  from,
  to,
}: {
  rows: RecordData[];
  from: string;
  to: string;
}) {
  if (!rows.length)
    return <Empty>W tym okresie nie zarejestrowano zdarzeń.</Empty>;
  const first = new Date(`${from}T00:00:00Z`).getTime();
  const dayCount =
    Math.floor((new Date(`${to}T00:00:00Z`).getTime() - first) / 86400000) + 1;
  const stats = new Map(
    rows.map((row) => [`${row.name}:${row.day}`, num(row.count)]),
  );
  const peak = Math.max(1, ...rows.map((row) => num(row.count)));
  const maxY = Math.max(4, Math.ceil(peak / 4) * 4);
  return (
    <div className="adm-chart">
      <svg
        viewBox="0 0 640 228"
        role="img"
        aria-label="Wykres dziennych rejestracji, postępów, podejść i certyfikatów"
      >
        {[0, 1, 2, 3, 4].map((step) => (
          <g key={step}>
            <line
              x1="38"
              x2="619"
              y1={193 - step * 41}
              y2={193 - step * 41}
              stroke="var(--adm-line)"
            />
            <text x="0" y={197 - step * 41}>
              {(maxY * step) / 4}
            </text>
          </g>
        ))}
        <text x="38" y="218">
          {adminDate(from)}
        </text>
        <text x="619" y="218" textAnchor="end">
          {adminDate(to)}
        </text>
        {series.map(([key, label, stroke]) => {
          if (!rows.some((row) => row.name === key)) return null;
          const days = Array.from({ length: dayCount }, (_, index) =>
            toDate(new Date(first + index * 86400000)),
          );
          const points = days.map((day, index) => [
            38 + (index * 581) / Math.max(1, dayCount - 1),
            193 - ((stats.get(`${key}:${day}`) ?? 0) * 164) / maxY,
          ]);
          return (
            <g key={key}>
              <title>{label}</title>
              <polyline
                fill="none"
                stroke={stroke}
                strokeWidth="2.7"
                strokeLinejoin="round"
                points={points.map((values) => values.join(",")).join(" ")}
              />
              {points
                .filter(([, y]) => y < 193)
                .map(([x, y]) => (
                  <circle
                    key={x}
                    cx={x}
                    cy={y}
                    r={dayCount < 32 ? 3 : 2}
                    fill={stroke}
                  />
                ))}
            </g>
          );
        })}
      </svg>
      <div className="adm-chart-labels">
        {series.map(([key, label, color]) => (
          <span key={key}>
            <i style={{ background: color }} />
            {label}{" "}
            <b>
              {rows
                .filter((row) => row.name === key)
                .reduce((sum, row) => sum + num(row.count), 0)}
            </b>
          </span>
        ))}
      </div>
    </div>
  );
}
function Bars({
  rows,
  max,
}: {
  rows: { title: string; count: number }[];
  max: number;
}) {
  if (!rows.length) return <Empty>Brak danych dla wybranego okresu.</Empty>;
  return (
    <div className="adm-bars">
      {rows.map(({ title, count }) => (
        <div key={title}>
          <p>
            <span>{title}</span>
            <b>{count}</b>
          </p>
          <div
            className="adm-progress"
            role="meter"
            aria-label={title}
            aria-valuenow={count}
            aria-valuemin={0}
            aria-valuemax={max}
          >
            <span style={{ width: `${(count * 100) / Math.max(1, max)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export async function Dashboard({
  query,
  report = false,
}: {
  query: Query;
  report?: boolean;
}) {
  const { type, from, to } = period(query);
  const { data, failed } = await readAdmin("admin_desk", "dashboard", {
    from,
    to,
  });
  const result = obj(data),
    counts = obj(result.counts),
    categories = list(result.categories).map((row) => ({
      title: str(row.name),
      count: num(row.count),
    }));
  const cards = [
    [Users, "Użytkownicy", num(counts.users), "Zarejestrowane konta"],
    [
      BookOpen,
      "Katalog kursów",
      num(counts.courses),
      `${num(counts.published)} opublikowanych · ${num(counts.planned)} zapowiedzi`,
    ],
    [
      Layers,
      "Moduły i lekcje",
      num(counts.lessons),
      `${num(counts.real_modules)} modułów z treścią`,
    ],
    [Files, "Materiały", num(counts.materials), "Udostępnione pliki"],
    [
      Activity,
      "Rozpoczęte kursy",
      num(counts.started),
      `${num(counts.completed)} ukończonych programów`,
    ],
    [FileCheck2, "Podejścia", num(counts.attempts), "Quizy i egzaminy"],
    [
      BadgeCheck,
      "Certyfikaty",
      num(counts.certificates),
      "Wystawione dokumenty",
    ],
    [ClipboardList, "Zgłoszenia", num(counts.support), "Sprawy w toku"],
  ] as const;
  const readiness = [
    ["Opublikowane", "published"],
    ["Zapowiedzi", "planned"],
    ["Szkice", "draft"],
    ["Zarchiwizowane", "archived"],
  ].map(([title, key]) => ({ title, count: num(counts[key]) }));
  return (
    <div className="adm-stack">
      <div className="adm-dashboard-title">
        <PageTitle
          kicker="Centrum zarządzania"
          title={report ? "Raporty akademii" : "Pulpit administratora"}
          description="Przygotowanie katalogu, aktywność kursantów i sprawy do obsługi."
          action={
            <>
              {result.test_issuer === true && (
                <Badge status="planned">Środowisko testowe</Badge>
              )}
              <LinkButton href={adminHref("gotowosc")} secondary>
                <ClipboardList size={16} /> Gotowość katalogu
              </LinkButton>
            </>
          }
        />
        <form
          className="adm-period"
          action={adminHref(report ? "raporty" : "")}
        >
          <div className="adm-inline">
            <label>
              <span className="sr-only">Okres raportu</span>
              <select name="period" defaultValue={type}>
                {periodLabels.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Od</span>
              <input type="date" name="from" defaultValue={from} />
            </label>
            <label>
              <span>Do</span>
              <input type="date" name="to" defaultValue={to} />
            </label>
            <button className="adm-button adm-secondary">Pokaż</button>
          </div>
          <span className="adm-meta">
            Daty „Od” i „Do” obowiązują dla własnego zakresu.
          </span>
        </form>
      </div>
      {failed ? (
        <ReadProblem />
      ) : (
        <>
          <div className="adm-dashboard-grid">
            {cards.map(([Icon, label, count, description]) => (
              <article className="adm-stat" key={label}>
                <header>
                  <i>
                    <Icon size={16} />
                  </i>
                  {label}
                </header>
                <strong>{new Intl.NumberFormat("pl-PL").format(count)}</strong>
                <small>{description}</small>
              </article>
            ))}
          </div>
          <div className="adm-columns">
            <Card
              title="Aktywność akademii"
              description={`${adminDate(from)} – ${adminDate(to)} · zmiany postępu lekcji i zdarzenia rejestrowane w bazie`}
              action={<ChartNoAxesColumn size={18} />}
            >
              <Trend rows={list(result.trends)} from={from} to={to} />
            </Card>
            <Card
              title="Stan katalogu"
              description="Wszystkie rekordy według widoczności"
              action={<Boxes size={18} />}
            >
              <Bars rows={readiness} max={Math.max(1, num(counts.courses))} />
            </Card>
          </div>
          <div className="adm-columns">
            <Card
              title="Zainteresowanie kategoriami"
              description="Liczba zapisów na kursy w okresie"
              action={<UserRound size={18} />}
            >
              <Bars
                rows={categories}
                max={Math.max(1, ...categories.map((row) => row.count))}
              />
            </Card>
            <Card
              title="Sprzedaż"
              description="Dane pojawią się po podłączeniu operatora płatności."
            >
              <div className="adm-card-body">
                <Badge status="planned">Zaplanowana integracja</Badge>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
