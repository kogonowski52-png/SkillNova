import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, BookOpen, Clock3, Layers3 } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { Button } from "@/components/ui/button";
import {
  list,
  num,
  obj,
  param,
  str,
  strings,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { requireAccount } from "@/lib/auth/session";
import { commerceConfig } from "@/lib/commerce/config";
import { finishPath } from "@/lib/commerce/offer-actions";
import { gross, uuid } from "@/lib/commerce/model";
import { authDatabase } from "@/lib/supabase/server";
import "@/app/(site)/offers.css";

const format = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  dateStyle: "medium",
  timeStyle: "short",
});
export const offerDate = (date: string) =>
  date ? format.format(new Date(date)) : "";
export const periodStates: Record<string, string> = {
  active: "Aktywny",
  ending: "Kończy się wkrótce",
  expired: "Dostęp wygasł",
  scheduled: "Oczekuje na rozpoczęcie",
  refunded: "Dostęp zakończony po zwrocie",
};
const sections = {
  bundle: [
    "Moje pakiety",
    "/panel/pakiety",
    "Kursy z Twoich zamówień i skład każdej zapisanej wersji.",
    "/pakiety",
  ],
  path: [
    "Moje ścieżki",
    "/panel/sciezki",
    "Kolejność nauki, wyniki i wymagania ukończenia.",
    "/sciezki",
  ],
  skills: [
    "Moje kompetencje",
    "/panel/kompetencje",
    "Umiejętności potwierdzone ukończeniem ścieżki.",
    "/sciezki",
  ],
  premium: [
    "Mój dostęp Premium",
    "/panel/premium",
    "Aktualny okres, biblioteka i historia jednorazowych zakupów.",
    "/premium",
  ],
} as const;
const messages: Record<string, string> = {
  ok: "Ukończenie zostało zapisane.",
  requirements: "Ukończ wymagane kursy i zalicz pozostałe elementy programu.",
  name: "Sprawdź zapis imienia i nazwiska.",
  issuer: "Wydawanie dokumentu czeka na zatwierdzenie wystawcy.",
  program: "Certyfikacja tej wersji nie została zatwierdzona.",
  unavailable: "Sprawdź stan realizacji zamówienia i ponów próbę.",
};

function CourseTimeline({ courses }: { courses: RecordData[] }) {
  const recommended = courses.find(
    (course) => course.allowed && !course.courseCompleted,
  );
  return (
    <ol className="offer-timeline9">
      {courses.map((course, index) => {
        const slug = str(course.slug);
        const lesson = str(course.last) || str(course.next);
        return (
          <li key={str(course.id)}>
            <span className="offer-step9">{index + 1}</span>
            <div>
              <h3>{str(course.title)}</h3>
              <p>
                {course.courseCompleted
                  ? "Wymagania kursu ukończone"
                  : `Ukończone lekcje ${num(course.completed)} z ${num(course.total)}`}
                {course.requiredExam === true &&
                  (course.examPassed
                    ? ` · Egzamin zaliczony (${num(course.score)}%)`
                    : " · Wymagany egzamin")}
                {course === recommended && " · Następny rekomendowany kurs"}
              </p>
              {course.allowed === true ? (
                <Link
                  className="text-link"
                  href={`/nauka/${slug}${lesson ? `/${lesson}` : ""}`}
                >
                  {num(course.completed) > 0
                    ? "Kontynuuj naukę"
                    : "Otwórz kurs"}{" "}
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <span className="offer-label9">Brak aktywnego dostępu</span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export async function AccountOffers({
  section,
  target,
  query,
}: {
  section: keyof typeof sections;
  target?: string;
  query: Query;
}) {
  const [title, path, intro, store] = sections[section];
  if (target && !uuid.safeParse(target).success) notFound();
  const { profile } = await requireAccount(target ? `${path}/${target}` : path);
  const page = Math.trunc(
    Math.max(1, Math.min(10000, Number(param(query, "page")) || 1)),
  );
  const db = await authDatabase();
  const result = commerceConfig()
    ? await db?.rpc("learning_offers", { section, target, page_no: page })
    : null;
  const data = obj(result?.data);
  const rows = list(data.rows);
  const completedSkills = [
    ...new Set(
      rows
        .filter((row) => row.completedAt)
        .flatMap((row) => strings(obj(row.snapshot).goals)),
    ),
  ];
  if (target && !rows.length) notFound();
  return (
    <AccountShell
      current={path}
      title={target ? str(rows[0]?.title, title) : title}
      name={profile.first_name}
      intro={intro}
    >
      {target && (
        <Link className="text-link" href={path}>
          Wszystkie ścieżki
        </Link>
      )}
      {section === "premium" && (
        <div className="offer-surface9 account-offer-banner9">
          <Clock3 size={25} />
          <div>
            <h2>Jednorazowy dostęp, własne tempo</h2>
            <p>
              Nowy zakup otrzyma oddzielny okres i zachowa pozostały czas
              obecnego dostępu. Kursy kupione osobno rozliczają się według
              własnych warunków.
            </p>
          </div>
          <Button asChild>
            <Link href="/premium#plany">
              {rows.length ? "Wybierz kolejny okres" : "Zobacz plany Premium"}
            </Link>
          </Button>
        </div>
      )}
      {messages[param(query, "wynik")] && (
        <p className="auth-message" role="status">
          {messages[param(query, "wynik")]}
        </p>
      )}
      {section === "skills" && (
        <section className="offer-surface9">
          <Award size={24} />
          <h2>Zdobyte kompetencje</h2>
          {completedSkills.length ? (
            <ul>
              {completedSkills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          ) : (
            <p>Kompetencje pojawią się po zapisaniu ukończenia ścieżki.</p>
          )}
          <Link href="/panel/sciezki" className="text-link">
            Przejdź do moich ścieżek
          </Link>
        </section>
      )}
      {!rows.length && section !== "skills" && (
        <div className="account-empty">
          <Layers3 size={26} />
          <h2>Brak zrealizowanych zamówień</h2>
          <p>
            {result?.error
              ? "Historia jest chwilowo niedostępna."
              : "Obejrzyj aktualny program i warunki dostępu."}
          </p>
          <Link className="text-link" href={store}>
            Przejdź do oferty <ArrowRight size={17} />
          </Link>
        </div>
      )}
      {section !== "skills" &&
        rows.map((row) => {
          const courses = list(row.courses),
            snapshot = obj(row.snapshot),
            state = str(row.state);
          const completed = courses.filter(
            (course) => course.courseCompleted,
          ).length;
          const started = courses.filter((course) => course.started).length;
          const remaining =
            state === "active" || state === "ending"
              ? num(row.remainingSeconds) * 1000
              : 0;
          const finish = finishPath.bind(null, str(row.id));
          return (
            <article
              className="offer-surface9 account-offer9"
              key={str(row.id)}
            >
              <div className="account-offer-title9">
                <div>
                  <span className="offer-state9">
                    {periodStates[state] ?? "Zrealizowany"}
                  </span>
                  {!target && <h2>{str(row.title)}</h2>}
                  <p>
                    {snapshot.edition
                      ? `Wydanie ${num(snapshot.edition)} · `
                      : ""}
                    {gross(num(row.amount))} ·{" "}
                    <Link
                      className="text-link"
                      href={`/panel/zamowienia/${str(row.orderId)}`}
                    >
                      {str(row.number)}
                    </Link>
                  </p>
                </div>
                <BookOpen size={24} />
              </div>
              {section === "premium" && (
                <dl className="offer-stats9">
                  <div>
                    <dt>Początek</dt>
                    <dd>{offerDate(str(row.start))}</dd>
                  </div>
                  <div>
                    <dt>Koniec</dt>
                    <dd>{offerDate(str(row.end))}</dd>
                  </div>
                  <div>
                    <dt>Pozostało</dt>
                    <dd>
                      {remaining > 0
                        ? remaining >= 86400000
                          ? `${Math.ceil(remaining / 86400000)} dni`
                          : `${Math.ceil(remaining / 3600000)} godz.`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>Kursy rozpoczęte / ukończone</dt>
                    <dd>
                      {started} / {completed}
                    </dd>
                  </div>
                </dl>
              )}
              {section === "path" && (
                <div className="offer-progress9">
                  <label htmlFor={str(row.id)}>
                    Kursy ukończone {completed} z {courses.length}
                  </label>
                  <progress
                    id={str(row.id)}
                    value={completed}
                    max={Math.max(1, courses.length)}
                  />
                  {Boolean(row.completedAt) && (
                    <p>Ścieżka ukończona {offerDate(str(row.completedAt))}</p>
                  )}
                </div>
              )}
              {section === "path" && !target ? (
                <Button asChild variant="outline">
                  <Link href={`${path}/${str(row.id)}`}>Otwórz plan nauki</Link>
                </Button>
              ) : (
                <CourseTimeline courses={courses} />
              )}
              {target && (
                <>
                  <h3>Warunki ukończenia</h3>
                  <p>{str(snapshot.completionTerms)}</p>
                  {snapshot.project === true && (
                    <p>
                      Projekt praktyczny ·{" "}
                      {row.projectApproved
                        ? "zaliczony przez prowadzącego"
                        : "oczekuje na ocenę"}
                    </p>
                  )}
                  {!row.completedAt && state !== "refunded" && (
                    <form action={finish}>
                      <Button type="submit">Sprawdź ukończenie ścieżki</Button>
                    </form>
                  )}
                  {row.certificate ? (
                    <Link
                      className="text-link"
                      href={`/panel/certyfikaty/${str(row.certificate)}`}
                    >
                      Otwórz certyfikat ścieżki <ArrowRight size={17} />
                    </Link>
                  ) : (
                    row.completedAt &&
                    snapshot.certificate === true && (
                      <form action={finish} className="offer-claim9">
                        <h3>Wygeneruj certyfikat ścieżki</h3>
                        <label className="offer-field9">
                          Imię{" "}
                          <input
                            name="given"
                            maxLength={80}
                            required
                            defaultValue={profile.first_name}
                          />
                        </label>
                        <label className="offer-field9">
                          Nazwisko{" "}
                          <input
                            name="family"
                            maxLength={100}
                            required
                            defaultValue={profile.last_name ?? ""}
                          />
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            name="confirmed"
                            value="yes"
                            required
                          />{" "}
                          Potwierdzam zapis danych na dokumencie
                        </label>
                        <Button type="submit">Wygeneruj PDF</Button>
                      </form>
                    )
                  )}
                </>
              )}
              {section === "premium" && (
                <Link className="text-link" href="/panel/certyfikaty">
                  Moje certyfikaty
                </Link>
              )}
            </article>
          );
        })}
      {!target && (page > 1 || num(data.total) > page * 12) && (
        <nav className="offer-pagination9" aria-label="Strony zamówień">
          {page > 1 && (
            <Link href={`${path}?page=${page - 1}`}>Poprzednia</Link>
          )}
          {num(data.total) > page * 12 && (
            <Link href={`${path}?page=${page + 1}`}>Następna</Link>
          )}
        </nav>
      )}
    </AccountShell>
  );
}
