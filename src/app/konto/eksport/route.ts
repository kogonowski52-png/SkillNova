import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";

const headers = {
  "cache-control": "private, no-store",
  "content-type": "application/json; charset=utf-8",
};
export async function GET() {
  if (!(await getAccount()))
    return Response.json(
      { error: "Wymagane logowanie." },
      { status: 401, headers },
    );
  const result = await (await authDatabase())?.rpc("export_account");
  if (!result?.data || result.error)
    return Response.json(
      { error: "Eksport chwilowo niedostępny." },
      { status: 503, headers },
    );
  return new Response(JSON.stringify(result.data, null, 2), {
    headers: {
      ...headers,
      "content-disposition": 'attachment; filename="kursavio-dane.json"',
    },
  });
}
