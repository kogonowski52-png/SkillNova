import { allowAttempt } from "@/lib/auth/guards";
import { hotPayOfflineConfig } from "@/lib/commerce/config";
import {
  offlineHotPayAdapter,
  persistGatewayNotification,
} from "@/lib/commerce/gateway-service";
import { readBody } from "@/lib/commerce/server";

export async function POST(request: Request) {
  const headers = { "cache-control": "no-store" };
  const config = hotPayOfflineConfig();
  if (!config) return new Response(null, { status: 404, headers });
  if (!(await allowAttempt("hotpay-notification", config.accountId, 400)))
    return new Response(null, { status: 429, headers });
  const body = await readBody(request, 8192);
  if (!body) return new Response(null, { status: 413, headers });
  const event = await offlineHotPayAdapter(config).verifyWebhook(
    body,
    request.headers,
  );
  if (!event) return new Response(null, { status: 401, headers });
  return persistGatewayNotification(event);
}
