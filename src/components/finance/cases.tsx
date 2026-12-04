import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import {
  adminDate,
  list,
  need,
  num,
  obj,
  param,
  queryFilters,
  str,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { financeRead } from "@/lib/commerce/finance";
import { claimFiles } from "@/lib/commerce/claim-files";
import {
  claimKinds,
  documentKinds,
  financeLabel,
} from "@/lib/commerce/finance-model";
import { gross, uuid } from "@/lib/commerce/model";
import { FinanceForm } from "./form";
import { option, orderLink } from "./desk";
import {
  FinanceCard,
  FinanceEvents,
  FinanceFilter,
  FinanceMfa,
  FinanceNav,
  FinanceOrdersField,
  FinancePagination,
  FinanceStatus,
  FinanceTable,
  FinanceTitle,
} from "./shared";

const reasons = (
  <label>
    Uzasadnienie
    <textarea name="reason" minLength={8} maxLength={600} required />
  </label>
);
const amount = (row: RecordData) => gross(num(row.amount_grosze));
const refundStates = [
  "requested",
  "review",
  "queued",
  "sent",
  "pending",
  "uncertain",
  "completed",
  "rejected",
  "failed",
];
const claimStates = ["open", "review", "answered", "closed"];

function orderItemOptions(orders: RecordData[]) {
  return orders.map((o) => (
    <optgroup key={str(o.id)} label={str(o.number)}>
      {list(o.items).map((i) => (
        <option key={str(i.id)} value={str(i.id)}>
          {str(i.title)} · {amount(i)}
        </option>
      ))}
    </optgroup>
  ));
}

export async function RefundList({
  admin,
  query,
}: {
  admin: boolean;
  query: Query;
}) {
  const staff = admin ? await need("sales_ops") : null;
  const filters = queryFilters(query, ["q", "status"]);
  const data = obj(
    await financeRead(admin ? "refunds" : "my_refunds", filters),
  );
  const orderId = uuid.safeParse(param(query, "zamowienie")).data;
  const [payments, orders] = admin
      ? await Promise.all([
          financeRead("payments", { id: orderId }),
          financeRead("orders", { id: orderId }),
        ])
      : [],
    route = admin ? "/administracja/zwroty" : "/panel/zwroty";
  return (
    <div className="finance-stack">
      {admin && (
        <FinanceTitle
          admin
          title="Zwroty"
          intro="Rezerwacje kwot, decyzje operatorów i potwierdzenia zwrotów testowych."
        />
      )}
      <FinanceNav admin={admin} />
      <FinanceCard title={admin ? "Wnioski i dyspozycje" : "Historia zwrotów"}>
        {!admin && (
          <p>
            <Link href="/panel/reklamacje?rodzaj=refund">
              Złóż wniosek o zwrot
            </Link>
          </p>
        )}
        <FinanceFilter
          q={param(query, "q")}
          status={param(query, "status")}
          states={refundStates}
        />
        <FinanceTable
          columns={[
            "Zamówienie",
            "Kwota",
            "Rodzaj wpłaty",
            "Stan",
            "Data",
            "Szczegóły",
          ]}
          rows={list(data.rows).map((row) => ({
            key: str(row.id),
            cells: [
              str(row.order_number),
              amount(row),
              financeLabel(row.outcome),
              <FinanceStatus key="s" value={row.status} />,
              adminDate(row.requested_at, true),
              <Link key="d" href={route + "/" + str(row.id)}>
                Otwórz zwrot
              </Link>,
            ],
          }))}
        />
        <FinancePagination
          path={route}
          page={num(filters.page, 1)}
          total={num(data.total)}
          q={param(query, "q")}
          status={param(query, "status")}
        />
      </FinanceCard>
      {admin && (
        <>
          <FinanceMfa mfa={staff!.mfa} />
          <FinanceCard title="Zarezerwuj kwotę zwrotu">
            <p>
              Wybierz konkretną potwierdzoną wpłatę. Zatwierdzenie wykona drugi
              operator.
            </p>
            <FinanceForm operation="refund_reserve" submit="Zarezerwuj zwrot">
              <input type="hidden" name="key" value={randomUUID()} />
              <label>
                Potwierdzona wpłata
                <select
                  name="paymentRef"
                  required
                  defaultValue={
                    list(payments)
                      .map((row) => [row.provider, row.event_id, row.order_id])
                      .find((row) => row[1] === param(query, "platnosc"))
                      ?.join(":") ?? ""
                  }
                >
                  <option value="">Wybierz wpłatę</option>
                  {list(payments)
                    .filter((p) => num(p.remaining) > 0)
                    .map((p) => (
                      <option
                        key={str(p.event_id)}
                        value={[p.provider, p.event_id, p.order_id].join(":")}
                      >
                        {str(p.order_number)} · {financeLabel(p.outcome)} ·{" "}
                        {gross(num(p.remaining))}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Zakres
                <select name="mode">
                  {option({
                    amount: "Korekta kwoty lub nadpłata",
                    order: "Całe zamówienie lub pakiet",
                    item: "Pojedyncza pozycja",
                  })}
                </select>
              </label>
              <label>
                Pozycja zamówienia
                <select name="item">
                  <option value="">Wskaż tylko dla zwrotu pozycji</option>
                  {orderItemOptions(list(orders))}
                </select>
              </label>
              <label>
                Kwota PLN (wymagana dla korekty)
                <input name="amount" inputMode="decimal" />
              </label>
              <label>
                Powiązana reklamacja (UUID)
                <input name="claim" defaultValue={param(query, "sprawa")} />
              </label>
              {reasons}
              <label>
                Cofnij dostęp z właściwej pozycji po pełnym zwrocie
                <input type="checkbox" name="revoke" />
              </label>
            </FinanceForm>
          </FinanceCard>
        </>
      )}
    </div>
  );
}

export async function RefundDetail({
  admin,
  id,
}: {
  admin: boolean;
  id: string;
}) {
  const staff = admin ? await need("sales_ops") : null;
  if (!uuid.safeParse(id).success) notFound();
  const data = obj(await financeRead(admin ? "refund" : "my_refund", { id }));
  if (!data.id) notFound();
  const state = str(data.status);
  const started = state === "requested" || state === "review";
  return (
    <div className="finance-stack">
      {admin && (
        <FinanceTitle
          admin
          title="Szczegóły zwrotu"
          intro={str(data.order_number)}
        />
      )}
      <FinanceNav admin={admin} />
      <FinanceCard title="Dyspozycja zwrotu">
        <dl className="finance-kv">
          <dt>Zamówienie</dt>
          <dd>
            {admin
              ? orderLink(data.order_id, data.order_number)
              : str(data.order_number)}
          </dd>
          <dt>Stan zwrotu</dt>
          <dd>
            <FinanceStatus value={state} />
          </dd>
          <dt>Kwota</dt>
          <dd>{amount(data)}</dd>
          <dt>Operator</dt>
          <dd>{str(data.provider)}</dd>
          <dt>Rodzaj wpłaty</dt>
          <dd>{financeLabel(data.outcome)}</dd>
          <dt>Uzasadnienie wniosku</dt>
          <dd>{str(data.reason)}</dd>
        </dl>
        {data.document ? (
          <p>
            <Link
              href={
                (admin
                  ? "/administracja/finanse/dokumenty/"
                  : "/panel/dokumenty/") + str(data.document)
              }
            >
              Potwierdzenie zwrotu testowego
            </Link>
          </p>
        ) : null}
      </FinanceCard>
      <FinanceCard title="Pozycje i wpływ na dostęp">
        <FinanceTable
          empty="Dyspozycja nie zmienia źródeł dostępu."
          columns={["Pozycja", "Kwota", "Dostęp"]}
          rows={list(data.allocations).map((a) => ({
            key: str(a.title),
            cells: [
              str(a.title),
              amount(a),
              a.revoke_access
                ? "Cofnięcie po pełnym, rozliczonym zwrocie"
                : "Pozostaje aktywny",
            ],
          }))}
        />
      </FinanceCard>
      <FinanceCard title="Historia zwrotu">
        <FinanceEvents events={list(data.events)} />
      </FinanceCard>
      {admin && (
        <FinanceCard title="Zatwierdzenie i uzgodnienie">
          <FinanceMfa mfa={staff!.mfa} />
          {started && !data.can_approve && (
            <p>Dyspozycję może zatwierdzić drugi operator.</p>
          )}
          {state === "requested" && (
            <FinanceForm operation="refund_review" submit="Przyjmij do oceny">
              <input type="hidden" name="id" value={id} />
              {reasons}
            </FinanceForm>
          )}
          {started && data.can_approve ? (
            <div className="finance-columns">
              <FinanceForm
                operation="refund_approve"
                submit="Zatwierdź i zakolejkuj z MFA"
              >
                <input type="hidden" name="id" value={id} />
                <label>
                  Scenariusz symulatora
                  <select name="scenario">
                    {option({
                      success: "Potwierdzony po przetworzeniu",
                      failed: "Nieudana realizacja",
                      uncertain: "Niejednoznaczny wynik",
                    })}
                  </select>
                </label>
                {reasons}
              </FinanceForm>
              <FinanceForm operation="refund_reject" submit="Odrzuć z MFA">
                <input type="hidden" name="id" value={id} />
                {reasons}
              </FinanceForm>
            </div>
          ) : null}
          {state === "uncertain" && (
            <FinanceForm
              operation="refund_observe"
              submit="Zleć odczyt wyniku z MFA"
            >
              <input type="hidden" name="id" value={id} />
              {reasons}
            </FinanceForm>
          )}
          {!started && state !== "uncertain" && (
            <p>Dalszy stan pochodzi z rejestru testowego.</p>
          )}
        </FinanceCard>
      )}
    </div>
  );
}

export async function ClaimList({
  admin,
  query,
}: {
  admin: boolean;
  query: Query;
}) {
  if (admin) await need("sales_support");
  const filters = queryFilters(query, ["q", "status"]);
  const [response, available] = await Promise.all([
    financeRead(admin ? "claims" : "my_claims", filters),
    financeRead(admin ? "claim_orders" : "my_orders"),
  ]);
  const data = obj(response),
    orders = list(available),
    route = admin ? "/administracja/reklamacje" : "/panel/reklamacje";
  return (
    <div className="finance-stack">
      {admin && (
        <FinanceTitle
          admin
          title="Reklamacje i odstąpienia"
          intro="Wnioski klientów, sprawy otrzymane innymi kanałami oraz historia odpowiedzi."
        />
      )}
      <FinanceNav admin={admin} />
      <FinanceCard title="Rejestr spraw">
        <FinanceFilter
          q={param(query, "q")}
          status={param(query, "status")}
          states={claimStates}
        />
        <FinanceTable
          columns={[
            "Numer",
            "Zamówienie",
            "Rodzaj",
            "Otrzymano",
            "Termin",
            "Stan",
          ]}
          rows={list(data.rows).map((row) => ({
            key: str(row.id),
            cells: [
              <Link key="id" href={route + "/" + str(row.id)}>
                SP-TEST-{num(row.number)}
              </Link>,
              str(row.order_number),
              claimKinds[row.kind as keyof typeof claimKinds] ?? "",
              adminDate(row.received_at, true),
              str(row.due_at, "Do ustalenia"),
              <FinanceStatus key="s" value={row.status} />,
            ],
          }))}
        />
        <FinancePagination
          path={route}
          page={num(filters.page, 1)}
          total={num(data.total)}
          q={param(query, "q")}
          status={param(query, "status")}
        />
      </FinanceCard>
      <FinanceCard
        title={
          admin
            ? "Zarejestruj sprawę z innego kanału"
            : "Złóż wniosek lub oświadczenie"
        }
      >
        {!admin && (
          <p>
            W panelu możesz złożyć oświadczenie i śledzić sprawę. Zgłoszenie
            otrzymane innym kanałem również może zostać zarejestrowane przez
            obsługę.
          </p>
        )}
        <FinanceForm
          operation="claim_open"
          submit={admin ? "Zarejestruj sprawę" : "Wyślij wniosek"}
        >
          <input type="hidden" name="key" value={randomUUID()} />
          <FinanceOrdersField
            orders={orders}
            selected={param(query, "zamowienie")}
          />
          <label>
            Rodzaj sprawy
            <select
              name="kind"
              defaultValue={param(query, "rodzaj") || "complaint"}
            >
              {option(claimKinds)}
            </select>
          </label>
          <label>
            Pozycja zamówienia
            <select name="item">
              <option value="">Całe zamówienie</option>
              {orderItemOptions(orders)}
            </select>
          </label>
          {admin && (
            <>
              <label>
                Kanał otrzymania
                <select name="channel">
                  {option({
                    email: "E-mail",
                    phone: "Telefon",
                    letter: "List",
                    other: "Inny kanał",
                  })}
                </select>
              </label>
              <label>
                Data i godzina otrzymania z offsetem
                <input
                  name="received"
                  placeholder="2026-12-04T15:00:00+01:00"
                />
              </label>
            </>
          )}
          <label>
            Dokument, jeśli dotyczy
            <select name="documentKind">
              {option({
                payment: documentKinds.payment,
                order: documentKinds.order,
                contract: documentKinds.contract,
                bill_sample: documentKinds.bill_sample,
                invoice_sample: documentKinds.invoice_sample,
              })}
            </select>
          </label>
          <label>
            Typ kupującego (dla dokumentu)
            <select name="customerType">
              {option({ consumer: "Konsument B2C", business: "Firma B2B" })}
            </select>
          </label>
          <label>
            Treść sprawy
            <textarea name="body" minLength={8} maxLength={3000} required />
          </label>
        </FinanceForm>
      </FinanceCard>
    </div>
  );
}

export async function ClaimDetail({
  admin,
  id,
}: {
  admin: boolean;
  id: string;
}) {
  if (admin) await need("sales_support");
  if (!uuid.safeParse(id).success) notFound();
  const [result, assignees] = await Promise.all([
    financeRead(admin ? "claim" : "my_claim", { id }),
    admin ? financeRead("assignees") : null,
  ]);
  const data = obj(result),
    request = obj(data.request);
  if (!data.id) notFound();
  const files = list(await claimFiles(id));
  return (
    <div className="finance-stack">
      {admin && (
        <FinanceTitle
          admin
          title={"Sprawa SP-TEST-" + num(data.number)}
          intro={claimKinds[data.kind as keyof typeof claimKinds]}
        />
      )}
      <FinanceNav admin={admin} />
      <FinanceCard title={"SP-TEST-" + num(data.number)}>
        <dl className="finance-kv">
          <dt>Zamówienie</dt>
          <dd>{str(data.order_number)}</dd>
          <dt>Rodzaj sprawy</dt>
          <dd>{claimKinds[data.kind as keyof typeof claimKinds]}</dd>
          <dt>Kanał</dt>
          <dd>{financeLabel(data.channel)}</dd>
          <dt>Otrzymano</dt>
          <dd>{adminDate(data.received_at, true)}</dd>
          <dt>Termin odpowiedzi</dt>
          <dd>
            {str(data.due_at, "Wymaga ustalenia według właściwej polityki")}
          </dd>
          <dt>Stan</dt>
          <dd>
            <FinanceStatus value={data.status} />
          </dd>
          {admin && (
            <>
              <dt>Klient</dt>
              <dd>{str(data.customer, "—")}</dd>
              <dt>Osoba przypisana</dt>
              <dd>{str(data.assignee, "Nie przypisano")}</dd>
            </>
          )}
          {data.item ? (
            <>
              <dt>Produkt</dt>
              <dd>{str(data.item)}</dd>
            </>
          ) : null}
        </dl>
        {request.requested_kind ? (
          <p>
            Wnioskowany dokument ·{" "}
            {
              documentKinds[
                request.requested_kind as keyof typeof documentKinds
              ]
            }{" "}
            · {str(request.customer_type) === "business" ? "B2B" : "B2C"}
          </p>
        ) : null}
        {request.fulfilled_by ? (
          <Link
            href={
              (admin
                ? "/administracja/finanse/dokumenty/"
                : "/panel/dokumenty/") + str(request.fulfilled_by)
            }
          >
            Otwórz wystawiony dokument
          </Link>
        ) : null}
      </FinanceCard>
      <FinanceCard title="Prywatne załączniki">
        {files.length ? (
          <ul>
            {files.map((file) => (
              <li key={str(file.id)}>
                <a
                  href={
                    "/panel/reklamacje/" + id + "/zalacznik/" + str(file.id)
                  }
                >
                  Pobierz PDF · {Math.ceil(num(file.size) / 1024)} KiB
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p>Brak załączników.</p>
        )}
        {data.status !== "closed" && (
          <FinanceForm operation="claim_file" submit="Dodaj prywatny załącznik">
            <input type="hidden" name="id" value={id} />
            <label>
              Załącznik PDF do 768 KiB
              <input
                name="attachment"
                type="file"
                accept="application/pdf"
                required
              />
            </label>
          </FinanceForm>
        )}
      </FinanceCard>
      <FinanceCard title="Historia komunikacji">
        <FinanceEvents events={list(data.events)} />
      </FinanceCard>
      <FinanceCard title="Powiązane działania">
        <FinanceTable
          columns={["Zwrot", "Kwota", "Stan"]}
          rows={list(data.refunds).map((r) => ({
            key: str(r.id),
            cells: [
              <Link
                key="r"
                href={
                  (admin ? "/administracja/zwroty/" : "/panel/zwroty/") +
                  str(r.id)
                }
              >
                Otwórz zwrot
              </Link>,
              amount(r),
              <FinanceStatus key="s" value={r.status} />,
            ],
          }))}
        />
        {admin && (
          <div className="finance-actions">
            <Link
              href={
                "/administracja/zwroty?zamowienie=" +
                str(data.order_id) +
                "&sprawa=" +
                id
              }
            >
              Przygotuj zwrot
            </Link>
            {request.requested_kind && !request.fulfilled_by ? (
              <Link
                href={
                  "/administracja/finanse/dokumenty?zamowienie=" +
                  str(data.order_id) +
                  "&sprawa=" +
                  id
                }
              >
                Wystaw dokument
              </Link>
            ) : null}
          </div>
        )}
      </FinanceCard>
      {data.status !== "closed" &&
        (admin ? (
          <>
            <FinanceCard title="Odpowiedź administratora">
              <div className="finance-columns">
                <FinanceForm
                  operation="claim_reply"
                  submit="Zapisz odpowiedź dla klienta"
                >
                  <input type="hidden" name="id" value={id} />
                  <label>
                    Treść odpowiedzi
                    <textarea
                      name="body"
                      minLength={3}
                      maxLength={3000}
                      required
                    />
                  </label>
                </FinanceForm>
                <FinanceForm
                  operation="claim_draft"
                  submit="Zapisz szkic wewnętrzny"
                >
                  <input type="hidden" name="id" value={id} />
                  <label>
                    Szkic
                    <textarea
                      name="body"
                      minLength={3}
                      maxLength={3000}
                      required
                    />
                  </label>
                </FinanceForm>
              </div>
            </FinanceCard>
            <FinanceCard title="Prowadzenie sprawy">
              <div className="finance-columns">
                <FinanceForm
                  operation="claim_assign"
                  submit="Przypisz do obsługi"
                >
                  <input type="hidden" name="id" value={id} />
                  <label>
                    Operator
                    <select name="assignee" required>
                      <option value="">Wybierz operatora</option>
                      {list(assignees).map((a) => (
                        <option key={str(a.id)} value={str(a.id)}>
                          {str(a.name)} · {str(a.role)}
                        </option>
                      ))}
                    </select>
                  </label>
                </FinanceForm>
                <FinanceForm operation="claim_close" submit="Zamknij sprawę">
                  <input type="hidden" name="id" value={id} />
                  <label>
                    Powód zamknięcia
                    <textarea
                      name="body"
                      minLength={3}
                      maxLength={3000}
                      required
                    />
                  </label>
                </FinanceForm>
              </div>
            </FinanceCard>
          </>
        ) : (
          <FinanceCard title="Dodaj wiadomość">
            <FinanceForm operation="claim_message" submit="Wyślij wiadomość">
              <input type="hidden" name="id" value={id} />
              <label>
                Treść wiadomości
                <textarea name="body" minLength={3} maxLength={3000} required />
              </label>
            </FinanceForm>
          </FinanceCard>
        ))}
    </div>
  );
}
