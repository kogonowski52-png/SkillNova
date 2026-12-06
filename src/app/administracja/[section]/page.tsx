import { AnalyticsCenter } from "@/components/admin/analytics";
import { notFound } from "next/navigation";
import Link from "next/link";
import { AdminOffers } from "@/components/offers/admin-offers";
import { Dashboard } from "@/components/admin/dashboard";
import { Courses } from "@/components/admin/catalog";
import { Categories, Pricing } from "@/components/admin/commerce";
import { Media } from "@/components/admin/media";
import { Banks, Exams } from "@/components/admin/academy";
import {
  Access,
  Audit,
  Customers,
  Roles,
  SupportQueue,
} from "@/components/admin/customers";
import {
  BlogAdmin,
  Cms,
  Legal,
  SeoCenter,
  Settings,
  SystemHealth,
} from "@/components/admin/website";
import { MfaForm } from "@/components/admin/forms";
import { Badge, Card, Empty, PageTitle } from "@/components/admin/ui";
import { adminHref, can, menu } from "@/lib/admin/access";
import {
  getAdmin,
  list,
  obj,
  param,
  readAdmin,
  str,
  type Query,
} from "@/lib/admin/data";

async function Search({ query }: { query: Query }) {
  const q = param(query, "q");
  const { account } = await getAdmin();
  const links = q
    ? menu
        .flatMap(
          (group) =>
            [...group.links] as (typeof menu)[number]["links"][number][],
        )
        .filter(
          (entry) =>
            can(account.role, entry[2]) &&
            entry[1]
              .toLocaleLowerCase("pl")
              .includes(q.toLocaleLowerCase("pl")),
        )
    : [];
  const result =
    q && can(account.role, "academy")
      ? await readAdmin("admin_catalog", "courses", { q, size: 8 })
      : null;
  const courses = list(obj(result?.data).rows);
  return (
    <>
      <PageTitle
        title="Wyszukiwanie w administracji"
        description={
          q
            ? "Wyniki dla „" + q + "”"
            : "Użyj pola wyszukiwania na pasku administracji."
        }
      />
      <div className="adm-columns">
        <Card title="Sekcje">
          {links.length ? (
            <ul className="adm-card-body adm-stack">
              {links.map(([segment, label]) => (
                <li key={segment}>
                  <Link className="adm-text-link" href={adminHref(segment)}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          )}
        </Card>
        {can(account.role, "academy") && (
          <Card title="Pasujące kursy">
            {courses.length ? (
              <ul className="adm-card-body adm-stack">
                {courses.map((row) => (
                  <li key={str(row.id)}>
                    <Link
                      className="adm-text-link"
                      href={adminHref("kursy/" + str(row.id))}
                    >
                      {str(row.title)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty />
            )}
          </Card>
        )}
      </div>
    </>
  );
}
async function Mfa() {
  const { mfa } = await getAdmin();
  return (
    <>
      <PageTitle
        title="Zabezpieczenie konta"
        kicker="Administracja"
        description="Potwierdź dostęp kodem TOTP przed wykonaniem krytycznych operacji."
        action={
          <Badge status={mfa ? "ready" : "planned"}>
            {mfa ? "Sesja AAL2" : "Sesja wymaga potwierdzenia"}
          </Badge>
        }
      />
      <Card
        title="Uwierzytelnianie wieloskładnikowe"
        description="Zeskanuj kod w aplikacji uwierzytelniającej, jeśli dodajesz urządzenie po raz pierwszy."
      >
        <div className="adm-card-body">
          <MfaForm verified={mfa} />
        </div>
      </Card>
    </>
  );
}
export default async function AdminSection({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ section }, query] = await Promise.all([params, searchParams]);
  switch (section) {
    case "raporty":
      return <Dashboard query={query} report />;
    case "aktywnosc":
      return <Audit query={query} title="Aktywność platformy" />;
    case "kursy":
      return <Courses query={query} />;
    case "gotowosc":
      return <Courses query={query} readiness />;
    case "kategorie":
      return <Categories />;
    case "materialy":
      return <Media query={query} />;
    case "banki-pytan":
      return <Banks query={query} />;
    case "egzaminy":
      return <Exams query={query} />;
    case "uzytkownicy":
      return <Customers query={query} />;
    case "dostepy":
      return <Access query={query} />;
    case "zgloszenia":
      return <SupportQueue query={query} />;
    case "role":
      return <Roles />;
    case "cennik":
      return <Pricing query={query} />;
    case "pakiety":
    case "sciezki":
      return <AdminOffers section={section} query={query} />;
    case "cms":
      return <Cms query={query} />;
    case "blog":
      return <BlogAdmin />;
    case "analityka":
      return <AnalyticsCenter query={query} />;
    case "seo":
      return <SeoCenter query={query} />;
    case "dokumenty":
      return <Legal query={query} />;
    case "ustawienia":
      return <Settings />;
    case "audyt":
      return <Audit query={query} />;
    case "system":
      return <SystemHealth />;
    case "mfa":
      return <Mfa />;
    case "szukaj":
      return <Search query={query} />;
    default:
      notFound();
  }
}
