import { DocumentList } from "@/components/finance/desk";
import { FinanceCard, FinanceNav } from "@/components/finance/shared";
import { AccountShell } from "@/components/account/shell";
import { requireAccount } from "@/lib/auth/session";
import { financeRead } from "@/lib/commerce/finance";
import { list } from "@/lib/admin/data";
import Link from "next/link";
export default async function Page() {
  const account = await requireAccount("/panel/dokumenty");
  return (
    <AccountShell
      current="/panel/dokumenty"
      title="Moje dokumenty"
      intro="Pobierz potwierdzenia zamówień, płatności i zwrotów testowych."
      name={account.profile.first_name}
    >
      <div className="finance-stack">
        <FinanceNav admin={false} />
        <FinanceCard title="Moje dokumenty testowe">
          <DocumentList rows={list(await financeRead("my_documents"))} />
          <p>
            <Link href="/panel/reklamacje?rodzaj=document">
              Poproś o dokument
            </Link>
          </p>
        </FinanceCard>
      </div>
    </AccountShell>
  );
}
