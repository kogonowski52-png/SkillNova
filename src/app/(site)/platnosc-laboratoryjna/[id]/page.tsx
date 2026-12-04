import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import {
  BackLink,
  CommerceHeading,
  TestNotice,
} from "@/components/commerce/views";
import { RefreshStatus } from "@/components/commerce/forms";
import { Button } from "@/components/ui/button";
import { authDatabase } from "@/lib/supabase/server";
import { gatewayConfig } from "@/lib/commerce/config";
import { gatewayAttempt } from "@/lib/commerce/gateway-service";
import { labCheckoutUrl } from "@/lib/commerce/gateway";
import { gross, methodLabels, uuid } from "@/lib/commerce/model";
import { commerceMetadata } from "@/lib/commerce/server";

export const metadata = {
  title: "Płatność laboratoryjna",
  ...commerceMetadata,
};
export default async function GatewayTransfer({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const config = gatewayConfig();
  const target = uuid.safeParse((await params).id).data;
  if (!config || !target) notFound();
  const db = await authDatabase();
  const response = await db?.rpc("commerce_gateway_customer", {
    operation: "lookup",
    target,
    account_id: config.accountId,
  });
  const attempt = gatewayAttempt.safeParse(response?.data).data;
  if (!attempt) notFound();
  const order = `/panel/zamowienia/${attempt.orderId}`;
  const href =
    attempt.status === "pending" && attempt.providerSession
      ? labCheckoutUrl(config.origin, attempt.providerSession)
      : null;
  return (
    <>
      <CommerceHeading
        title="Płatność laboratoryjna"
        intro="Przejdziesz do oddzielnej bramki działającej na danych syntetycznych."
        step={3}
        test
      />
      <section className="container commerce-area commerce-sim-layout">
        <div className="commerce-sheet commerce-stack">
          <BackLink href={order}>Wróć do zamówienia</BackLink>
          <div className="commerce-simulator-top">
            <ShieldCheck size={26} />
            <div>
              <span>Lokalna bramka demonstracyjna</span>
              <h2>{methodLabels[attempt.method]}</h2>
            </div>
            <strong>{gross(attempt.amount)}</strong>
          </div>
          <TestNotice>
            Akcja testowa. Nie podawaj kodu BLIK, danych karty ani haseł
            bankowych.
          </TestNotice>
          {href ? (
            <Button asChild className="commerce-fit">
              <a href={href.href} rel="noreferrer">
                Otwórz lokalną bramkę <ArrowRight size={17} />
              </a>
            </Button>
          ) : attempt.status === "pending" ? (
            <>
              <p>
                Oczekujemy na odczyt stanu. System sprawdzi rozpoczętą próbę
                przed umożliwieniem ponowienia.
              </p>
              <RefreshStatus />
            </>
          ) : (
            <Link className="text-link" href={order}>
              Sprawdź stan zamówienia <ArrowRight size={17} />
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
