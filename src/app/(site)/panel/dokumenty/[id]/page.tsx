import { DocumentDetail } from "@/components/finance/desk";
import { AccountShell } from "@/components/account/shell";
import { requireAccount } from "@/lib/auth/session";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const account = await requireAccount("/panel/dokumenty/" + id);
  return (
    <AccountShell
      current="/panel/dokumenty"
      title="Dokument sprzedażowy"
      intro="Wersja zapisana dla Twojego zamówienia testowego."
      name={account.profile.first_name}
    >
      <DocumentDetail admin={false} id={id} />
    </AccountShell>
  );
}
