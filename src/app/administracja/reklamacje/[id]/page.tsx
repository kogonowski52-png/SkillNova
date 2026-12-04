import { ClaimDetail } from "@/components/finance/cases";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <ClaimDetail admin id={(await params).id} />;
}
