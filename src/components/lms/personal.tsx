import Link from "next/link";
import { Bookmark, NotebookPen } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/auth/session";
import { getPersonal, learningHref } from "@/lib/lms/server";
import { RemovePersonal } from "./remove-personal";
import { activityDate } from "./library";

export async function PersonalLearning({
  kind,
  course,
}: {
  kind: "note" | "bookmark";
  course?: string;
}) {
  const notes = kind === "note";
  const path = notes ? "/panel/notatki" : "/panel/zakladki";
  const account = await requireAccount(path);
  const { entries, unavailable } = await getPersonal();
  const current = entries.filter((entry) => entry.kind === kind);
  const courses = [
    ...new Map(current.map((entry) => [entry.course, entry.courseTitle])),
  ];
  const visible = current.filter((entry) => !course || entry.course === course);
  const Icon = notes ? NotebookPen : Bookmark;
  return (
    <AccountShell
      current={path}
      name={account.profile.first_name}
      title={notes ? "Moje notatki" : "Zakładki"}
      intro={
        notes
          ? "Prywatne zapiski z lekcji."
          : "Zapisane miejsca do ponownego otwarcia."
      }
    >
      {current.length > 0 && (
        <form className="learning-filter-form" action={path}>
          <label>
            Kurs
            <select name="kurs" defaultValue={course ?? ""}>
              <option value="">Wszystkie kursy</option>
              {courses.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="outline">
            Filtruj
          </Button>
        </form>
      )}
      {unavailable ? (
        <p className="auth-message" role="status">
          Lista jest chwilowo niedostępna.
        </p>
      ) : visible.length ? (
        <div className="learning-notes">
          {visible.map((entry) => (
            <article
              className="account-card"
              key={`${entry.course}/${entry.version}/${entry.lesson}`}
            >
              <h2>
                <Icon size={18} />
                {entry.title}
              </h2>
              <small>
                {entry.courseTitle} · wersja {entry.version} ·{" "}
                {activityDate(entry.updated)}
              </small>
              {entry.body && <p>{entry.body}</p>}
              <div>
                {entry.available ? (
                  <Link
                    className="text-link"
                    href={learningHref(entry.course, entry.lesson)}
                    prefetch={false}
                  >
                    {notes ? "Otwórz lub edytuj w lekcji" : "Otwórz lekcję"}
                  </Link>
                ) : (
                  <small>Materiał w tej wersji jest niedostępny.</small>
                )}
                <RemovePersonal lesson={entry.key} revision={entry.revision} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="account-empty">
          <Icon size={25} />
          <h2>{notes ? "Brak zapisanych notatek" : "Brak zakładek"}</h2>
          <p>
            {notes
              ? "Notatkę możesz zapisać w narzędziach dowolnej dostępnej lekcji."
              : "Dodaj zakładkę w narzędziach lekcji, aby łatwo do niej wrócić."}
          </p>
          <Link className="text-link" href="/panel/kursy">
            Przejdź do kursów
          </Link>
        </div>
      )}
      {notes && (
        <Link className="text-link learning-section" href="/konto/eksport">
          Eksportuj notatki z danymi konta
        </Link>
      )}
    </AccountShell>
  );
}
