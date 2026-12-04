import { RefundList } from "@/components/finance/cases";
import { AccountShell } from "@/components/account/shell";
import { requireAccount } from "@/lib/auth/session";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const account = await requireAccount("/panel/zwroty");
  return (
    <AccountShell
      current="/panel/zwroty"
      title="Zwroty"
      intro="Śledź zgłoszenia i decyzje w środowisku testowym."
      name={account.profile.first_name}
    >
      <RefundList admin={false} query={await searchParams} />
    </AccountShell>
  );
}
