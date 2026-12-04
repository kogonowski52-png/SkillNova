import { downloadSalesDocument } from "@/lib/commerce/sales-document-route";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return downloadSalesDocument((await params).id, true);
}
