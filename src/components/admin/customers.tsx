import { randomUUID } from "node:crypto";
import { z } from "zod";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminHref, can, roleNames } from "@/lib/admin/access";
import {
  adminDate,
  list,
  need,
  num,
  obj,
  queryFilters,
  readAdmin,
  str,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { roles } from "@/lib/supabase/database";
import {
  AdminForm,
  Area,
  Check,
  Drawer,
  Field,
  Hidden,
  Select,
  type Option,
} from "./forms";
import {
  Badge,
  Card,
  Filters,
  LinkButton,
  PageNav,
  PageTitle,
  ReadProblem,
  Table,
  listOfOptions,
  statusLabels,
  withQuery,
} from "./ui";

const sources: Option[] = [
  ["admin", "Administracja"],
  ["free_enrollment", "Bezpłatny zapis"],
  ["purchase", "Zakup"],
  ["subscription", "Abonament"],
];
const userPath = (id: unknown) => adminHref("uzytkownicy/" + str(id));
const casePath = (id: unknown) => adminHref("zgloszenia/" + str(id));
const person = (row: RecordData) =>
  [str(row.first_name), str(row.last_name)].join(" ").trim();
const roleOptions = Object.entries(roleNames);
const roleLabel = (value: unknown) =>
  roleNames[str(value) as keyof typeof roleNames];
const cases: Option[] = [
  ["lesson", "Materiały i lekcje"],
  ["technical", "Problemy techniczne"],
  ["account", "Konto"],
  ["access", "Dostęp do kursów"],
  ["certificate", "Certyfikaty"],
  ["privacy", "Prywatność"],
];
const states: Option[] = [
  "new",
  "working",
  "waiting",
  "resolved",
  "closed",
].map((key) => [key, statusLabels[key]]);
const priority: Option[] = ["low", "normal", "urgent"].map((key) => [
  key,
  statusLabels[key],
]);
const srcLabel = (value: unknown) =>
  sources.find(([key]) => key === value)?.[1] ?? str(value);
const entitlement = (row: RecordData) =>
  row.revoked_at
    ? "revoked"
    : row.expires_at && Date.parse(str(row.expires_at)) <= Date.now()
      ? "expired"
      : "valid";
const accessKey = (row: RecordData) =>
  [row.user_id, row.course_id, row.source, row.source_reference].join(":");

function GrantForm({ user }: { user?: string }) {
  return (
    <AdminForm mode="grant" label="Przyznaj dostęp">
      <Hidden
        values={{ reference: randomUUID(), ...(user ? { id: user } : {}) }}
      />
      {!user && <Field name="id" label="Identyfikator konta (UUID)" required />}
      <Field
        name="course"
        label="Identyfikator opublikowanego kursu"
        placeholder="SN-001"
        required
      />
      <Field
        name="expires"
        label="Wygaśnięcie"
        type="date"
        hint="Pole puste oznacza uprawnienie bezterminowe. Data oznacza początek dnia w Warszawie."
      />
      <Area name="reason" label="Uzasadnienie" required maxLength={600} />
    </AdminForm>
  );
}
export async function Customers({ query }: { query: Query }) {
  await need("customers");
  const response = await readAdmin(
    "admin_desk",
    "customers",
    queryFilters(query, ["q", "role", "state", "sort"]),
  );
  const result = obj(response.data),
    path = adminHref("uzytkownicy");
  return (
    <>
      <PageTitle
        title="Użytkownicy"
        kicker="Klienci"
        description="Konta, weryfikacja adresów, przypisane role i aktywność edukacyjna."
      />
      <Card>
        <Filters
          path={path}
          query={query}
          search="Imię, nazwisko, e-mail lub UUID"
          filters={[
            { name: "role", label: "Rola", options: roleOptions },
            {
              name: "state",
              label: "Stan konta",
              options: ["verified", "unverified", "suspended"].map((key) => [
                key,
                statusLabels[key],
              ]),
            },
            {
              name: "sort",
              label: "Sortuj",
              options: [
                ["email", "Adres e-mail"],
                ["newest", "Najnowsze konta"],
              ],
            },
          ]}
        />
        {response.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Użytkownicy Kursavio"
            rows={list(result.rows)}
            keyOf={(row) => str(row.id)}
            columns={[
              {
                title: "Użytkownik",
                cell: (row) => (
                  <div className="adm-inline">
                    <span className="adm-avatar">
                      {(person(row) || str(row.email))
                        .slice(0, 1)
                        .toUpperCase() || "K"}
                    </span>
                    <div>
                      <Link href={userPath(row.id)}>
                        {person(row) || str(row.email)}
                      </Link>
                      <small>
                        {person(row) ? str(row.email) : str(row.id)}
                      </small>
                    </div>
                  </div>
                ),
              },
              { title: "Rola", cell: (row) => roleLabel(row.role) },
              {
                title: "Konto",
                cell: (row) => (
                  <Badge
                    status={
                      row.suspended_at
                        ? "suspended"
                        : row.email_confirmed_at
                          ? "verified"
                          : "unverified"
                    }
                  />
                ),
              },
              {
                title: "Rejestracja",
                cell: (row) => adminDate(row.created_at),
              },
              {
                title: "Kursy",
                cell: (row) =>
                  typeof row.access_count === "number" ? row.access_count : "—",
              },
              {
                title: "Ostatnia nauka",
                cell: (row) => adminDate(row.last_learning, true),
              },
            ]}
          />
        )}
        <PageNav data={result} query={query} path={path} />
      </Card>
    </>
  );
}

export async function Customer({ id }: { id: string }) {
  const { account, mfa } = await need("customers");
  if (!z.uuid().safeParse(id).success) notFound();
  const response = await readAdmin("admin_desk", "customer", { id });
  if (response.failed) return <ReadProblem />;
  if (!response.data) notFound();
  const result = obj(response.data),
    user = obj(result.account);
  return (
    <>
      <PageTitle
        title={person(user) || str(user.email)}
        kicker="Konto kursanta"
        description={str(user.email)}
        action={
          <Badge
            status={
              user.suspended
                ? "suspended"
                : user.confirmed_at
                  ? "verified"
                  : "unverified"
            }
          />
        }
      />
      <div className="adm-stack">
        <div className="adm-columns">
          <Card title="Dane konta">
            <dl className="adm-card-body adm-details">
              {[
                ["Identyfikator", id],
                ["Adres e-mail", str(user.email)],
                ["Rejestracja", adminDate(user.created_at, true)],
                ["Weryfikacja adresu", adminDate(user.confirmed_at, true)],
                ["Rola", roleLabel(user.role)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card
            title="Operacje na koncie"
            description="Czynności wymagające dodatkowej autoryzacji trafiają do dziennika."
          >
            <div className="adm-card-body adm-stack">
              {can(account.role, "access") && (
                <div>
                  <Drawer
                    title="Przyznaj dostęp do kursu"
                    button="Przyznaj dostęp"
                  >
                    <GrantForm user={id} />
                  </Drawer>
                </div>
              )}
              {can(account.role, "owner") && account.id !== id && (
                <div className="adm-inline">
                  <Drawer title="Zmień rolę konta" button="Zmień rolę">
                    <AdminForm
                      mode="role"
                      label="Zmień rolę"
                      critical
                      mfa={mfa}
                    >
                      <Hidden values={{ id }} />
                      <Select
                        name="role"
                        label="Nowa rola"
                        options={roleOptions}
                        value={str(user.role)}
                      />
                      <Area
                        name="reason"
                        label="Uzasadnienie"
                        required
                        maxLength={600}
                      />
                    </AdminForm>
                  </Drawer>
                  {["admin", "superadmin"].includes(str(user.role)) && (
                    <Drawer
                      title="Uprawnienie do recenzji eksperckiej"
                      button="Recenzja ekspercka"
                    >
                      <AdminForm
                        mode="expert"
                        label="Zapisz uprawnienie"
                        critical
                        mfa={mfa}
                      >
                        <Hidden
                          values={{ id, approved: user.expert !== true }}
                        />
                        <Area
                          name="reason"
                          label="Uzasadnienie i zakres kompetencji"
                          maxLength={600}
                          required
                        />
                        <Check
                          name="confirmed"
                          label="Potwierdzam decyzję po zweryfikowaniu kwalifikacji"
                          required
                        />
                      </AdminForm>
                    </Drawer>
                  )}
                  {user.role !== "superadmin" && (
                    <Drawer
                      title={
                        user.suspended
                          ? "Przywrócenie konta"
                          : "Zawieszenie konta"
                      }
                      button={
                        user.suspended ? "Przywróć konto" : "Zawieś konto"
                      }
                    >
                      <p>
                        Zawieszenie kończy aktywne sesje i wstrzymuje dostęp do
                        nauki. Historia i źródła dostępu pozostają zapisane.
                      </p>
                      <AdminForm
                        mode="suspend"
                        label={
                          user.suspended ? "Przywróć konto" : "Zawieś konto"
                        }
                        critical
                        mfa={mfa}
                      >
                        <Hidden
                          values={{ id, suspended: user.suspended !== true }}
                        />
                        <Area
                          name="reason"
                          label="Uzasadnienie"
                          required
                          maxLength={600}
                        />
                        <Check
                          label="Potwierdzam zmianę stanu konta"
                          name="confirmed"
                          required
                        />
                      </AdminForm>
                    </Drawer>
                  )}
                </div>
              )}
              {!can(account.role, "access") && (
                <p>Uprawnienia obsługi obejmują historię zgłoszeń.</p>
              )}
            </div>
          </Card>
        </div>
        {can(account.role, "access") && (
          <>
            <Card title="Źródła dostępu">
              <Table
                caption="Dostępy użytkownika"
                rows={list(result.access)}
                keyOf={accessKey}
                columns={[
                  { title: "Kurs", cell: (row) => str(row.course_id) },
                  { title: "Źródło", cell: (row) => srcLabel(row.source) },
                  {
                    title: "Przyznanie",
                    cell: (row) => adminDate(row.granted_at, true),
                  },
                  {
                    title: "Wygasa",
                    cell: (row) =>
                      row.expires_at
                        ? adminDate(row.expires_at)
                        : "Bezterminowy",
                  },
                  {
                    title: "Stan",
                    cell: (row) => <Badge status={entitlement(row)} />,
                  },
                ]}
              />
            </Card>
            <div className="adm-columns">
              <Card title="Postępy">
                <Table
                  caption="Postępy użytkownika"
                  rows={list(result.progress)}
                  keyOf={(row) => [row.course_id, row.version].join(":")}
                  columns={[
                    { title: "Kurs", cell: (row) => str(row.course_id) },
                    {
                      title: "Ukończone lekcje",
                      cell: (row) =>
                        num(row.completed) +
                        " z " +
                        num(row.opened) +
                        " rozpoczętych",
                    },
                    {
                      title: "Ostatnia aktywność",
                      cell: (row) => adminDate(row.last_activity, true),
                    },
                  ]}
                />
              </Card>
              <Card title="Wyniki egzaminów">
                <Table
                  caption="Wyniki użytkownika"
                  rows={list(result.exams)}
                  keyOf={(row) => str(row.id)}
                  columns={[
                    { title: "Egzamin", cell: (row) => str(row.title) },
                    {
                      title: "Punkty",
                      cell: (row) =>
                        num(row.points) + "/" + num(row.max_points),
                    },
                    {
                      title: "Stan",
                      cell: (row) => <Badge status={row.state} />,
                    },
                  ]}
                />
              </Card>
            </div>
            <Card title="Certyfikaty">
              <Table
                caption="Certyfikaty użytkownika"
                rows={list(result.certificates)}
                keyOf={(row) => str(row.id)}
                columns={[
                  {
                    title: "Certyfikat",
                    cell: (row) => (
                      <Link href={adminHref("certyfikaty/" + str(row.id))}>
                        {str(row.serial)}
                      </Link>
                    ),
                  },
                  { title: "Wydany", cell: (row) => adminDate(row.issued_at) },
                  {
                    title: "Stan",
                    cell: (row) => (
                      <Badge status={row.revoked_at ? "revoked" : "valid"} />
                    ),
                  },
                ]}
              />
            </Card>
          </>
        )}
        <Card title="Sprawy klienta">
          <Table
            caption="Zgłoszenia użytkownika"
            rows={list(result.requests)}
            keyOf={(row) => str(row.id)}
            columns={[
              {
                title: "Sprawa",
                cell: (row) => (
                  <Link href={casePath(row.id)}>{str(row.title)}</Link>
                ),
              },
              { title: "Stan", cell: (row) => <Badge status={row.status} /> },
              { title: "Utworzono", cell: (row) => adminDate(row.created_at) },
            ]}
          />
        </Card>
        {can(account.role, "owner") && (
          <Card
            title="Wnioski o usunięcie konta"
            description="Realizacja usunięcia wymaga procedury retencji i weryfikacji tożsamości."
          >
            <Table
              caption="Wnioski dotyczące usunięcia konta"
              rows={list(result.privacy)}
              keyOf={(row) => str(row.id)}
              columns={[
                { title: "Identyfikator", cell: (row) => str(row.id) },
                {
                  title: "Wpłynął",
                  cell: (row) => adminDate(row.requested_at),
                },
                {
                  title: "Status",
                  cell: (row) =>
                    ({
                      pending: "Oczekuje",
                      completed: "Zrealizowany",
                      declined: "Odrzucony",
                    })[str(row.state)] ?? str(row.state),
                },
                {
                  title: "Operacje",
                  cell: (row) =>
                    row.state === "pending" ? (
                      <Drawer
                        title="Rozpatrzenie wniosku"
                        button="Odrzuć wniosek"
                      >
                        <AdminForm
                          mode="privacy"
                          label="Zapisz odmowę"
                          critical
                          mfa={mfa}
                        >
                          <Hidden
                            values={{ id: str(row.id), state: "declined" }}
                          />
                          <Area
                            name="reason"
                            label="Uzasadnienie"
                            required
                            maxLength={600}
                          />
                        </AdminForm>
                      </Drawer>
                    ) : null,
                },
              ]}
            />
          </Card>
        )}
        {can(account.role, "audit") && (
          <Card title="Operacje administracyjne">
            <Table
              caption="Operacje dotyczące konta"
              rows={list(result.audit)}
              keyOf={(row) => [row.action, row.created_at].join(":")}
              columns={[
                { title: "Operacja", cell: (row) => str(row.action) },
                {
                  title: "Data",
                  cell: (row) => adminDate(row.created_at, true),
                },
              ]}
            />
          </Card>
        )}
      </div>
    </>
  );
}

export async function Access({ query }: { query: Query }) {
  await need("access");
  const response = await readAdmin(
    "admin_desk",
    "access",
    queryFilters(query, ["q", "source"]),
  );
  const data = obj(response.data),
    path = adminHref("dostepy");
  return (
    <>
      <PageTitle
        title="Dostępy do kursów"
        kicker="Klienci"
        description="Uprawnienia są niezależne. Cofnięcie przyznania ręcznego zachowuje pozostałe źródła."
        action={
          <Drawer title="Nowy dostęp do kursu" button="Przyznaj dostęp">
            <GrantForm />
          </Drawer>
        }
      />
      <Card>
        <Filters
          path={path}
          query={query}
          search="Konto, kurs lub identyfikator"
          filters={[{ name: "source", label: "Źródło", options: sources }]}
        />
        {response.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Uprawnienia do kursów"
            rows={list(data.rows)}
            keyOf={accessKey}
            columns={[
              {
                title: "Konto",
                cell: (row) => (
                  <Link href={userPath(row.user_id)}>{str(row.email)}</Link>
                ),
              },
              {
                title: "Kurs",
                cell: (row) => (
                  <>
                    <b>{str(row.title)}</b>
                    <small>{str(row.course_id)}</small>
                  </>
                ),
              },
              { title: "Źródło", cell: (row) => srcLabel(row.source) },
              {
                title: "Przyznanie",
                cell: (row) => adminDate(row.granted_at, true),
              },
              {
                title: "Wygaśnięcie",
                cell: (row) =>
                  row.expires_at
                    ? adminDate(row.expires_at, true)
                    : "Bezterminowy",
              },
              {
                title: "Status",
                cell: (row) => <Badge status={entitlement(row)} />,
              },
              {
                title: "Operacje",
                cell: (row) =>
                  row.source === "admin" && !row.revoked_at ? (
                    <Drawer title="Cofnij dostęp ręczny" button="Cofnij">
                      <AdminForm
                        mode="revoke"
                        label="Cofnij dostęp"
                        buttonClass="adm-button adm-danger"
                      >
                        <Hidden
                          values={{
                            id: str(row.user_id),
                            course: str(row.course_id),
                            reference: str(row.source_reference),
                          }}
                        />
                        <Area
                          name="reason"
                          label="Uzasadnienie cofnięcia"
                          required
                          maxLength={600}
                        />
                        <Check
                          label="Potwierdzam cofnięcie tego uprawnienia"
                          name="confirmed"
                          required
                        />
                      </AdminForm>
                    </Drawer>
                  ) : null,
              },
            ]}
          />
        )}
        <PageNav data={data} query={query} path={path} />
      </Card>
    </>
  );
}
export async function SupportQueue({ query }: { query: Query }) {
  await need("support");
  const response = await readAdmin(
    "admin_desk",
    "support",
    queryFilters(query, ["q", "state", "category"]),
  );
  const data = obj(response.data),
    path = adminHref("zgloszenia");
  return (
    <>
      <PageTitle
        title="Obsługa zgłoszeń"
        kicker="Klienci"
        description="Sprawy kursantów, korekty dokumentów i wnioski o prywatność."
      />
      <Card>
        <Filters
          path={path}
          query={query}
          search="Identyfikator lub temat"
          filters={[
            { name: "state", label: "Status", options: states },
            { name: "category", label: "Rodzaj", options: cases },
          ]}
        />
        {response.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Kolejka zgłoszeń"
            rows={list(data.rows)}
            keyOf={(row) => str(row.id)}
            columns={[
              {
                title: "Sprawa",
                cell: (row) => (
                  <>
                    <Link href={casePath(row.id)}>{str(row.title)}</Link>
                    <small>{str(row.id)}</small>
                  </>
                ),
              },
              {
                title: "Rodzaj",
                cell: (row) =>
                  cases.find(([key]) => key === row.category)?.[1] ??
                  str(row.category),
              },
              {
                title: "Priorytet",
                cell: (row) => <Badge status={row.priority} />,
              },
              { title: "Status", cell: (row) => <Badge status={row.status} /> },
              {
                title: "Aktualizacja",
                cell: (row) => adminDate(row.updated_at, true),
              },
            ]}
          />
        )}
        <PageNav data={data} query={query} path={path} />
      </Card>
    </>
  );
}
export async function SupportCase({ id }: { id: string }) {
  await need("support");
  if (!z.uuid().safeParse(id).success) notFound();
  const [response, operators] = await Promise.all([
    readAdmin("admin_desk", "case", { id }),
    readAdmin("admin_desk", "operators"),
  ]);
  if (response.failed) return <ReadProblem />;
  if (!response.data) notFound();
  const row = obj(response.data),
    messages = list(row.messages);
  return (
    <>
      <PageTitle
        title={str(row.title)}
        kicker="Zgłoszenie"
        description={"Wpłynęło " + adminDate(row.created_at, true)}
        action={<Badge status={row.status} />}
      />
      <div className="adm-columns">
        <Card title="Historia sprawy">
          <div className="adm-card-body adm-stack">
            <div className="adm-thread">
              <b>Treść zgłoszenia</b>
              <p>{str(row.body)}</p>
            </div>
            {messages.map((message) => (
              <div
                className="adm-thread"
                key={num(message.id)}
                data-note={message.kind === "note"}
              >
                <div className="adm-inline">
                  <b>
                    {
                      {
                        reply: "Odpowiedź obsługi",
                        customer: "Wiadomość kursanta",
                        note: "Notatka wewnętrzna",
                        event: "Zmiana sprawy",
                      }[str(message.kind)]
                    }
                  </b>
                  <small>{adminDate(message.created_at, true)}</small>
                </div>
                <p>{str(message.body)}</p>
              </div>
            ))}
            <LinkButton secondary href={userPath(row.user_id)}>
              Konto kursanta
            </LinkButton>
            {str(row.source_key).startsWith("certificate:") && (
              <LinkButton secondary href={adminHref("certyfikaty")}>
                Kolejka korekt
              </LinkButton>
            )}
          </div>
        </Card>
        <Card title="Rozpatrzenie zgłoszenia">
          <div className="adm-card-body">
            <AdminForm
              mode="case"
              key={num(row.revision)}
              label="Zapisz zgłoszenie"
            >
              <Hidden values={{ id, revision: num(row.revision) }} />
              <Select
                name="state"
                label="Status"
                options={states}
                value={str(row.status)}
              />
              <Select
                name="priority"
                label="Priorytet"
                options={priority}
                value={str(row.priority)}
              />
              <Select
                name="assignee"
                label="Osoba prowadząca"
                options={listOfOptions(operators.data, "id", "label")}
                value={str(row.assignee)}
                blank="Bez przypisania"
              />
              <Select
                name="kind"
                label="Rodzaj wiadomości"
                options={[
                  ["reply", "Odpowiedź dla kursanta"],
                  ["note", "Notatka wewnętrzna"],
                ]}
                value="reply"
              />
              <Area name="message" label="Wiadomość" maxLength={4000} />
            </AdminForm>
          </div>
        </Card>
      </div>
    </>
  );
}
export async function Audit({
  query,
  title = "Dziennik audytowy",
}: {
  query: Query;
  title?: string;
}) {
  await need("audit");
  const response = await readAdmin(
    "admin_desk",
    "audit",
    queryFilters(query, ["q", "operation", "from", "to"]),
  );
  const data = obj(response.data),
    path = adminHref(title === "Aktywność platformy" ? "aktywnosc" : "audyt");
  return (
    <>
      <PageTitle
        title={title}
        kicker="System"
        description="Rejestr zmian w katalogu, uprawnieniach i ustawieniach."
      />
      <Card>
        <Filters
          path={path}
          query={query}
          search="Operacja, operator lub identyfikator obiektu"
          fields={[{ name: "operation", label: "Typ operacji" }]}
        />
        {response.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Operacje administracyjne"
            rows={list(data.rows)}
            keyOf={(row) => num(row.id)}
            columns={[
              {
                title: "Operacja",
                cell: (row) => (
                  <>
                    <b>{str(row.action)}</b>
                    <small>
                      {str(
                        obj(row.detail).object,
                        str(obj(row.detail).document),
                      )}
                    </small>
                  </>
                ),
              },
              {
                title: "Operator",
                cell: (row) => str(row.actor_id, "Operacja systemowa"),
              },
              { title: "Data", cell: (row) => adminDate(row.created_at, true) },
              {
                title: "Uzasadnienie",
                cell: (row) => str(obj(row.detail).reason, "—"),
              },
            ]}
          />
        )}
        <PageNav data={data} query={query} path={path} />
      </Card>
    </>
  );
}
export async function Roles() {
  await need("owner");
  return (
    <>
      <PageTitle
        title="Role i uprawnienia"
        kicker="Klienci"
        description="Role kont zmienisz w szczegółach użytkownika."
        action={
          <LinkButton
            href={withQuery(adminHref("uzytkownicy"), {}, { role: "editor" })}
            secondary
          >
            Otwórz użytkowników
          </LinkButton>
        }
      />
      <Card title="Macierz podstawowych operacji">
        <Table
          caption="Macierz uprawnień"
          rows={roles.map((role) => ({ role }))}
          keyOf={(row) => str(row.role)}
          columns={[
            { title: "Rola", cell: (row) => roleLabel(row.role) },
            ...(
              [
                ["academy", "Katalog"],
                ["questions", "Banki"],
                ["customers", "Klienci"],
                ["pricing", "Ceny"],
                ["publish", "Publikacja"],
                ["owner", "Ustawienia i role"],
              ] as const
            ).map(([permission, title]) => ({
              title,
              cell: (row: RecordData) => (
                <Badge
                  status={
                    can(str(row.role) as keyof typeof roleNames, permission)
                      ? "ready"
                      : "draft"
                  }
                >
                  {can(str(row.role) as keyof typeof roleNames, permission)
                    ? "Dostęp"
                    : "Brak dostępu"}
                </Badge>
              ),
            })),
          ]}
        />
      </Card>
    </>
  );
}
