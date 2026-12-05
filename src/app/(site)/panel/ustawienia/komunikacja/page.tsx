import { AccountShell } from "@/components/account/shell";
import {
  CurrentPreferences,
  PreferenceOptions,
} from "@/components/marketing/preferences";
import { commerceMetadata } from "@/lib/commerce/server";
import { requireAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { marketingConfig } from "@/lib/marketing/transport";
import { marketingAnswers } from "@/components/marketing/public";

const path = "/panel/ustawienia/komunikacja";
export const metadata = commerceMetadata;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ stan?: string }>;
}) {
  const account = await requireAccount(path);
  const enabled = !!marketingConfig();
  const result = enabled
    ? await (
        await authDatabase()
      )?.rpc("marketing_customer", { operation: "preferences" })
    : null;
  const note = marketingAnswers[(await searchParams).stan ?? ""];
  return (
    <AccountShell
      title="Preferencje komunikacji"
      current={path}
      name={account.profile.first_name}
      intro="Każdy cel komunikacji wymaga osobnego wyboru. Informacje o zamówieniach i koncie trafiają do Ciebie niezależnie od preferencji."
    >
      {note && (
        <p className="marketing-notice" role="status">
          {note}
        </p>
      )}
      {enabled ? (
        <>
          <CurrentPreferences data={result?.data} account />
          <PreferenceOptions account />
        </>
      ) : (
        <p>Ustawienia marketingowe są w przygotowaniu.</p>
      )}
    </AccountShell>
  );
}
