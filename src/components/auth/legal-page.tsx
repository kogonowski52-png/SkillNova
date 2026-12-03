import { legalDocuments } from "@/lib/auth/session";

export async function LegalPage({
  kind,
  title,
}: {
  kind: "terms" | "privacy";
  title: string;
}) {
  const doc = (await legalDocuments()).find((item) => item.kind === kind);
  return (
    <article className="container section prose-page">
      <h1>{doc?.title ?? title}</h1>
      {doc ? (
        <>
          <p className="eyebrow">Wersja {doc.version}</p>
          <div className="legal-body">{doc.body}</div>
        </>
      ) : (
        <p className="auth-message" role="status">
          Zatwierdzony dokument nie jest jeszcze dostępny. Rejestracja jest
          wstrzymana.
        </p>
      )}
    </article>
  );
}
