import Link from "next/link";
import {
  Award,
  BookOpen,
  ChartNoAxesColumn,
  Heart,
  ShoppingBag,
} from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/auth/session";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Panel kursanta",
  "Twoje konto Kursavio.",
  "/panel",
  { index: false },
);
export default async function Panel() {
  const { profile } = await requireAccount();
  return (
    <AccountShell
      current="/panel"
      title={
        profile.first_name ? `Witaj, ${profile.first_name}` : "Twój pulpit"
      }
      name={profile.first_name}
      intro="Zacznij od dostępnej lekcji albo zaplanuj, czego chcesz się nauczyć."
    >
      <article className="account-feature">
        <BookOpen size={24} />
        <span className="eyebrow">Dostępna bezpłatnie</span>
        <h2>Pierwsze polecenie dla AI</h2>
        <p>
          Jedna lekcja i ćwiczenie. Zobacz, jak przygotować polecenie z
          konkretnym celem i kontekstem.
        </p>
        <Button asChild>
          <Link href="/kursy/pierwsze-polecenie-dla-ai/lekcja">
            Otwórz lekcję
          </Link>
        </Button>
      </article>
      <div className="account-summary-grid">
        <section className="account-card">
          <h2>
            <Heart size={20} /> Ulubione
          </h2>
          <p>Twoje zapisane kursy są dostępne po zalogowaniu.</p>
          <Link className="text-link" href="/ulubione">
            Otwórz ulubione
          </Link>
        </section>
        <section id="postepy" className="account-card">
          <h2>
            <ChartNoAxesColumn size={20} /> Postępy
          </h2>
          <p>
            Śledzenie postępów zostanie udostępnione wraz z pełnymi kursami.
          </p>
        </section>
        <section id="certyfikaty" className="account-card">
          <h2>
            <Award size={20} /> Certyfikaty
          </h2>
          <p>Nie masz jeszcze certyfikatów.</p>
        </section>
        <section id="zamowienia" className="account-card">
          <h2>
            <ShoppingBag size={20} /> Zamówienia
          </h2>
          <p>Nie masz jeszcze zamówień. Sprzedaż jest w przygotowaniu.</p>
        </section>
      </div>
    </AccountShell>
  );
}
