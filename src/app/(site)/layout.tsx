import { analyticsConfig } from "@/lib/marketing/analytics-server";
import { cookies } from "next/headers";
import { PrivacyPreferences } from "@/components/marketing/privacy";
import {
  currentPrivacy,
  privacyCookie,
  privacyHistory,
} from "@/lib/marketing/privacy";
import { CartProvider } from "@/components/commerce/cart";
import { siteCart } from "@/lib/commerce/server";
import { FavoritesProvider } from "@/components/favorites";
import { getCatalog } from "@/lib/catalog";
import { accountFavorites, getAccount } from "@/lib/auth/session";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [catalog, account, favorites, cart] = await Promise.all([
    getCatalog(),
    getAccount(),
    accountFavorites(),
    siteCart(),
  ]);
  const history = privacyHistory((await cookies()).get(privacyCookie)?.value);
  return (
    <CartProvider
      key={account?.id ?? "guest"}
      initial={cart?.lines ?? null}
      merge={!!cart?.merge}
    >
      <SiteHeader />
      {catalog.mode !== "database" && (
        <div className="catalog-notice" role="status">
          {catalog.mode === "demo"
            ? "Tryb demonstracyjny katalogu · konta są wyłączone"
            : "Katalog jest chwilowo niedostępny. Spróbuj ponownie później."}
        </div>
      )}
      <FavoritesProvider
        key={account?.id ?? "guest"}
        accountId={account?.id ?? null}
        initial={favorites}
      >
        <main id="tresc">{children}</main>
      </FavoritesProvider>

      <PrivacyPreferences
        history={history}
        initial={currentPrivacy(history)}
        analyticsAvailable={!!analyticsConfig()}
      />
      <SiteFooter />
    </CartProvider>
  );
}
