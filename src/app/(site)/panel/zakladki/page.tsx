import { PersonalLearning } from "@/components/lms/personal";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Zakładki",
  "Zapisane lekcje.",
  "/panel/zakladki",
  { index: false },
);
export default async function BookmarksPage({
  searchParams,
}: {
  searchParams: Promise<{ kurs?: string }>;
}) {
  return (
    <PersonalLearning kind="bookmark" course={(await searchParams).kurs} />
  );
}
