import { LegalPage } from "@/components/auth/legal-page";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Regulamin",
  "Regulamin kont Kursavio.",
  "/regulamin",
  { index: false },
);
export default function Page() {
  return <LegalPage kind="terms" title="Regulamin" />;
}
