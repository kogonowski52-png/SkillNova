import { Breadcrumb } from "@/components/breadcrumb";
import { StudentDemo } from "@/components/student-demo";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Panel kursanta — demonstracja",
  "Interaktywny podgląd planowanego panelu nauki Kursavio.",
  "/panel-demo",
  { index: false },
);

export default function Panel() {
  return (
    <>
      <div className="page-banner demo-banner">
        <div className="container">
          <Breadcrumb items={[["Panel kursanta", "/panel"]]} jsonLd={false} />
          <span className="eyebrow">Demonstracja</span>
          <h1>Panel kursanta</h1>
          <p>
            Poznaj planowany układ lekcji, postępów i osobistych notatek. Zmiany
            w podglądzie są tymczasowe.
          </p>
        </div>
      </div>
      <section className="section container demo-section">
        <StudentDemo />
      </section>
    </>
  );
}
