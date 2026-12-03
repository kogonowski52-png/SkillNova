import { LegalPage } from "@/components/auth/legal-page";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Polityka prywatności",
  "Zasady przetwarzania danych Kursavio.",
  "/polityka-prywatnosci",
  { index: false },
);
export default function Page() {
  return <LegalPage kind="privacy" title="Polityka prywatności" />;
}
