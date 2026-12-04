import { RefundDetail } from "@/components/finance/cases";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <RefundDetail admin id={(await params).id} />;
}
