import { customerOrder } from "@/lib/commerce/server";
import { receiptText } from "@/lib/commerce/receipt";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const order = await customerOrder((await params).id);
  if (!order) return new Response(null, { status: 404 });
  return new Response(receiptText(order), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="${order.number}.txt"`,
    },
  });
}
