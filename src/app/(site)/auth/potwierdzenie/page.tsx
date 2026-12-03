import { AuthFrame } from "@/components/auth/frame";
import { ConfirmForm } from "@/components/auth/confirm";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Potwierdzenie konta",
  "Potwierdź operację dotyczącą konta Kursavio.",
  "/auth/potwierdzenie",
  { index: false },
);
export default function Confirmation() {
  return (
    <AuthFrame
      title="Potwierdź operację"
      intro="Użyj przycisku, aby zatwierdzić działanie z wiadomości e-mail."
    >
      <ConfirmForm />
    </AuthFrame>
  );
}
