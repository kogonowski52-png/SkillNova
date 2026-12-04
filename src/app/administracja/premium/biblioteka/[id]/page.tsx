import { AdminOfferEditor } from "@/components/offers/admin-offers";
import type { Query } from "@/lib/admin/data";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}) {
  return (
    <AdminOfferEditor
      section="premium"
      id={(await params).id}
      query={await searchParams}
    />
  );
}
