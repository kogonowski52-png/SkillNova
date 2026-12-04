import { ClaimList } from "@/components/finance/cases";
import { AccountShell } from "@/components/account/shell";
import { requireAccount } from "@/lib/auth/session";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const account = await requireAccount("/panel/reklamacje");
  return (
    <AccountShell
      current="/panel/reklamacje"
      title="Reklamacje"
      intro="Śledź zgłoszenia i decyzje w środowisku testowym."
      name={account.profile.first_name}
    >
      <ClaimList admin={false} query={await searchParams} />
    </AccountShell>
  );
}
