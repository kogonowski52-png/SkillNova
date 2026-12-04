import { CartContent } from "@/components/commerce/cart";
import { CommerceHeading } from "@/components/commerce/views";
import { commerceMetadata, siteCart } from "@/lib/commerce/server";

export const metadata = { title: "Koszyk", ...commerceMetadata };
export default async function CartPage() {
  const cart = await siteCart();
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
      </section>
    </>
  );
}
