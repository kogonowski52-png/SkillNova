import { allowAttempt } from "@/lib/auth/guards";
import { commerceConfig, simulatorEnabled } from "@/lib/commerce/config";
import { machine } from "@/lib/commerce/machine";
import { readBody } from "@/lib/commerce/server";
import { simulator } from "@/lib/commerce/simulator";

const status: Record<string, number> = {
  applied: 200,
  ignored: 200,
  duplicate: 200,
  duplicate_payment: 200,
  late_payment: 200,
  mismatch: 422,
  conflict: 409,
  invalid: 422,
};
export async function POST(request: Request) {
  const config = commerceConfig();
  if (!config || !simulatorEnabled())
    return new Response(null, { status: 404 });
  if (!(await allowAttempt("simulator-webhook", "local", 1200)))
    return new Response(null, { status: 429 });
  const actual = await readBody(request, 4096);
  const event =
    actual &&
    simulator(config.origin, config.webhookKey, async () => null).verifyWebhook(
      actual,
      request.headers,
    );
  if (!event) return new Response(null, { status: 401 });
  try {
    const { data } = await machine("event", event);
    const result = (data as { result?: string } | null)?.result ?? "invalid";
    return Response.json(
      { result },
      {
        status: status[result] ?? 422,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
