import Link from "next/link";
import { notFound } from "next/navigation";
import { can } from "@/lib/admin/access";
import { Badge, Card, Empty, PageTitle } from "@/components/admin/ui";
import {
  list,
  need,
  num,
  obj,
  param,
  str,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { gross, uuid } from "@/lib/commerce/model";
import { writeMarketing } from "@/lib/marketing/actions";
import { marketingBlocks } from "@/lib/marketing/model";
import { marketingConfig } from "@/lib/marketing/transport";
import { marketingTemplates } from "@/data/marketing-templates";
import { MarketingEditor } from "./editor";
import "./marketing.css";

const root = "/administracja/marketing";
const sections = {
  panel: ["Pulpit", "report"],
  newsletter: ["Newsletter", "interest"],
  odbiorcy: ["Odbiorcy", "audience"],
  kampanie: ["Kampanie", "campaigns"],
  automatyzacje: ["Automatyzacje", "automations"],
  szablony: ["Szablony", "editor"],
  kody: ["Kody rabatowe", "discounts"],
  promocje: ["Promocje", "discounts"],
  "historia-cen": ["Historia cen", "prices"],
  polecenia: ["Polecenia", "referrals"],
  koszyki: ["Porzucone koszyki", "carts"],
  strony: ["Strony docelowe", "landing"],
  banery: ["Banery", "banner"],
  raporty: ["Raporty", "report"],
  budzet: ["Plan budżetu", "budget"],
  ustawienia: ["Ustawienia", "settings"],
} as const;
type Section = keyof typeof sections;
const messages: Record<string, string> = {
  ok: "Zapisano zmianę i wpis audytu.",
  blad: "Operacja jest niedostępna. Sprawdź dane, uprawnienia i stan rekordu.",
  mfa: "Potwierdź drugi składnik, aby zapisać tę zmianę.",
  bloki: "Uzupełnij wymagane pola bloków i sprawdź adresy odnośników.",
  historia: "Promocja wymaga udokumentowanej ceny w okresie odniesienia.",
};
const stateLabels: Record<string, string> = {
  draft: "Szkic",
  previewed: "Próba testowa",
  approved: "Zatwierdzona",
  scheduled: "W harmonogramie",
  queued: "W kolejce",
  paused: "Wstrzymana",
  completed: "Zakończona",
  cancelled: "Anulowana",
  active: "Aktywny",
  pending: "Oczekujący",
  unsubscribed: "Wypisany",
  undeliverable: "Niedostarczalny",
  blocked: "Zablokowany",
  archived: "Archiwum",
  joined: "Zapisane",
  qualified: "Kwalifikacja",
  rewarded: "Nagroda dostępna",
  rejected: "Odrzucone",
  review: "Wyjaśnienie",
};
const triggerLabels: Record<string, string> = {
  cart: "Przypomnienia o koszyku",
  course_release: "Udostępnienie kursu",
  course_next: "Kolejny kurs",
  bundle_next: "Powiązany pakiet",
  return_learning: "Powrót do nauki",
  monthly: "Miesięczny newsletter",
  path_next: "Dalsza ścieżka",
  premium_next: "Przedłużenie Premium",
};
const route = (section: string) =>
  section === "panel" ? root : root + "/" + section;
const fmt = (date: unknown) =>
  typeof date === "string"
    ? new Date(date).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" })
    : "—";

function Reason() {
  return (
    <label>
      Uzasadnienie{" "}
      <input name="reason" minLength={8} maxLength={600} required />
    </label>
  );
}
function Input({
  name,
  label,
  type = "text",
  value,
  required = true,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string | number;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input name={name} type={type} required={required} defaultValue={value} />
    </label>
  );
}
function Select({
  name,
  label,
  options,
  value,
}: {
  name: string;
  label: string;
  options: readonly (readonly [string, string])[];
  value?: string;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {options.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
function Task({
  section,
  id,
  op,
  label,
  withDate = false,
}: {
  section: Section;
  id?: string;
  op: string;
  label: string;
  withDate?: boolean;
}) {
  return (
    <form
      className="marketing-form"
      action={writeMarketing.bind(null, section)}
    >
      <input type="hidden" name="operation" value={op} />
      <input type="hidden" name="id" value={id ?? ""} />
      {withDate && (
        <Input
          label="Termin UTC"
          type="datetime-local"
          name="at"
          required={false}
        />
      )}
      <Reason />
      <button type="submit" className="adm-button">
        {label}
      </button>
    </form>
  );
}
function Campaign({ item, origin }: { item: RecordData; origin: string }) {
  const id = str(item.id);
  const state = str(item.state);
  return (
    <>
      <Card
        title="Treść i odbiorcy"
        description={
          id
            ? `Kwalifikujący się odbiorcy: ${num(item.eligible)}. Zapis tworzy nową wersję roboczą.`
            : "Dodaj treść, wybierz cel komunikacji i ogranicz liczbę odbiorców."
        }
      >
        <form
          className="adm-card-body marketing-form"
          action={writeMarketing.bind(null, "kampanie")}
        >
          <input type="hidden" name="operation" value="draft" />
          <input type="hidden" name="id" value={id} />
          <div className="marketing-fields">
            <Input
              name="label"
              label="Nazwa kampanii"
              value={str(item.label)}
            />
            <Input
              name="subject"
              label="Temat wiadomości"
              value={str(item.subject)}
            />
            <Input
              name="preheader"
              label="Podgląd w skrzynce"
              required={false}
              value={str(item.preheader)}
            />
            <Select
              name="purpose"
              label="Cel zgody"
              value={str(item.purpose, "newsletter")}
              options={[
                ["newsletter", "Newsletter"],
                ["offers", "Oferty"],
                ["interest", "Premiera kursu"],
              ]}
            />
            <Select
              name="segment"
              label="Segment"
              value={str(item.segment, "all")}
              options={[
                ["all", "Potwierdzeni odbiorcy"],
                ["excel", "Excel"],
                ["ai", "AI"],
                ["grafika", "Grafika"],
                ["course", "Kupujący kursy"],
                ["bundle", "Kupujący pakiety"],
                ["premium", "Premium"],
                ["expired", "Wygasłe Premium"],
                ["interest", "Zainteresowani kursem"],
              ]}
            />
            <Input
              type="number"
              label="Limit odbiorców"
              name="limit"
              value={num(item.max_recipients, 40)}
            />
            <Input
              name="scope"
              label="Identyfikator kursu dla premiery"
              required={false}
              value={str(item.scope)}
            />
          </div>
          <MarketingEditor
            seed={marketingBlocks.safeParse(item.blocks).data}
            origin={origin}
          />
          <button type="submit" className="adm-button adm-primary">
            Zapisz szkic kampanii
          </button>
        </form>
      </Card>
      {id && (
        <Card
          title="Wysyłka testowa i harmonogram"
          action={<Badge status={state}>{stateLabels[state]}</Badge>}
        >
          <div className="adm-card-body marketing-grid">
            {["draft", "previewed"].includes(state) && (
              <Task
                section="kampanie"
                id={id}
                op="preview"
                label="Wyślij próbę na moje konto testowe"
              />
            )}
            {state === "previewed" && (
              <Task
                section="kampanie"
                id={id}
                op="approve"
                label="Zatwierdź po niezależnej recenzji"
              />
            )}
            {["approved", "paused"].includes(state) && (
              <Task
                section="kampanie"
                id={id}
                op="schedule"
                label="Zaplanuj kampanię"
                withDate
              />
            )}
            {["scheduled", "queued"].includes(state) && (
              <Task
                section="kampanie"
                id={id}
                op="pause"
                label="Wstrzymaj kampanię"
              />
            )}
            {!["completed", "cancelled"].includes(state) && (
              <Task
                section="kampanie"
                id={id}
                op="cancel"
                label="Anuluj kampanię"
              />
            )}
          </div>
        </Card>
      )}
    </>
  );
}

function CodeForm({ section }: { section: "kody" | "promocje" }) {
  return (
    <Card
      title={
        section === "promocje" ? "Przygotuj promocję" : "Edytor kodu rabatowego"
      }
      description="Kwoty w groszach. Daty w UTC. Zakres łączy warunki reguły."
    >
      <form
        className="adm-card-body marketing-form"
        action={writeMarketing.bind(null, section)}
      >
        <input type="hidden" name="operation" value="discount_draft" />
        <div className="marketing-fields">
          <Input name="code" label="Kod" />
          <Select
            name="mode"
            label="Rodzaj"
            options={[
              ["percent", "Procentowy"],
              ["amount", "Kwotowy"],
            ]}
          />
          <Input type="number" name="value" label="Wartość rabatu" />
          <Input
            type="number"
            name="minimum"
            label="Minimum zamówienia"
            value={0}
          />
          <Input
            type="number"
            name="maximum"
            label="Maksimum rabatu"
            required={false}
          />
          <Input type="datetime-local" name="start" label="Początek UTC" />
          <Input type="datetime-local" name="end" label="Koniec UTC" />
          <Input
            type="number"
            name="capacity"
            label="Limit globalny"
            value={50}
          />
          <Input
            type="number"
            name="customerLimit"
            label="Limit na klienta"
            value={1}
          />
          <Input
            name="products"
            label="Identyfikatory wybranych produktów"
            required={false}
          />
          <Input name="excluded" label="Wykluczone produkty" required={false} />
          <Input name="kinds" label="Typy produktów" required={false} />
          <Input
            name="category"
            label="Identyfikator kategorii"
            required={false}
          />
          <Input name="buyer" label="Identyfikator klienta" required={false} />
          <Input
            name="campaign"
            label="Identyfikator kampanii"
            required={false}
          />
          <Select
            name="visibility"
            label="Widoczność"
            value={section === "promocje" ? "public" : "shared"}
            options={[
              ["shared", "Udostępniany testowo"],
              ["individual", "Indywidualny"],
              ["public", "Publiczny · wymaga historii cen"],
            ]}
          />
        </div>
        <label className="marketing-check">
          <input type="checkbox" name="firstOrder" value="yes" /> Przypisz do
          pierwszego zamówienia
        </label>
        <Reason />
        <button type="submit" className="adm-button adm-primary">
          Zapisz wersję kodu
        </button>
      </form>
    </Card>
  );
}

function Creative({
  section,
  origin,
}: {
  section: "strony" | "banery";
  origin: string;
}) {
  return (
    <Card
      title={section === "strony" ? "Edytor strony docelowej" : "Edytor banera"}
    >
      <form
        className="adm-card-body marketing-form"
        action={writeMarketing.bind(null, section)}
      >
        <input type="hidden" name="operation" value="creative" />
        <div className="marketing-fields">
          <Input name="title" label="Tytuł" />
          <Input name="slug" label="Slug" />
          <Select
            name="scope"
            label="Miejsce emisji"
            value={section === "strony" ? "landing" : "home"}
            options={[
              ["home", "Strona główna"],
              ["catalog", "Katalog"],
              ["category", "Kategoria"],
              ["course", "Kurs"],
              ["bundle", "Pakiet"],
              ["premium", "Premium"],
              ["landing", "Strona docelowa"],
            ]}
          />
          <Input
            name="start"
            type="datetime-local"
            label="Początek UTC"
            required={false}
          />
          <Input
            name="end"
            type="datetime-local"
            label="Koniec UTC"
            required={false}
          />
          <Input name="priority" type="number" label="Priorytet" value={0} />
        </div>
        <MarketingEditor
          origin={origin}
          kind="page"
          seed={[
            { type: "heading", text: "Zapowiedź Kursavio" },
            { type: "text", text: "Poznaj program i warunki dostępu." },
          ]}
        />
        <button type="submit" className="adm-button adm-primary">
          Zapisz szkic treści
        </button>
      </form>
    </Card>
  );
}

function MarketingReport({
  data,
  section,
}: {
  data: RecordData;
  section: Section;
}) {
  const values = [
    ["Potwierdzeni odbiorcy", num(data.active)],
    ["Zapisy oczekujące", num(data.pending)],
    ["Nowe zapisy · 30 dni", num(data.new30)],
    ["Wypisani", num(data.unsubscribed)],
    ["Kampanie", num(data.campaigns)],
    ["W kolejce", num(data.queued)],
    ["Przyjęte przez Mailpit", num(data.dispatched)],
    ["Błędy po ponowieniach", num(data.failures)],
    ["Użycia kodów", num(data.redemptions)],
    ["Rabat łącznie", gross(num(data.discounts))],
    ["Kwalifikowane polecenia", num(data.referrals)],
    ["Zakupy w ciągu 48 godz. od przypomnienia", num(data.recovered)],
    ["Zamówienia z kampanii", num(data.attributed)],
    ["Opłacona sprzedaż przypisana", gross(num(data.sales))],
    ["Zwroty przypisane", gross(num(data.refunds))],
    ["Zweryfikowane koszty", gross(num(data.costs))],
  ];
  const stats = list(data.channels);
  return (
    <>
      {section !== "budzet" && (
        <Card
          title="Odbiorcy i sprzedaż testowa"
          description="Raport pochodzi z PostgreSQL. Brak danych o otwarciach i kliknięciach."
        >
          <dl className="adm-card-body marketing-metrics">
            {values.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
      {section !== "newsletter" && (
        <Card
          title="Budżet i wydatki · bieżący miesiąc"
          description="Plan bazowy 1 000 zł miesięcznie. Wydatki wynikają z zatwierdzonych wpisów w centrum finansowym."
        >
          {stats.map((row) => (
            <article className="marketing-admin-row" key={str(row.channel)}>
              <div>
                <h3>{row.channel === "google" ? "Google Ads" : "Meta Ads"}</h3>
                <p>Plan {gross(num(row.budget))}</p>
                <p>Koszty {gross(num(row.cost))}</p>
                <meter
                  min={0}
                  max={Math.max(1, num(row.budget), num(row.cost))}
                  value={num(row.cost)}
                  aria-label="Wydatki z budżetu tego kanału"
                />
              </div>
              <div>
                <p>
                  {num(row.orders)} zamówień · {num(row.customers)} nowych
                  klientów
                </p>
                <p>
                  Sprzedaż {gross(num(row.amount))} · zwroty{" "}
                  {gross(num(row.refunds))}
                </p>
              </div>
              <div>
                <p>
                  Koszt pozyskania{" "}
                  {typeof row.cac === "number" ? gross(row.cac) : "—"}
                </p>
                <p>
                  ROAS{" "}
                  {typeof row.roas === "number"
                    ? row.roas.toLocaleString("pl-PL")
                    : "—"}
                </p>
                <p>Wynik informacyjny {gross(num(row.afterCosts))}</p>
              </div>
            </article>
          ))}
        </Card>
      )}
      {section !== "budzet" && (
        <Card title="Zainteresowanie zapowiedziami">
          {list(data.interest).map((row) => (
            <article className="marketing-admin-row" key={str(row.scope)}>
              <strong>{str(row.title)}</strong>
              <span>
                {str(row.scope)} · {str(row.category_id)}
              </span>
              <span>
                {num(row.interested)} aktywnych · {num(row.recent)} nowych
              </span>
            </article>
          ))}
          {!list(data.interest).length && (
            <Empty>Brak potwierdzonych zapisów na zapowiedzi.</Empty>
          )}
        </Card>
      )}
      {section !== "budzet" && (
        <>
          <Card title="Zainteresowanie według kategorii">
            {list(data.interestCategories).map((row) => (
              <article className="marketing-admin-row" key={str(row.id)}>
                <strong>{str(row.name)}</strong>
                <span>{num(row.interested)} aktywnych zapisów</span>
              </article>
            ))}
            {!list(data.interestCategories).length && (
              <Empty>Brak aktywnych zapisów w kategoriach.</Empty>
            )}
          </Card>
          <Card title="Zapisy na zapowiedzi w ostatnich sześciu miesiącach">
            {list(data.interestTimeline).map((row) => (
              <article className="marketing-admin-row" key={str(row.month)}>
                <strong>{str(row.month)}</strong>
                <span>{num(row.confirmed)} potwierdzonych zapisów</span>
                <span>{num(row.active)} aktywnych</span>
              </article>
            ))}
            {!list(data.interestTimeline).length && (
              <Empty>Brak potwierdzeń w tym okresie.</Empty>
            )}
          </Card>
        </>
      )}
      {section !== "newsletter" && (
        <Card title="Udokumentowane koszty kampanii w tym miesiącu">
          {list(data.campaignCosts).map((row) => (
            <article className="marketing-admin-row" key={str(row.id)}>
              <strong>{str(row.label)}</strong>
              <span>{num(row.entries)} pozycji w ewidencji</span>
              <span>{gross(num(row.amount))}</span>
            </article>
          ))}
          {!list(data.campaignCosts).length && (
            <Empty>Brak zweryfikowanych kosztów z przypisaną kampanią.</Empty>
          )}
        </Card>
      )}
      {section === "budzet" && (
        <Card title="Przypisz udokumentowany koszt do kanału">
          <form
            className="adm-card-body marketing-form"
            action={writeMarketing.bind(null, section)}
          >
            <input type="hidden" name="operation" value="cost" />
            <Input
              name="id"
              label="Identyfikator zweryfikowanego kosztu marketingowego"
            />
            <Input
              name="campaign"
              label="Identyfikator kampanii"
              required={false}
            />
            <Select
              name="channel"
              label="Kanał"
              options={[
                ["google", "Google Ads"],
                ["meta", "Meta Ads"],
                ["other", "Inny"],
              ]}
            />
            <Reason />
            <button className="adm-button adm-primary">Przypisz koszt</button>
          </form>
        </Card>
      )}
    </>
  );
}

function Rows({
  section,
  data,
  query,
  mfa,
  owner,
}: {
  section: Section;
  data: RecordData;
  query: Query;
  mfa: boolean;
  owner: boolean;
}) {
  const page = Math.min(
    10000,
    Math.max(1, Math.trunc(Number(param(query, "page")) || 1)),
  );
  const rows = list(data.rows).filter(
    (row) => section !== "promocje" || row.visibility === "public",
  );
  return (
    <Card
      title={sections[section][0]}
      description={`${num(data.total)} zapisanych wierszy`}
      action={
        section === "odbiorcy" &&
        mfa &&
        owner && (
          <form action={root + "/odbiorcy/eksport"} method="post">
            <input type="hidden" name="page" value={page} />
            <button className="adm-button">Pobierz bieżącą stronę CSV</button>
          </form>
        )
      }
    >
      {rows.map((row, index) => {
        const id = str(row.id);
        const state = str(row.state || row.status);
        const label = str(
          row.title ||
            row.label ||
            row.address ||
            row.code ||
            row.product_id ||
            row.kind ||
            row.order_id ||
            row.id,
          "Wpis",
        );
        const date = fmt(row.created_at || row.observed_at || row.due_at);
        return (
          <article className="marketing-admin-row" key={id || index}>
            <div>
              <h3>{label}</h3>
              <p>{date}</p>
              {section === "kampanie" && (
                <p>{num(row.eligible)} kwalifikujących się odbiorców</p>
              )}
            </div>
            <div>
              {state && (
                <Badge status={state}>{stateLabels[state] ?? state}</Badge>
              )}
              {section === "historia-cen" && (
                <>
                  <p>
                    {gross(num(row.amount))} · dane{" "}
                    {row.environment === "test" ? "testowe" : "sprzedażowe"}
                  </p>
                  <p>
                    Odniesienie{" "}
                    {typeof obj(row.reference).minimum === "number"
                      ? gross(num(obj(row.reference).minimum))
                      : "brak danych"}
                  </p>
                </>
              )}
              {section === "koszyki" && (
                <p>
                  {row.sent_at
                    ? "Przyjęte przez Mailpit"
                    : row.cancelled_at
                      ? "Anulowane"
                      : row.exhausted_at
                        ? "Błąd po próbach"
                        : "Oczekujące"}{" "}
                  · {num(row.attempts)} prób
                </p>
              )}
              {["kody", "promocje"].includes(section) && (
                <p>
                  Wersja {num(row.revision)} ·{" "}
                  {row.mode === "percent"
                    ? `${num(row.value)}%`
                    : gross(num(row.value))}{" "}
                  · limit {num(row.capacity)}
                </p>
              )}
            </div>
            <div>
              {section === "kampanie" && (
                <Link className="adm-button" href={route(section) + "/" + id}>
                  Otwórz kampanię
                </Link>
              )}
              {mfa &&
                section === "odbiorcy" &&
                owner &&
                state !== "blocked" && (
                  <Task
                    section={section}
                    id={id}
                    op="block"
                    label="Zablokuj odbiorcę"
                  />
                )}
              {mfa &&
                ["kody", "promocje"].includes(section) &&
                state === "draft" && (
                  <Task
                    section={section}
                    id={id}
                    op="discount_active"
                    label="Zatwierdź kod"
                  />
                )}
              {mfa &&
                ["kody", "promocje"].includes(section) &&
                state === "active" && (
                  <Task
                    section={section}
                    id={id}
                    op="discount_archive"
                    label="Archiwizuj kod"
                  />
                )}
              {mfa &&
                ["strony", "banery"].includes(section) &&
                state === "draft" && (
                  <Task
                    section={section}
                    id={id}
                    op="publish_creative"
                    label="Zatwierdź do podglądu testowego"
                  />
                )}
              {section === "strony" && str(row.slug) && (
                <Link
                  className="adm-text-link"
                  href={`/kampanie/${str(row.slug)}`}
                >
                  Otwórz stronę
                </Link>
              )}
            </div>
          </article>
        );
      })}
      {!rows.length && <Empty>Brak wyników w tym widoku.</Empty>}
      {(page > 1 || page * 15 < num(data.total)) && (
        <nav
          className="adm-card-body marketing-admin-links"
          aria-label="Strony wyników"
        >
          {page > 1 && (
            <Link
              className="adm-button"
              href={`${route(section)}?page=${page - 1}`}
            >
              Poprzednia
            </Link>
          )}
          {page * 15 < num(data.total) && (
            <Link
              className="adm-button"
              href={`${route(section)}?page=${page + 1}`}
            >
              Następna
            </Link>
          )}
        </nav>
      )}
    </Card>
  );
}

export async function MarketingAdmin({
  section: input = "panel",
  id,
  query,
}: {
  section?: string;
  id?: string;
  query: Query;
}) {
  if (!(input in sections) || (id && input !== "kampanie")) notFound();
  const section = input as Section;
  const [title, view] = sections[section];
  const admin = await need(
    section === "panel" ||
      ["campaigns", "editor", "landing", "banner", "automations"].includes(view)
      ? "website"
      : "pricing",
  );
  const reporting = can(admin.account.role, "pricing");
  const cfg = marketingConfig();
  const page = Math.min(
    10000,
    Math.max(1, Math.trunc(Number(param(query, "page")) || 1)),
  );
  const target = id && id !== "nowa" ? uuid.safeParse(id).data : undefined;
  if (id && id !== "nowa" && !target) notFound();
  const result =
    cfg &&
    section !== "szablony" &&
    id !== "nowa" &&
    (section !== "panel" || reporting)
      ? await admin.db.rpc("marketing_admin_read", {
          section: target ? "editor" : view,
          page_no: page,
          target,
        })
      : null;
  if (target && !result?.data) notFound();
  const data = obj(result?.data);
  const note = messages[param(query, "wynik")];
  const report = ["report", "interest", "budget"].includes(view);
  return (
    <>
      <PageTitle
        title={
          target
            ? str(data.label, title)
            : id === "nowa"
              ? "Nowa kampania"
              : title
        }
        kicker="Marketing Kursavio"
        description="Praca na syntetycznych kontaktach i lokalnym transporcie Mailpit."
        action={
          section === "kampanie" &&
          !id && (
            <Link
              className="adm-button adm-primary"
              href={root + "/kampanie/nowa"}
            >
              Utwórz kampanię
            </Link>
          )
        }
      />
      <nav className="marketing-admin-links" aria-label="Sekcje marketingu">
        {Object.entries(sections).map(([key, [label]]) => (
          <Link
            className="adm-button"
            key={key}
            href={route(key)}
            aria-current={key === section ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {note && (
        <p className="marketing-notice" role="status">
          {note}
        </p>
      )}
      {!cfg ? (
        <Card>
          <Empty>
            Strefa marketingu wymaga odseparowanej konfiguracji testowej.
          </Empty>
        </Card>
      ) : (
        <>
          {report &&
            (reporting ? (
              <MarketingReport data={data} section={section} />
            ) : (
              <Card title="Treści i kampanie">
                <div className="adm-card-body">
                  <Link className="adm-text-link" href={root + "/kampanie"}>
                    Przygotuj szkic kampanii
                  </Link>
                </div>
              </Card>
            ))}
          {section === "kampanie" && !!id && (
            <Campaign item={data} origin={cfg.origin} />
          )}
          {section === "szablony" && (
            <Card
              title="Biblioteka szablonów"
              description="Wybierz szablon w kreatorze kampanii. Każdy jest dostępny do edycji i podglądu w dwóch szerokościach."
            >
              <div className="adm-card-body marketing-grid">
                {marketingTemplates.map((t) => (
                  <article className="marketing-card" key={t.id}>
                    <strong>{t.title}</strong>
                    <p>{t.preheader}</p>
                    <Link
                      className="adm-text-link"
                      href={root + "/kampanie/nowa"}
                    >
                      Otwórz kreator
                    </Link>
                  </article>
                ))}
              </div>
            </Card>
          )}
          {["kody", "promocje"].includes(section) && (
            <CodeForm section={section as "kody" | "promocje"} />
          )}
          {["strony", "banery"].includes(section) && (
            <Creative
              section={section as "strony" | "banery"}
              origin={cfg.origin}
            />
          )}
          {section === "historia-cen" && (
            <Card
              title="Zapis obserwacji ceny testowej"
              description="Historia produkcyjna wymaga udokumentowanej sprzedaży i odbioru prawnego."
            >
              <form
                className="adm-card-body marketing-form"
                action={writeMarketing.bind(null, section)}
              >
                <input type="hidden" name="operation" value="price_evidence" />
                <div className="marketing-fields">
                  <Input name="product" label="Produkt testowy" />
                  <Input type="number" name="amount" label="Cena w groszach" />
                  <Input
                    type="datetime-local"
                    name="at"
                    label="Początek obserwacji UTC"
                    required={false}
                  />
                  <Input
                    type="datetime-local"
                    name="until"
                    label="Koniec obserwacji UTC"
                    required={false}
                  />
                </div>
                <Reason />
                <button className="adm-button adm-primary">
                  Zapisz obserwację
                </button>
              </form>
            </Card>
          )}
          {section === "automatyzacje" && (
            <Card title="Reguły powiadomień">
              <div className="adm-card-body marketing-grid">
                {list(result?.data).map((row) => (
                  <form
                    key={str(row.kind)}
                    className="marketing-card marketing-form"
                    action={writeMarketing.bind(null, section)}
                  >
                    <input type="hidden" name="operation" value="automation" />
                    <input type="hidden" name="kind" value={str(row.kind)} />
                    <label className="marketing-check">
                      <input
                        type="checkbox"
                        name="enabled"
                        value="yes"
                        defaultChecked={row.enabled === true}
                      />{" "}
                      {triggerLabels[str(row.kind)]}
                    </label>
                    <Reason />
                    <button className="adm-button">Zapisz regułę</button>
                  </form>
                ))}
              </div>
            </Card>
          )}
          {section === "ustawienia" && (
            <Card title="Pauza komunikacji i miesięczny plan">
              <form
                className="adm-card-body marketing-form"
                action={writeMarketing.bind(null, section)}
              >
                <input type="hidden" name="operation" value="settings" />
                <label className="marketing-check">
                  <input
                    type="checkbox"
                    name="paused"
                    value="yes"
                    defaultChecked={data.paused !== false}
                  />{" "}
                  Wstrzymaj wiadomości marketingowe
                </label>
                <Input
                  type="number"
                  name="limit"
                  label="Limit wiadomości w ciągu 7 dni"
                  value={num(data.weekly_limit, 3)}
                />
                <Input
                  type="number"
                  name="google"
                  label="Plan Google Ads w groszach"
                  value={num(data.google_budget, 70000)}
                />
                <Input
                  type="number"
                  name="meta"
                  label="Plan Meta Ads w groszach"
                  value={num(data.meta_budget, 30000)}
                />
                <Reason />
                <button className="adm-button adm-primary">
                  Zapisz ustawienia
                </button>
              </form>
            </Card>
          )}
          {!id &&
            [
              "odbiorcy",
              "kampanie",
              "kody",
              "promocje",
              "historia-cen",
              "polecenia",
              "koszyki",
              "strony",
              "banery",
            ].includes(section) && (
              <Rows
                section={section}
                data={data}
                query={query}
                mfa={admin.mfa}
                owner={admin.account.role === "superadmin"}
              />
            )}
        </>
      )}
    </>
  );
}
