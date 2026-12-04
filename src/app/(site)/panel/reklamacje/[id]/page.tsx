import { ClaimDetail } from "@/components/finance/cases";
import { AccountShell } from "@/components/account/shell";
import { requireAccount } from "@/lib/auth/session";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const account = await requireAccount("/panel/reklamacje/" + id);
  return (
    <AccountShell
      current="/panel/reklamacje"
      title="Szczegóły sprawy"
      intro="Historia i decyzje dotyczące Twojego zamówienia testowego."
      name={account.profile.first_name}
    >
      <ClaimDetail admin={false} id={id} />
    </AccountShell>
  );
}
