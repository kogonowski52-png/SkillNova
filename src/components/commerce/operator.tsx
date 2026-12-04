import Link from "next/link";
import { Activity, CircleAlert, FlaskConical, ShieldCheck } from "lucide-react";
import { Badge, Card, Empty, PageTitle } from "@/components/admin/ui";
import { adminDate, list, need, num, obj, str } from "@/lib/admin/data";
import {
  activeGateway,
  commerceConfig,
  paymentMode,
} from "@/lib/commerce/config";
import { salesData } from "@/lib/commerce/admin";
import { retryReconciliation } from "@/lib/commerce/admin-actions";
import { gross, statusLabels } from "@/lib/commerce/model";
import {
  recordedLimitSource,
  reportingLabels,
  signedGross,
} from "@/lib/commerce/monitoring";
import { LimitForms } from "./monitoring-forms";

export function GatewayNavigation() {
  return (
    <nav className="sale-nav" aria-label="Narzędzia płatności">
      <Link href="/administracja/platnosci">Próby płatności</Link>
      <Link href="/administracja/platnosci/operator">Centrum operatora</Link>
      <Link href="/administracja/platnosci/limit">Limit działalności</Link>
      <Link href="/administracja/platnosci/gotowosc">Gotowość produkcji</Link>
    </nav>
  );
}

export async function OperatorCenter() {
  const { db, mfa } = await need("sales_ops");
  const result = await db.rpc("commerce_gateway_admin", {
    operation: "report",
  });
  const data = obj(result.data);
  const gateway = activeGateway();
  const config = commerceConfig();
  const counts = [
    ["Próby oczekujące", data.pending],
    ["Rozbieżności kwoty lub waluty", data.mismatches],
    ["Nadpłaty", data.duplicates],
    ["Późne wpłaty", data.late],
    ["Błędy realizacji", data.fulfillmentIssues],
    ["Zadania uzgadniania", data.queued],
  ] as const;
  const outcomes: Record<string, string> = {
    applied: "Przetworzone",
    ignored: "Zachowano wcześniejszy stan",
    mismatch: "Rozbieżność",
    late_payment: "Późna wpłata",
    duplicate_payment: "Nadpłata",
    different_payment: "Odrębna płatność do sprawdzenia",
  };
  const readings: Record<string, string> = {
    confirmed: "Potwierdzona",
    declined: "Odmowa lub zakończenie",
    pending: "Oczekiwanie",
    not_found: "Brak w odczycie",
    network: "Błąd połączenia",
    mismatch: "Rozbieżność",
    invalid: "Dane odrzucone",
    unclassified: "Znaczenie statusu oczekuje potwierdzenia",
    multiple: "Kilka płatności dla próby",
  };
  return (
    <div className="sale-stack">
      <PageTitle
        title="Centrum operatora"
        kicker="Handel"
        description="Diagnostyka połączenia, dostarczonych powiadomień i kolejki uzgadniania."
      />
      <GatewayNavigation />
      <div className="sale-banner">
        <FlaskConical size={21} />
        <div>
          <strong>
            {gateway?.kind === "hotpay"
              ? "HotPay · test protokołu offline"
              : gateway
                ? "Lokalna bramka demonstracyjna"
                : config
                  ? "Symulator Kursavio"
                  : "Sprzedaż wyłączona"}
          </strong>
          <p>
            Adapter HotPay obsługuje inicjalizację, notyfikacje i odczyt
            transakcji offline. Dostęp do sandboxa oczekuje potwierdzenia. LIVE
            pozostaje zablokowany.
          </p>
        </div>
      </div>
      {result.error && (
        <p className="commerce-alert" role="alert">
          Rejestr bramki nie odpowiedział.
        </p>
      )}
      <div className="sale-double">
        <Card title="Konfiguracja">
          <div className="adm-card-body sale-rows">
            <div>
              <span>Tryb żądany przez runtime</span>
              <strong>{paymentMode().toUpperCase()}</strong>
            </div>
            <div>
              <span>Powiązanie konta z bazą laboratoryjną</span>
              <strong>{data.accountConfigured ? "Zapisane" : "Brak"}</strong>
            </div>
            <div>
              <span>Metody aktywnego trybu</span>
              <strong>
                {gateway?.kind === "hotpay"
                  ? "Metody usługi HotPay oczekują potwierdzenia"
                  : gateway && data.accountConfigured
                    ? "BLIK i szybki przelew w laboratorium"
                    : config && !gateway
                      ? "BLIK, przelew i karta w symulatorze"
                      : "Brak aktywnych metod"}
              </strong>
            </div>
            <div>
              <span>Ostatnie sprawdzenie</span>
              <strong>{adminDate(data.lastRead, true)}</strong>
            </div>
            <div>
              <span>Ostatni poprawny odczyt</span>
              <strong>{adminDate(data.lastReadSuccess, true)}</strong>
            </div>
            <div>
              <span>Ostatnie zweryfikowane powiadomienie</span>
              <strong>{adminDate(data.lastNotification, true)}</strong>
            </div>
            <div>
              <span>Tryby odseparowane</span>
              <strong>Symulator i bramka laboratoryjna dostępne testowo</strong>
            </div>
          </div>
        </Card>
        <Card title="Rozbieżności i realizacja">
          <div className="adm-card-body sale-rows">
            {counts.map(([label, count]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{data.accountConfigured ? num(count) : "—"}</strong>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <section id="notyfikacje">
        <Card title="Ostatnie zapisane powiadomienia">
          <div className="adm-card-body sale-rows">
            {list(data.events).map((event, i) => (
              <div key={i}>
                <span>
                  <Link
                    className="adm-text-link"
                    href={`/administracja/zamowienia/${str(event.order_id)}`}
                  >
                    {str(event.number)}
                  </Link>
                  <small>
                    {adminDate(event.received_at, true)} ·{" "}
                    {statusLabels[str(event.event_type)]}
                  </small>
                </span>
                <strong>
                  {outcomes[str(event.outcome)] ?? "—"} ·{" "}
                  {gross(num(event.amount_grosze))}
                </strong>
              </div>
            ))}
            {!list(data.events).length && (
              <Empty>Brak zapisanych powiadomień z laboratorium.</Empty>
            )}
          </div>
        </Card>
      </section>
      <section id="kolejka">
        <Card
          title="Kolejka uzgadniania"
          description={
            data.oldest
              ? `Najstarsze oczekujące zadanie od ${adminDate(data.oldest, true)}.`
              : "Brak zadań oczekujących na odczyt."
          }
        >
          <div className="adm-card-body sale-rows">
            {num(data.review) > 0 && (
              <div className="sale-banner">
                <CircleAlert size={18} />
                <span>
                  Co najmniej jedno zadanie wymaga decyzji operatora. Ponowienie
                  wykonuje tylko odczyt.
                </span>
              </div>
            )}
            {list(data.queue).map((job) => (
              <div key={str(job.attempt_id)}>
                <span>
                  <Link
                    className="adm-text-link"
                    href={`/administracja/zamowienia/${str(job.order_id)}`}
                  >
                    {str(job.number)}
                  </Link>
                  <small>
                    {adminDate(job.created_at, true)} · Wykonane odczyty{" "}
                    {num(job.tries)} ·{" "}
                    {readings[str(job.result)] ?? "Bez wyniku"}
                  </small>
                </span>
                <div>
                  <Badge status={job.state}>
                    {
                      (
                        {
                          queued: "W kolejce",
                          complete: "Zakończone",
                          review: "Do wyjaśnienia",
                        } as Record<string, string>
                      )[str(job.state)]
                    }
                  </Badge>
                  {job.state === "review" && mfa && (
                    <form action={retryReconciliation}>
                      <input
                        type="hidden"
                        name="id"
                        value={str(job.attempt_id)}
                      />
                      <button
                        type="submit"
                        className="adm-button adm-secondary"
                      >
                        Ponów odczyt
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ))}
            {!list(data.queue).length && <Empty>Brak zadań uzgadniania.</Empty>}
          </div>
        </Card>
      </section>
    </div>
  );
}

export async function ActivityLimit() {
  const { db, account, mfa } = await need("sales_ops");
  const result = commerceConfig()
    ? await db.rpc("commerce_limit", { operation: "report" })
    : null;
  const data = obj(result?.data);
  const limit = obj(data.limit);
  const fields = [
    ["Wartość zamówień", data.ordered],
    ["Potwierdzone wpłaty", data.confirmed],
    ["Nadpłaty", data.overpaid],
    ["Prowizje", data.fees],
    ["Zwroty", data.refunds],
    ["Wypłaty operatora", data.payouts],
    ["Przychód należny z Kursavio", data.accrued],
    ["Przychód z innych źródeł", data.other],
    ["Korekty przychodu", data.corrections],
  ] as const;
  return (
    <div className="sale-stack">
      <PageTitle
        title="Limit działalności nierejestrowanej"
        kicker="Handel"
        description="Informacyjny widok kwartalny z udokumentowanych danych testowych."
      />
      <GatewayNavigation />
      <div className="sale-banner">
        <Activity size={21} />
        <div>
          <strong>Wyłącznie raport testowy</strong>
          <p>
            Szacunek korzysta z ręcznie zaklasyfikowanych wpisów. Płatności,
            prowizje i wypłaty są pokazane oddzielnie.
          </p>
        </div>
      </div>
      {result?.data ? (
        <>
          <Card
            title={`Kwartał ${num(data.quarter)} / ${num(data.year)}`}
            description={`Okres od ${str(data.periodStart)} do ${str(data.periodEnd)} (bez daty końcowej).`}
          >
            <div className="adm-card-body sale-rows">
              <div>
                <span>Szacowany przychód należny</span>
                <strong>{signedGross(num(data.estimate))}</strong>
              </div>
              <div>
                <span>Limit w ustawieniach</span>
                <strong>
                  {limit.ceiling_grosze
                    ? `${gross(num(limit.ceiling_grosze))} · ${limit.approved_at ? "sprawdzony w teście" : "wersja robocza"}`
                    : "Brak konfiguracji"}
                </strong>
              </div>
              {limit.ceiling_grosze ? (
                <>
                  <div>
                    <span>Szacowana pozostała kwota</span>
                    <strong>{gross(num(data.remaining))}</strong>
                  </div>
                  <div>
                    <span>Osiągnięty próg</span>
                    <strong>{num(data.threshold)}%</strong>
                  </div>
                  <div className="adm-inline">
                    {[70, 85, 95, 100].map((level) => (
                      <Badge
                        key={level}
                        status={
                          num(data.threshold) >= level ? "urgent" : "planned"
                        }
                      >
                        {level}%
                      </Badge>
                    ))}
                  </div>
                  <div>
                    <span>
                      Wersja {num(limit.revision)} ·{" "}
                      {adminDate(limit.updated_at, true)}
                    </span>
                    <a
                      className="adm-text-link"
                      href={recordedLimitSource(limit.source)}
                    >
                      Źródło urzędowe
                    </a>
                  </div>
                </>
              ) : null}
            </div>
          </Card>
          <Card title="Zdarzenia finansowe">
            <div className="sale-amounts">
              {fields.map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{gross(num(value))}</strong>
                </div>
              ))}
            </div>
          </Card>
          {account.role === "superadmin" &&
            (mfa ? (
              <LimitForms year={num(data.year)} />
            ) : (
              <Link className="adm-text-link" href="/administracja/mfa">
                Potwierdź MFA, aby zapisać wpis
              </Link>
            ))}
          <Card title="Ostatnie wpisy">
            <div className="adm-card-body sale-rows">
              {list(data.entries).map((entry, i) => (
                <div key={i}>
                  <span>
                    {
                      reportingLabels[
                        str(entry.kind) as keyof typeof reportingLabels
                      ]
                    }{" "}
                    · {str(entry.effective_on)}
                    <small>{str(entry.note)}</small>
                  </span>
                  <strong>{gross(num(entry.amount_grosze))}</strong>
                </div>
              ))}
              {!list(data.entries).length && (
                <Empty>Brak udokumentowanych wpisów w tym kwartale.</Empty>
              )}
            </div>
          </Card>
        </>
      ) : (
        <Card>
          <Empty>Brak aktywnych danych testowych dla monitorowania.</Empty>
        </Card>
      )}
    </div>
  );
}

export async function ProductionReadiness() {
  const readiness = await salesData("readiness");
  const controls = [
    "Akceptacja sprzedawcy i weryfikacja u operatora",
    "Odrębne klucze i odseparowany sandbox",
    "Dokumenty prawne, dane sprzedawcy i obowiązki informacyjne",
    "Warunki dostępu i dokumenty sprzedażowe",
    "Procedury reklamacji i zwrotów",
    "HTTPS i konfiguracja poczty",
    "Monitorowanie i kopie zapasowe",
    "Testy operatora i decyzja właściciela",
  ];
  const evidence: Record<string, string> = {
    "SN-016":
      "Polski Excel na komputerze, ćwiczenia i formuły, licencje plików oraz odbiór zapowiadanego wideo.",
    "SN-001":
      "Niezależna próba aktualnej wersji ChatGPT, licencje, bezpieczeństwo promptów, podręcznik i warunki zaliczenia.",
    "SN-031":
      "Zatwierdzony plan Canva, import i eksport A4, dostępność krojów, prawo do redystrybucji i odbiór projektów.",
  };
  return (
    <div className="sale-stack">
      <PageTitle
        title="Gotowość produkcyjna"
        kicker="Handel"
        description="Warunki przed dopuszczeniem sprzedaży i stan pierwszych kandydatów."
      />
      <GatewayNavigation />
      <div className="sale-banner">
        <ShieldCheck size={23} />
        <div>
          <strong>Sprzedaż produkcyjna zablokowana</strong>
          <p>
            Żądany tryb {paymentMode().toUpperCase()}. Uruchomienie wymaga
            odrębnej decyzji po Etapach 8C i 12.
          </p>
        </div>
      </div>
      <Card title="Bramki uruchomienia">
        <div className="adm-card-body sale-rows">
          {controls.map((item) => (
            <div key={item}>
              <span>{item}</span>
              <Badge status="planned">Wymaga odbioru</Badge>
            </div>
          ))}
        </div>
      </Card>
      <div className="sale-readiness">
        {list(readiness.data).map((course) => (
          <Card
            key={str(course.id)}
            title={str(course.title)}
            description={`${str(course.id)} · wydanie ${str(course.version)}`}
          >
            <div className="adm-card-body sale-ready-body">
              <div className="adm-inline">
                <Badge status={course.status} />
                <Badge status={course.enabled ? "ready" : "planned"}>
                  {course.enabled ? "Produkt włączony" : "Produkt wyłączony"}
                </Badge>
              </div>
              <p>{evidence[str(course.id)]}</p>
              <p>
                <strong>Cena</strong>{" "}
                {typeof course.price === "number"
                  ? gross(course.price)
                  : "Brak ceny"}{" "}
                · <strong>Recenzja</strong>{" "}
                {course.workflow === "approved"
                  ? "Zatwierdzona w Studio"
                  : "Oczekuje"}
              </p>
              <Link
                className="adm-text-link"
                href="/administracja/sprzedaz#gotowosc"
              >
                Otwórz szczegółową gotowość
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
