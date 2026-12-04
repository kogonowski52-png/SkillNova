import { allowAttempt } from "@/lib/auth/guards";
import { gatewayConfig } from "@/lib/commerce/config";
import { localGateway } from "@/lib/commerce/gateway";
import { gatewayRpc } from "@/lib/commerce/gateway-service";
import { readBody } from "@/lib/commerce/server";

export async function POST(request: Request) {
  const config = gatewayConfig();
  if (!config) return new Response(null, { status: 404 });
  if (!(await allowAttempt("gateway-notification", "isolated", 400)))
    return new Response(null, { status: 429 });
  const bytes = await readBody(request, 8192);
  if (!bytes) return new Response(null, { status: 413 });
  const event = await localGateway(config).verifyWebhook(
    bytes,
    request.headers,
  );
  if (!event) return new Response(null, { status: 401 });
  try {
    const response = await gatewayRpc("event", event);
    const outcome = (response as { result?: string } | null)?.result;
    const status =
      outcome === "invalid" || outcome === "mismatch"
        ? 422
        : outcome === "conflict"
          ? 409
          : outcome &&
              [
                "applied",
                "ignored",
                "duplicate",
                "duplicate_payment",
                "late_payment",
              ].includes(outcome)
            ? 200
            : 503;
    return Response.json(
      { result: outcome ?? "unavailable" },
      { status, headers: { "cache-control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
