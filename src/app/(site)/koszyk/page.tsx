import { CartContent } from "@/components/commerce/cart";
import { CommerceHeading } from "@/components/commerce/views";
import { quoteCart, siteCart } from "@/lib/commerce/server";
import { Button } from "@/components/ui/button";
import { updateMarketingCart } from "@/lib/marketing/actions";
import { marketingConfig } from "@/lib/marketing/transport";
import { trackingKeys, trackingValue } from "@/lib/marketing/model";
import { gross } from "@/lib/commerce/model";

import { meta } from "@/lib/seo";

export const metadata = meta(
  "Koszyk",
  "Sprawdź wybrane kursy, materiały i warunki dostępu.",
  "/koszyk",
  { index: false },
);
export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const cart = await siteCart();
  const offer =
    marketingConfig() && cart?.lines.length ? await quoteCart() : null;
  const query = await searchParams;
  const referral =
    typeof query.kod === "string" && /^[A-Z0-9-]{4,44}$/.test(query.kod)
      ? query.kod
      : "";
  const sources = trackingKeys.flatMap((key) => {
    const value = trackingValue.safeParse(query[key]).data;
    return value ? [[key, value]] : [];
  });
  return (
    <>
      <CommerceHeading
        title="Koszyk"
        intro={
          cart
            ? "Sprawdź wybrane kursy, materiały i warunki dostępu."
            : "Przejrzyj lekcje i programy Kursavio."
        }
        step={1}
        test={!!cart}
      />
      <section className="container commerce-area">
        <CartContent />
        {offer && (
          <section className="marketing-card marketing-narrow">
            <h2>Kod rabatowy</h2>
            <form action={updateMarketingCart} className="marketing-form">
              <input type="hidden" name="operation" value="discount" />
              <label>
                Kod rabatowy{" "}
                <input
                  name="code"
                  maxLength={44}
                  defaultValue={offer.discountCode ?? referral}
                />
              </label>
              <Button type="submit">Zastosuj kod</Button>
            </form>
            {offer.discount ? (
              <div role="status">
                <p>
                  Kod {offer.discount.code} · rabat{" "}
                  {gross(offer.discount.amount)}.
                </p>
                <p>
                  Razem po rabacie{" "}
                  <strong>{gross(offer.total ?? offer.subtotal)}</strong>
                </p>
              </div>
            ) : (
              offer.discountCode && (
                <p role="status">
                  Ten kod jest niedostępny dla aktualnych pozycji.
                </p>
              )
            )}
            {offer.discountCode && (
              <form action={updateMarketingCart}>
                <input type="hidden" name="operation" value="discount" />
                <Button type="submit" variant="outline">
                  Usuń kod
                </Button>
              </form>
            )}
            {sources.length > 0 && (
              <form action={updateMarketingCart} className="marketing-form">
                <input type="hidden" name="operation" value="attribution" />
                {sources.map(([key, value]) => (
                  <input key={key} type="hidden" name={key} value={value} />
                ))}
                <label className="marketing-check">
                  <input type="checkbox" name="accept" value="yes" required />{" "}
                  Zapisz źródło kampanii, jeśli masz potwierdzoną zgodę w
                  ustawieniach konta.
                </label>
                <Button type="submit" variant="outline">
                  Zapisz źródło
                </Button>
              </form>
            )}
          </section>
        )}
      </section>
    </>
  );
}
