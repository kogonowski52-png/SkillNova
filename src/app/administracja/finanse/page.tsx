import Link from "next/link";
import { FinanceDashboard } from "@/components/finance/desk";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <>
      <FinanceDashboard query={await searchParams} />
      <Link className="adm-button" href="/administracja/premium/raporty">
        Raport sprzedaży według produktu
      </Link>
    </>
  );
}
