import { SalesOrderDetail } from "@/components/commerce/admin";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <SalesOrderDetail id={(await params).id} />;
}
