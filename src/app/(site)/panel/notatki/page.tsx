import { PersonalLearning } from "@/components/lms/personal";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Moje notatki",
  "Prywatne notatki z kursów.",
  "/panel/notatki",
  { index: false },
);
export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ kurs?: string }>;
}) {
  return <PersonalLearning kind="note" course={(await searchParams).kurs} />;
}
