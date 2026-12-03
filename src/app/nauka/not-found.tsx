import Link from "next/link";
export default function LearningNotFound() {
  return (
    <main className="lms-entry">
      <h1>Materiał jest niedostępny</h1>
      <p>Sprawdź program kursu lub wróć do zapisanych szkoleń.</p>
      <Link className="lms-button" href="/panel/kursy">
        Moje kursy
      </Link>
    </main>
  );
}
