import { AccountShell } from "@/components/account/shell";
import { AccountSettings } from "@/components/account/settings";
import { requireAccount } from "@/lib/auth/session";
import { meta } from "@/lib/seo";
import { captchaSiteKey } from "@/lib/supabase/config";
import { authDatabase } from "@/lib/supabase/server";

export const metadata = meta(
  "Ustawienia konta",
  "Zarządzaj kontem Kursavio.",
  "/panel/ustawienia",
  { index: false },
);
export default async function Settings() {
  const account = await requireAccount("/panel/ustawienia");
  const db = await authDatabase();
  const [marketing, deletion] = await Promise.all([
    db
      ?.from("consents")
      .select("granted")
      .eq("user_id", account.id)
      .eq("kind", "marketing")
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      ?.from("account_deletion_requests")
      .select("id")
      .eq("user_id", account.id)
      .eq("state", "pending")
      .maybeSingle(),
  ]);
  return (
    <AccountShell
      current="/panel/ustawienia"
      title="Ustawienia konta"
      name={account.profile.first_name}
      intro="Zarządzaj danymi, hasłem i swoimi preferencjami."
    >
      <AccountSettings
        profile={account.profile}
        email={account.email}
        marketing={marketing?.data?.granted ?? false}
        deletionRequested={!!deletion?.data}
        siteKey={captchaSiteKey()}
      />
    </AccountShell>
  );
}
