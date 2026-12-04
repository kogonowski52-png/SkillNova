import { getAccount } from "@/lib/auth/session";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/supabase/server";
import { commerceConfig } from "@/lib/commerce/config";
import { cartMutation, cartSchema, productSchema } from "@/lib/commerce/model";
import {
  guestCart,
  guestLines,
  readBody,
  saveGuestCart,
  syncGuestCart,
} from "@/lib/commerce/server";

function reply(data: object, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  if (!commerceConfig()) return reply({}, 404);
  if (!(await sameOrigin())) return reply({}, 403);
  const body = await readBody(request, 1024);
  let mutation;
  try {
    mutation = cartMutation.safeParse(
      JSON.parse(body?.toString("utf8") ?? ""),
    ).data;
  } catch {
    /* malformed input */
  }
  if (!mutation) return reply({ error: "input" }, 400);
  const account = await getAccount();
  if (
    !(await allowAttempt("cart", account?.id ?? "guest", account ? 160 : 300))
  )
    return reply({ error: "rate" }, 429);
  if (account) {
    const db = await authDatabase();
    if (!db || !(await syncGuestCart(db)))
      return reply({ error: "offline" }, 503);
    const { data } = await db.rpc("commerce_cart", {
      operation: mutation.operation === "merge" ? "read" : mutation.operation,
      payload: "productId" in mutation ? { productId: mutation.productId } : {},
    });
    const cart = cartSchema.safeParse(data).data;
    return cart
      ? reply({ lines: cart.items })
      : reply(
          data && typeof data === "object" ? data : { error: "offline" },
          409,
        );
  }
  let entries = await guestCart();
  if (mutation.operation === "remove")
    entries = entries.filter((entry) => entry.id !== mutation.productId);
  if (
    mutation.operation === "add" &&
    !entries.some((entry) => entry.id === mutation.productId)
  ) {
    if (entries.length >= 12) return reply({ error: "full" }, 409);
    const found = (
      await guestLines([{ id: mutation.productId, seenPrice: 1 }])
    )?.[0];
    const product = productSchema.safeParse(found).data;
    if (!product) return reply({ error: "unavailable" }, 409);
    entries = [...entries, { id: product.id, seenPrice: product.amount }];
  }
  const lines = await guestLines(entries);
  if (!lines) return reply({ error: "offline" }, 503);
  await saveGuestCart(entries);
  return reply({ lines });
}
