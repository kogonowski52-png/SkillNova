import { notFound } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { SimulatorForm } from "@/components/commerce/forms";
import {
  BackLink,
  CommerceHeading,
  TestNotice,
} from "@/components/commerce/views";
import { simulatorEnabled } from "@/lib/commerce/config";
import { commerceMetadata, customerAttempt } from "@/lib/commerce/server";
import { gross, methodLabels, statusLabels } from "@/lib/commerce/model";

export const metadata = { title: "Symulator płatności", ...commerceMetadata };
export default async function SimulatorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!simulatorEnabled()) notFound();
  const attempt = await customerAttempt((await params).id);
  if (!attempt) notFound();
  return (
    <>
      <CommerceHeading
        title="Symulator płatności"
        intro="Wybierz wynik lokalnej próby. Status zamówienia zmieni się po zweryfikowaniu zdarzenia."
        step={3}
        test
      />
      <section className="container commerce-area commerce-sim-layout">
        <div className="commerce-sheet commerce-stack">
          <BackLink href={`/panel/zamowienia/${attempt.orderId}`}>
            Wróć do zamówienia
          </BackLink>
          <div className="commerce-simulator-top">
            <FlaskConical size={28} />
            <div>
              <span>Próba w środowisku testowym</span>
              <h2>{methodLabels[attempt.method]}</h2>
            </div>
            <strong>{gross(attempt.amount)}</strong>
          </div>
          <p className="commerce-hint">
            Zamówienie {attempt.number}. Numer karty, kod BLIK i dane bankowe są
            zbędne.
          </p>
          {attempt.scheduled && (
            <TestNotice>
              Potwierdzenie zaplanowano. Wynik będzie widoczny w szczegółach
              zamówienia.
            </TestNotice>
          )}
          {attempt.status === "pending" ? (
            <SimulatorForm id={attempt.id} />
          ) : (
            <TestNotice>
              Próba zakończona: {statusLabels[attempt.status]}.
            </TestNotice>
          )}
        </div>
      </section>
    </>
  );
}
