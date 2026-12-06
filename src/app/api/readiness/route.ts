import { getCatalog } from "@/lib/catalog";

export async function GET() {
  const { mode } = await getCatalog();
  const ready = mode !== "unavailable";
  return Response.json(
    { status: ready ? "ready" : "unavailable" },
    {
      status: ready ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
