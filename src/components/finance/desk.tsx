import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import {
  adminDate,
  list,
  need,
  num,
  obj,
  param,
  str,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { financeRead } from "@/lib/commerce/finance";
import {
  claimKinds,
  documentKinds,
  expenseCategories,
  financeLabel,
  testDocumentMark,
} from "@/lib/commerce/finance-model";
import { gross, uuid } from "@/lib/commerce/model";
import { FinanceForm } from "./form";
import {
  FinanceCard,
  FinanceMfa,
  FinanceNav,
  FinanceOrdersField,
  FinanceStatus,
  FinanceTable,
  FinanceTitle,
} from "./shared";

export const option = (source: Record<string, string>) =>
  Object.entries(source).map(([key, text]) => (
    <option key={key} value={key}>
      {text}
    </option>
  ));
export const orderLink = (id: unknown, number: unknown) => (
  <Link href={"/administracja/zamowienia/" + str(id)}>{str(number)}</Link>
);

const metrics = [
  ["ordered", "Wartość zamówień", "Złożone zamówienia testowe"],
  ["paid", "Potwierdzone wpłaty", "Zdarzenia z rejestru płatności"],
  ["refunds", "Zrealizowane zwroty", "Rozliczone w symulatorze"],
  ["reserved", "Zwroty oczekujące", "Kwoty zarezerwowane"],
  ["overpaid", "Nadpłaty", "Odrębne wpłaty"],
  ["fees", "Prowizje", "Dopasowane w raportach"],
  ["payouts", "Wypłaty", "Zapisane w raportach testowych"],
  ["expenses", "Zweryfikowane koszty", "Bez kategorii prowizji"],
  [
    "balance",
    "Saldo do uzgodnienia",
    "Wpłaty po potrąceniu zwrotów, prowizji i wypłat",
  ],
  [
    "result",
    "Informacyjny wynik po kosztach",
    "Przepływ po zwrotach i udokumentowanych kosztach",
  ],
  ["average", "Średnie opłacone zamówienie", "Wpłaty główne"],
  ["rate", "Udział kwoty zwrotów", "Względem potwierdzonych wpłat"],
] as const;
const intervals = [
  ["day", "Dni"],
  ["week", "Tygodnie"],
  ["month", "Miesiące"],
  ["quarter", "Kwartały"],
] as const;

export async function FinanceDashboard({ query }: { query: Query }) {
  await need("sales_ops");
  const period = param(query, "okres", "day");
  const data = obj(await financeRead("summary", { period }));
  const paid = num(data.paid);
  const fees = num(data.fees);
  const refunds = num(data.refunds);
  const values: RecordData = {
    ...data,
    balance: paid - refunds - fees - num(data.payouts),
    result: paid - refunds - num(data.expenses) - fees,
    rate: paid ? (100 * refunds) / paid : 0,
  };
  const series = list(data.chart);
  const ceiling = Math.max(
    1,
    ...series.flatMap((x) => [num(x.payments), num(x.refunds)]),
  );
  return (
    <div className="finance-stack">
      <FinanceTitle
        admin
        title="Pulpit finansowy"
        intro="Wpłaty, zwroty, rozliczenia i ewidencja na podstawie zapisów testowych."
      />
      <FinanceNav admin />
      <div className="finance-metrics">
        {metrics.map(([key, label, description]) => (
          <div className="finance-stat" key={key}>
            <span>{label}</span>
            <strong>
              {Object.hasOwn(data, "ordered")
                ? key === "rate"
                  ? num(values.rate).toLocaleString("pl-PL", {
                      maximumFractionDigits: 1,
                    }) + "%"
                  : gross(num(values[key]))
                : "—"}
            </strong>
            <small>{description}</small>
          </div>
        ))}
      </div>
      <FinanceCard title="Wpłaty i zwroty w czasie">
        <nav className="finance-nav" aria-label="Zakres wykresu">
          {intervals.map(([id, label]) => (
            <Link
              key={id}
              href={"/administracja/finanse?okres=" + id}
              aria-current={id === period ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <p className="finance-muted">
          Fiolet oznacza wpłaty, koral oznacza zwroty.
        </p>
        <div className="finance-chart" aria-label="Wykres wpłat i zwrotów">
          {series.map((item) => (
            <div key={str(item.date)}>
              <div
                className="finance-chart-bars"
                title={
                  str(item.date) +
                  " · wpłaty " +
                  gross(num(item.payments)) +
                  " · zwroty " +
                  gross(num(item.refunds))
                }
              >
                <span
                  style={{
                    height:
                      Math.max(1, (100 * num(item.payments)) / ceiling) + "%",
                  }}
                />
                <span
                  style={{
                    height:
                      Math.max(1, (100 * num(item.refunds)) / ceiling) + "%",
                  }}
                />
              </div>
              <span>{str(item.date).slice(5)}</span>
            </div>
          ))}
        </div>
        <details>
          <summary>Dane wykresu</summary>
          <FinanceTable
            columns={["Początek okresu", "Wpłaty", "Zwroty"]}
            rows={series.map((row) => ({
              key: str(row.date),
              cells: [
                str(row.date),
                gross(num(row.payments)),
                gross(num(row.refunds)),
              ],
            }))}
          />
        </details>
      </FinanceCard>
      <div className="finance-columns">
        <FinanceCard title="Sprzedaż według produktów">
          <FinanceTable
            columns={["Produkt", "Sztuki", "Wartość"]}
            rows={list(data.products).map((row) => ({
              key: str(row.product_id) + str(row.title),
              cells: [str(row.title), num(row.orders), gross(num(row.amount))],
            }))}
          />
        </FinanceCard>
        <FinanceCard title="Sprzedaż według kategorii">
          <FinanceTable
            columns={["Kategoria", "Wartość"]}
            rows={list(data.categories).map((row) => ({
              key: str(row.category),
              cells: [str(row.category), gross(num(row.amount))],
            }))}
          />
        </FinanceCard>
      </div>
    </div>
  );
}

const deskPages: Record<string, [string, string]> = {
  wplaty: [
    "Wpłaty i nadpłaty",
    "Zdarzenia potwierdzone w izolowanym środowisku testowym.",
  ],
  dokumenty: [
    "Dokumenty sprzedażowe",
    "Wersjonowane dokumenty zachowują dane pierwotnego zamówienia.",
  ],
  ewidencja: [
    "Ewidencja sprzedaży",
    "Wpisy przychodu należnego i powiązane korekty.",
  ],
  koszty: [
    "Ewidencja kosztów",
    "Udokumentowane wydatki i stopień ich weryfikacji.",
  ],
  rozliczenia: [
    "Uzgadnianie operatora",
    "Import syntetycznych raportów, prowizje, wypłaty i rozbieżności.",
  ],
  limit: [
    "Monitor limitu kwartalnego",
    "Informacyjny przychód należny według zapisanych wersji limitu.",
  ],
  ustawienia: [
    "Polityki testowe",
    "Wersje profilu sprzedawcy, terminów obsługi i zasad retencji.",
  ],
};

const money = (row: RecordData) => gross(num(row.amount_grosze));
const dateInput = (
  <label>
    Data zapisu
    <input name="date" type="date" required />
  </label>
);
const reasonInput = (
  <label>
    Uzasadnienie
    <textarea name="reason" minLength={8} maxLength={600} required />
  </label>
);
const evidenceInput = (
  <label>
    Źródło lub dokument
    <input name="evidence" minLength={8} maxLength={250} required />
  </label>
);

export async function FinanceDeskPage({
  section,
  query,
}: {
  section: string;
  query: Query;
}) {
  const page = deskPages[section];
  if (!page) notFound();
  const { mfa, account } = await need("sales_ops");
  const data = await financeRead(
    (
      {
        wplaty: "payments",
        dokumenty: "documents",
        ewidencja: "sales",
        koszty: "expenses",
        rozliczenia: "settlements",
        limit: "quarters",
        ustawienia: "configuration",
      } as Record<string, string>
    )[section],
    {
      q: param(query, "q"),
      status: param(query, "status"),
      page: param(query, "page"),
    },
  );
  const rows = list(data);
  const orders = ["dokumenty", "ewidencja"].includes(section)
    ? list(await financeRead("orders"))
    : [];
  const config =
    section === "rozliczenia"
      ? obj(await financeRead("configuration"))
      : obj(data);
  return (
    <div className="finance-stack">
      <FinanceTitle admin title={page[0]} intro={page[1]} />
      <FinanceNav admin />
      <FinanceMfa mfa={mfa} />
      {section === "wplaty" && (
        <FinanceCard title="Potwierdzone wpłaty">
          <form className="finance-actions" method="get">
            <label>
              Numer zamówienia
              <input name="q" defaultValue={param(query, "q")} />
            </label>
            <label>
              Rodzaj wpłaty
              <select name="status" defaultValue={param(query, "status")}>
                <option value="">Wszystkie</option>
                {option({
                  applied: "Wpłata główna",
                  duplicate_payment: "Nadpłata",
                  late_payment: "Spóźniona wpłata",
                  different_payment: "Odrębna wpłata",
                })}
              </select>
            </label>
            <button className="finance-button">Filtruj wpłaty</button>
          </form>
          <FinanceTable
            columns={[
              "Zamówienie",
              "Operator",
              "Wpłata",
              "Kwota",
              "Dostępna do zwrotu",
              "Akcja",
            ]}
            rows={rows.map((row) => ({
              key: str(row.event_id),
              cells: [
                orderLink(row.order_id, row.order_number),
                str(row.provider),
                <FinanceStatus key="status" value={row.outcome} />,
                money(row),
                gross(num(row.remaining)),
                <Link
                  key="r"
                  href={
                    "/administracja/zwroty?zamowienie=" +
                    str(row.order_id) +
                    "&platnosc=" +
                    str(row.event_id)
                  }
                >
                  Rozpatrz zwrot
                </Link>,
              ],
            }))}
          />
        </FinanceCard>
      )}
      {section === "dokumenty" && (
        <>
          <FinanceCard title="Wystawione dokumenty">
            <DocumentList rows={rows} admin />
          </FinanceCard>
          <FinanceCard title="Przygotuj dokument testowy">
            <FinanceForm operation="document_issue" submit="Wystaw z MFA">
              <input type="hidden" name="key" value={randomUUID()} />
              <FinanceOrdersField
                orders={orders}
                selected={param(query, "zamowienie")}
              />
              <label>
                Typ dokumentu
                <select name="kind">{option(documentKinds)}</select>
              </label>
              <label>
                Typ kupującego
                <select name="customerType">
                  {option({ consumer: "Konsument B2C", business: "Firma B2B" })}
                </select>
              </label>
              <label>
                Dokument pierwotny do korekty
                <select name="original" defaultValue={param(query, "oryginal")}>
                  <option value="">Wybierz dokument</option>
                  {rows.map((d) => (
                    <option key={str(d.id)} value={str(d.id)}>
                      TEST-KV-{num(d.number)} · {str(d.order_number)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Identyfikator zakończonego zwrotu
                <input name="refund" defaultValue={param(query, "zwrot")} />
              </label>
              <label>
                Identyfikator wniosku o dokument
                <input name="claim" defaultValue={param(query, "sprawa")} />
              </label>
              <label>
                Opis korekty
                <textarea name="reason" maxLength={600} />
              </label>
            </FinanceForm>
          </FinanceCard>
        </>
      )}
      {section === "ewidencja" && (
        <>
          <FinanceCard title="Zapisane wpisy i wartości narastające">
            <form action="/administracja/finanse/eksport" method="post">
              <button className="finance-button">Pobierz CSV z MFA</button>
            </form>
            <FinanceTable
              columns={[
                "Data",
                "Zamówienie",
                "Rodzaj",
                "Kwota",
                "Narastająco",
                "Źródło",
                "Dokument",
              ]}
              rows={rows.map((row) => ({
                key: str(row.id),
                cells: [
                  str(row.effective_on),
                  str(row.order_number, "Inne źródło"),
                  financeLabel(row.kind),
                  money(row),
                  gross(num(row.accumulated)),
                  str(row.evidence),
                  row.document_id ? (
                    <Link
                      key="d"
                      href={
                        "/administracja/finanse/dokumenty/" +
                        str(row.document_id)
                      }
                    >
                      Otwórz
                    </Link>
                  ) : (
                    "—"
                  ),
                ],
              }))}
            />
          </FinanceCard>
          <FinanceCard title="Dodaj zapis z dowodem">
            <FinanceForm operation="sale_register" submit="Zapisz z MFA">
              <label>
                Rodzaj wpisu
                <select name="kind">
                  {option({
                    accrued: "Przychód z opłaconego zamówienia",
                    outside: "Inne źródło",
                    correction: "Korekta wpisu",
                  })}
                </select>
              </label>
              <label>
                Powiązane zamówienie
                <select name="order">
                  <option value="">Wybierz, jeśli dotyczy</option>
                  {orders.map((o) => (
                    <option key={str(o.id)} value={str(o.id)}>
                      {str(o.number)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Dokument sprzedażowy (UUID)
                <input
                  name="document"
                  defaultValue={param(query, "dokument")}
                />
              </label>
              <label>
                Wpis pierwotny
                <select name="original">
                  <option value="">Wybierz dla korekty</option>
                  {rows
                    .filter((r) => r.kind !== "correction")
                    .map((r) => (
                      <option key={str(r.id)} value={str(r.id)}>
                        {str(r.effective_on)} · {money(r)} · {str(r.evidence)}
                      </option>
                    ))}
                </select>
              </label>
              {dateInput}
              <label>
                Kwota PLN (korekta może być ujemna)
                <input name="amount" inputMode="decimal" required />
              </label>
              {evidenceInput}
            </FinanceForm>
          </FinanceCard>
        </>
      )}
      {section === "koszty" && (
        <>
          <FinanceCard title="Wydatki według dokumentów">
            <FinanceTable
              columns={[
                "Data",
                "Kategoria",
                "Opis",
                "Kwota",
                "Dokument",
                "Weryfikacja",
              ]}
              rows={rows.map((row) => ({
                key: str(row.id),
                cells: [
                  str(row.effective_on),
                  expenseCategories[
                    row.category as keyof typeof expenseCategories
                  ] ?? "",
                  str(row.description),
                  money(row),
                  str(row.evidence),
                  row.verified_at ? (
                    "Sprawdzony"
                  ) : (
                    <FinanceForm
                      key={str(row.id)}
                      operation="expense_verify"
                      submit="Zweryfikuj z MFA"
                    >
                      <input type="hidden" name="id" value={str(row.id)} />
                    </FinanceForm>
                  ),
                ],
              }))}
            />
          </FinanceCard>
          <FinanceCard title="Dodaj koszt">
            <FinanceForm operation="expense_add" submit="Zapisz koszt">
              <label>
                Kategoria
                <select name="kind">{option(expenseCategories)}</select>
              </label>
              {dateInput}
              <label>
                Kwota PLN
                <input name="amount" inputMode="decimal" required />
              </label>
              <label>
                Opis
                <textarea name="body" minLength={8} maxLength={250} required />
              </label>
              {evidenceInput}
            </FinanceForm>
          </FinanceCard>
        </>
      )}
      {section === "rozliczenia" && (
        <>
          <FinanceCard title="Import syntetycznego raportu">
            <p>
              Plik testowy rozlicza wpłaty, zwroty, prowizje, wypłaty i korekty.
              Kwoty w pliku podaj w groszach.
            </p>
            <FinanceForm
              operation="settlement"
              submit="Pokaż różnice"
              settlement
            >
              <label>
                Operator
                <select name="provider">
                  {option({
                    simulator: "Symulator",
                    local_gateway: "Bramka laboratoryjna",
                    hotpay: "HotPay offline",
                  })}
                </select>
              </label>
              <label>
                Konto testowe operatora
                <select name="account">
                  <option value="">Wspólny symulator</option>
                  {list(config.accounts).map((a) => (
                    <option key={str(a.id)} value={str(a.id)}>
                      {str(a.provider)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Saldo początkowe PLN
                <input name="opening" inputMode="decimal" defaultValue="0,00" />
              </label>
            </FinanceForm>
          </FinanceCard>
          <FinanceCard title="Zapisane partie">
            <FinanceTable
              columns={[
                "Data",
                "Operator",
                "Saldo początkowe",
                "Różnice",
                "Raport",
              ]}
              rows={rows.map((row) => ({
                key: str(row.id),
                cells: [
                  adminDate(row.created_at, true),
                  str(row.provider),
                  gross(num(row.opening_grosze)),
                  num(row.differences),
                  <Link
                    key="r"
                    href={"/administracja/finanse/rozliczenie/" + str(row.id)}
                  >
                    Otwórz rozliczenie
                  </Link>,
                ],
              }))}
            />
          </FinanceCard>
        </>
      )}
      {section === "limit" && (
        <>
          <FinanceCard title="Bieżący kwartał i historia limitów">
            <p>
              Rozliczenie według strefy Europe/Warsaw. Ocena wpisów i korekt
              wymaga odbioru rozliczeniowego.
            </p>
            <FinanceTable
              columns={[
                "Kwartał",
                "Należne z ewidencji",
                "Pozostałe wpisy monitora",
                "Limit",
                "Pozostało",
                "Wykorzystanie",
              ]}
              rows={rows.map((row) => {
                const used = num(row.register) + num(row.prior);
                const ceiling = num(row.ceiling);
                const percent = ceiling ? (used * 100) / ceiling : 0;
                const threshold = [100, 95, 85, 70].find(
                  (step) => percent >= step,
                );
                return {
                  key: str(row.start),
                  cells: [
                    num(row.year) + " / " + num(row.quarter),
                    gross(num(row.register)),
                    gross(num(row.prior)),
                    ceiling ? (
                      <Link key="source" href={str(row.source)}>
                        {gross(ceiling)} · v{num(row.revision)}
                        {row.approved ? "" : " · projekt"}
                      </Link>
                    ) : (
                      "Brak ustawienia"
                    ),
                    ceiling ? gross(Math.max(0, ceiling - used)) : "—",
                    ceiling ? (
                      <span
                        key="use"
                        className={threshold ? "finance-warning" : undefined}
                      >
                        {percent.toLocaleString("pl-PL", {
                          maximumFractionDigits: 1,
                        })}
                        %{threshold ? " · próg " + threshold + "%" : ""}
                      </span>
                    ) : (
                      "—"
                    ),
                  ],
                };
              })}
            />
            <p>
              <Link href="/administracja/platnosci/limit">
                Otwórz wersjonowaną konfigurację limitu i wpisy z innych źródeł
              </Link>
            </p>
          </FinanceCard>
        </>
      )}
      {section === "ustawienia" && (
        <>
          <FinanceCard title="Wersje polityk">
            <FinanceTable
              columns={["Rodzaj", "Wersja", "Termin w dniach", "Opis", "Stan"]}
              rows={list(config.policies).map((row) => ({
                key: str(row.id),
                cells: [
                  claimKinds[row.kind as keyof typeof claimKinds] ??
                    str(row.kind),
                  num(row.revision),
                  row.response_days === null
                    ? "Do ustalenia"
                    : num(row.response_days),
                  str(row.description),
                  row.approved_at ? "Zatwierdzono w testach" : "Projekt",
                ],
              }))}
            />
            {account.role === "superadmin" && (
              <FinanceForm operation="policy_set" submit="Dodaj wersję z MFA">
                <label>
                  Zakres
                  <select name="kind">
                    {option({
                      ...claimKinds,
                      retention: "Retencja",
                      sales_pause: "Propozycja pauzy sprzedaży",
                    })}
                  </select>
                </label>
                <label>
                  Termin odpowiedzi w dniach
                  <input name="days" type="number" min={1} max={365} />
                </label>
                {reasonInput}
                <label>
                  Potwierdzam tę wersję dla testów
                  <input name="approved" type="checkbox" />
                </label>
              </FinanceForm>
            )}
          </FinanceCard>
          <FinanceCard title="Profil sprzedawcy do wzorów">
            <p>
              {str(
                obj(config.seller).label,
                "Brak zatwierdzonych danych sprzedawcy.",
              )}
            </p>
            {account.role === "superadmin" && (
              <FinanceForm
                operation="seller_set"
                submit="Dodaj profil testowy z MFA"
              >
                <label>
                  Nazwa profilu testowego
                  <input name="label" minLength={2} maxLength={120} required />
                </label>
                <label>
                  Nota rozliczeniowa
                  <textarea
                    name="reason"
                    minLength={2}
                    maxLength={250}
                    required
                  />
                </label>
              </FinanceForm>
            )}
          </FinanceCard>
        </>
      )}
    </div>
  );
}

export function DocumentList({
  rows,
  admin = false,
}: {
  rows: RecordData[];
  admin?: boolean;
}) {
  return (
    <FinanceTable
      columns={["Numer", "Typ", "Zamówienie", "Data", "Kwota", "Dokument"]}
      rows={rows.map((row) => ({
        key: str(row.id),
        cells: [
          "TEST-KV-" + num(row.number),
          documentKinds[row.kind as keyof typeof documentKinds] ?? "",
          str(row.order_number),
          adminDate(row.issued_at),
          gross(num(row.total)),
          <Link
            key="d"
            href={
              (admin
                ? "/administracja/finanse/dokumenty/"
                : "/panel/dokumenty/") + str(row.id)
            }
          >
            Otwórz dokument
          </Link>,
        ],
      }))}
    />
  );
}

export async function SettlementDetail({ id }: { id: string }) {
  await need("sales_ops");
  if (!uuid.safeParse(id).success) notFound();
  const row = obj(await financeRead("settlement", { id }));
  if (!row.id) notFound();
  return (
    <div className="finance-stack">
      <FinanceTitle
        admin
        title="Raport rozliczenia"
        intro="Saldo otwarcia oraz wpłaty po uwzględnieniu zwrotów, prowizji, wypłat i korekt."
      />
      <FinanceNav admin />
      <FinanceCard title="Saldo wymagające uzgodnienia">
        <strong>{gross(num(row.balance))}</strong>
        <p>Saldo początkowe {gross(num(row.opening_grosze))}</p>
      </FinanceCard>
      <FinanceCard title="Szczegóły dopasowania">
        <FinanceTable
          columns={["Referencja", "Data", "Rodzaj", "Kwota", "Dopasowanie"]}
          rows={list(row.rows).map((e) => ({
            key: str(e.id),
            cells: [
              str(e.reference),
              str(e.effective_on),
              financeLabel(e.kind),
              money(e),
              <FinanceStatus key="s" value={e.match} />,
            ],
          }))}
        />
      </FinanceCard>
    </div>
  );
}

export async function DocumentDetail({
  id,
  admin,
}: {
  id: string;
  admin: boolean;
}) {
  if (admin) await need("sales_ops");
  if (!uuid.safeParse(id).success) notFound();
  const row = obj(
    await financeRead(admin ? "document" : "my_document", { id }),
  );
  if (!row.id) notFound();
  const data = obj(row.snapshot);
  const path =
    (admin ? "/administracja/finanse/dokumenty/" : "/panel/dokumenty/") + id;
  return (
    <div className="finance-stack">
      {admin && (
        <FinanceTitle
          admin
          title={documentKinds[row.kind as keyof typeof documentKinds]}
          intro={"TEST-KV-" + num(row.number)}
        />
      )}
      <FinanceNav admin={admin} />
      <FinanceCard title={"TEST-KV-" + num(row.number)}>
        <p className="finance-notice">{testDocumentMark}</p>
        <dl className="finance-kv">
          <dt>Typ</dt>
          <dd>{documentKinds[row.kind as keyof typeof documentKinds]}</dd>
          <dt>Data wystawienia</dt>
          <dd>{adminDate(row.issued_at, true)}</dd>
          <dt>Zamówienie</dt>
          <dd>{str(data.order)}</dd>
          <dt>Profil sprzedawcy</dt>
          <dd>{str(data.seller)}</dd>
          <dt>Wersja dokumentu</dt>
          <dd>{num(row.version)}</dd>
          {data.original ? (
            <>
              <dt>Dokument pierwotny</dt>
              <dd>
                <Link
                  href={
                    (admin
                      ? "/administracja/finanse/dokumenty/"
                      : "/panel/dokumenty/") + str(row.original_id)
                  }
                >
                  TEST-KV-{num(data.original)}
                </Link>
              </dd>
            </>
          ) : null}
          {data.reason ? (
            <>
              <dt>Uzasadnienie korekty</dt>
              <dd>{str(data.reason)}</dd>
            </>
          ) : null}
        </dl>
        <FinanceTable
          columns={["Pozycja", "Kwota"]}
          rows={list(data.items).map((i, index) => ({
            key: String(index),
            cells: [str(i.title), gross(num(i.amount))],
          }))}
        />
        <p>
          <strong>Łączna kwota {gross(num(data.total))}</strong>
        </p>
        <div className="finance-actions">
          <a href={path + "/plik"}>Pobierz PDF testowy</a>
          {admin && row.kind !== "correction" && (
            <Link
              href={
                "/administracja/finanse/dokumenty?zamowienie=" +
                str(row.order_id) +
                "&oryginal=" +
                id
              }
            >
              Przygotuj korektę
            </Link>
          )}
        </div>
      </FinanceCard>
    </div>
  );
}
