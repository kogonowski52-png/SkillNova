import {
  NewsletterIntro,
  Signup,
  marketingAnswers,
} from "@/components/marketing/public";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Newsletter Kursavio",
  "Poradniki o danych, AI i projektowaniu. W każdej chwili możesz zmienić preferencje.",
  "/newsletter",
  { index: false },
);
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ stan?: string }>;
}) {
  const status = marketingAnswers[(await searchParams).stan ?? ""];
  return (
    <>
      <NewsletterIntro />
      <section id="zapis" className="container section marketing-narrow">
        {status && (
          <p className="marketing-notice" role="status">
            {status}
          </p>
        )}
        <Signup />
        <h2>Czego możesz się spodziewać</h2>
        <p>
          Przykładów pracy z danymi, narzędziami AI i projektowaniem. Każdy
          zapis wymaga osobnego potwierdzenia. Wiadomości zawierają link do
          zmiany preferencji.
        </p>
      </section>
    </>
  );
}
