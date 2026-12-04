import { randomUUID } from "node:crypto";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { CheckoutForm } from "@/components/commerce/forms";
import {
  BackLink,
  CheckoutSummary,
  CommerceHeading,
  DisabledCheckout,
  TestNotice,
} from "@/components/commerce/views";
import { requireAccount } from "@/lib/auth/session";
import { commerceConfig } from "@/lib/commerce/config";
import { commerceMetadata, quoteCart } from "@/lib/commerce/server";
import { errors } from "@/lib/commerce/model";

export const metadata = { title: "Zamówienie", ...commerceMetadata };
export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ stan?: string }>;
}) {
  const enabled = !!commerceConfig();
  if (!enabled)
    return (
      <>
        <CommerceHeading
          title="Zamówienie"
          intro="Przegląd zakupu"
          step={2}
          test={false}
        />
        <div className="container commerce-area">
          <DisabledCheckout />
        </div>
      </>
    );
  const [account, cart, query] = await Promise.all([
    requireAccount("/zamowienie"),
    quoteCart(),
    searchParams,
  ]);
  return (
    <>
      <CommerceHeading
        title="Dokończ zamówienie"
        intro="Sprawdź ceny i sposób dostarczenia materiałów na Twoje konto."
        step={2}
        test
      />
      <section className="container commerce-area commerce-stack">
        <BackLink href="/koszyk">Wróć do koszyka</BackLink>
        {query.stan === "zmiana" && (
          <p className="commerce-alert" role="alert">
            <CircleAlert size={20} /> {errors.changed}
          </p>
        )}
        {!cart ? (
          <DisabledCheckout />
        ) : (
          <>
            {cart.overlap && (
              <TestNotice>
                Produkty obejmują ten sam kurs. Wróć do koszyka i usuń jedną
                pozycję.
              </TestNotice>
            )}
            {cart.pending && (
              <TestNotice>
                Co najmniej jeden kurs jest w otwartym zamówieniu.{" "}
                <Link className="text-link" href="/panel/zamowienia">
                  Zobacz swoje zamówienia
                </Link>
              </TestNotice>
            )}
            {!cart.items.length && (
              <TestNotice>
                Dodaj kurs w katalogu, aby utworzyć zamówienie.
              </TestNotice>
            )}
            {cart.items.length > 0 && (
              <div className="commerce-grid commerce-checkout-grid">
                {cart.ready ? (
                  <CheckoutForm
                    key={cart.quote}
                    requestKey={randomUUID()}
                    quote={cart.quote}
                    email={account.email}
                    documents={cart.documents}
                    total={cart.subtotal}
                  />
                ) : (
                  <div className="commerce-sheet">
                    <h2>Sprawdź warunki zakupu</h2>
                    <p>
                      Nie można potwierdzić zamówienia z obecnym koszykiem lub
                      zestawem dokumentów.
                    </p>
                    <BackLink href="/koszyk">Sprawdź koszyk</BackLink>
                  </div>
                )}
                <CheckoutSummary cart={cart} />
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
