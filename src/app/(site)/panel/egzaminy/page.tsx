import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { assessmentSlug, attemptState, stateNames } from "@/domain/assessment";
import { requireAccount } from "@/lib/auth/session";
import {
  attemptHref,
  dateLabel,
  examHref,
  getAssessmentOverview,
  getExamHistory,
} from "@/lib/assessment/server";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Egzaminy i wyniki",
  "Prywatna historia podejść.",
  "/panel/egzaminy",
  { index: false },
);
export default async function ExamsPanel({
  searchParams,
}: {
  searchParams: Promise<{ kurs?: string; stan?: string; strona?: string }>;
}) {
  const { profile } = await requireAccount("/panel/egzaminy");
  const query = await searchParams;
  const course = assessmentSlug.safeParse(query.kurs);
  const state = attemptState.safeParse(query.stan);
  const page = Math.min(
    500,
    Math.max(1, Number.parseInt(query.strona ?? "1", 10) || 1),
  );
  const [results, courses] = await Promise.all([
    getExamHistory(course.data ?? null, state.data ?? null, (page - 1) * 20),
    getAssessmentOverview(),
  ]);
  const known = [
    ...new Map([
      ...courses.map((item) => [item.course, item.title] as const),
      ...results.map(
        (item) => [item.rules.course, item.rules.courseTitle] as const,
      ),
    ]),
  ];
  const href = (other: number) => {
    const pairs = new URLSearchParams({ strona: String(other) });
    if (course.success) pairs.set("kurs", course.data);
    if (state.success) pairs.set("stan", state.data);
    return `/panel/egzaminy?${pairs}`;
  };
  return (
    <AccountShell
      current="/panel/egzaminy"
      title="Egzaminy i wyniki"
      name={profile.first_name}
      intro="Zaliczone quizy, egzaminy oraz podejścia, do których możesz wrócić."
    >
      {courses.length > 0 && (
        <section className="exam-card exam-history-available">
          <h2>
            <ClipboardCheck size={20} /> Sprawdź swoją wiedzę
          </h2>
          {courses.map(({ course, title, final }) => (
            <article key={course}>
              <div>
                <strong>{title}</strong>
                <p>
                  {final.passed
                    ? "Egzamin zaliczony"
                    : final.lessonsReady && final.quizzesReady
                      ? "Możesz rozpocząć egzamin"
                      : "Zobacz wymagania i zaliczenia"}
                </p>
              </div>
              <Link
                className="exam-button secondary"
                href={examHref(course, final.slug)}
              >
                {final.resume ? "Wznów" : "Przejdź do egzaminu"}
              </Link>
            </article>
          ))}
        </section>
      )}
      <section className="exam-card exam-history">
        <h2>Historia podejść</h2>
        <form
          className="exam-form exam-history-filter"
          action="/panel/egzaminy"
        >
          <label>
            Kurs
            <select name="kurs" defaultValue={course.data ?? ""}>
              <option value="">Wszystkie kursy</option>
              {known.map(([slug, title]) => (
                <option key={slug} value={slug}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Stan
            <select name="stan" defaultValue={state.data ?? ""}>
              <option value="">Wszystkie stany</option>
              {attemptState.options.map((value) => (
                <option key={value} value={value}>
                  {stateNames[value]}
                </option>
              ))}
            </select>
          </label>
          <button className="exam-button secondary">Filtruj</button>
        </form>
        {results.length ? (
          <div className="exam-table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Podejście</th>
                  <th scope="col">Stan</th>
                  <th scope="col">Wynik</th>
                  <th scope="col">Kolejny krok</th>
                </tr>
              </thead>
              <tbody>
                {results.slice(0, 20).map((item) => (
                  <tr key={item.id}>
                    <th scope="row">
                      {item.rules.title}
                      <small>
                        {item.rules.courseTitle} · {dateLabel(item.started)} ·
                        nr {item.number} z {item.attempts}
                      </small>
                    </th>
                    <td>
                      <span
                        className={`exam-pill ${item.state === "passed" ? "positive" : ""}`}
                      >
                        {stateNames[item.state]}
                      </span>
                    </td>
                    <td>
                      {item.percent === null ? "—" : `${item.percent}%`}
                      <small>
                        {item.best === null ? "" : `Najlepszy ${item.best}%`}
                      </small>
                    </td>
                    <td>
                      <Link className="exam-link" href={attemptHref(item.id)}>
                        {item.state === "open" ? "Wznów" : "Szczegóły"}
                      </Link>
                      {item.state !== "open" && (
                        <Link
                          className="exam-link exam-history-rules"
                          href={examHref(item.rules.course, item.rules.slug)}
                        >
                          Zasady kolejnego podejścia
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="exam-empty">
            W tym widoku nie ma podejść. Rozpocznij quiz z programu dostępnego
            kursu.
          </p>
        )}
        {(page > 1 || results.length > 20) && (
          <nav aria-label="Strony historii" className="exam-button-row">
            {page > 1 && (
              <Link className="exam-button secondary" href={href(page - 1)}>
                Poprzednia strona
              </Link>
            )}
            {results.length > 20 && (
              <Link className="exam-button secondary" href={href(page + 1)}>
                Następna strona
              </Link>
            )}
          </nav>
        )}
      </section>
    </AccountShell>
  );
}
