import { DocumentDetail } from "@/components/finance/desk";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <DocumentDetail admin id={(await params).id} />;
}
