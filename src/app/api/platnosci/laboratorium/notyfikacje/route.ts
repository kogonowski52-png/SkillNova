import { allowAttempt } from "@/lib/auth/guards";
import { gatewayConfig } from "@/lib/commerce/config";
import { localGateway } from "@/lib/commerce/gateway";
import { persistGatewayNotification } from "@/lib/commerce/gateway-service";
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
  return persistGatewayNotification(event);
}
