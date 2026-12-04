import { FinanceDeskPage } from "@/components/finance/desk";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Query>;
}) {
  return (
    <FinanceDeskPage
      section={(await params).section}
      query={await searchParams}
    />
  );
}
