import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { z } from "zod";
import { getAccount } from "@/lib/auth/session";
import { authDatabase, publicDatabase } from "@/lib/supabase/server";
import { authCookieOptions } from "@/lib/supabase/config";
import { commerceConfig } from "./config";
import {
  cartSchema,
  checkoutAttempt,
  linesSchema,
  orderDetailSchema,
  orderPageSchema,
  productSchema,
  storedCart,
  uuid,
  type GuestCart,
} from "./model";

const cookie = "kursavio-test-cart";
export const commerceMetadata = { robots: { index: false, follow: false } };

export const guestCart = cache(async () => {
  try {
    const value = (await cookies()).get(cookie)?.value;
    return value && value.length < 3800
      ? (storedCart.safeParse(JSON.parse(value)).data ?? [])
      : [];
  } catch {
    return [];
  }
});
export async function saveGuestCart(entries: GuestCart) {
  const store = await cookies();
  if (entries.length)
    store.set(cookie, JSON.stringify(entries), {
      ...authCookieOptions(),
      maxAge: 60 * 60 * 24 * 30,
    });
  else store.delete(cookie);
}

export async function syncGuestCart(
  db: NonNullable<Awaited<ReturnType<typeof authDatabase>>>,
) {
  if (!commerceConfig()) return false;
  const entries = await guestCart();
  if (!entries.length) return true;
  const { data } = await db.rpc("commerce_cart", {
    operation: "merge",
    payload: { entries },
  });
  if (!cartSchema.safeParse(data).success) return false;
  await saveGuestCart([]);
  return true;
}

export const quoteCart = cache(async () => {
  if (!commerceConfig()) return null;
  const db = await authDatabase();
  const result = await db?.rpc("commerce_cart", { operation: "read" });
  return cartSchema.safeParse(result?.data).data ?? null;
});

export async function guestLines(entries: GuestCart) {
  const result = await publicDatabase()?.rpc("commerce_catalog", { entries });
  return linesSchema.safeParse(result?.data).data ?? null;
}

export const siteCart = cache(async () => {
  if (!commerceConfig()) return null;
  const [account, entries] = await Promise.all([getAccount(), guestCart()]);
  if (account) {
    const cart = await quoteCart();
    return cart && { lines: cart.items, merge: entries.length > 0 };
  }
  const lines = await guestLines(entries);
  return lines && { lines, merge: false };
});

export const sellableProduct = cache(async (slug: string) => {
  if (!commerceConfig()) return null;
  const account = await getAccount();
  const db = account ? await authDatabase() : publicDatabase();
  const result = await db?.rpc("commerce_catalog", { course_slug: slug });
  return productSchema.safeParse(result?.data).data ?? null;
});

async function customerData<T extends z.ZodType>(
  schema: T,
  section: string,
  target?: string,
  page_no?: number,
): Promise<z.output<T> | null> {
  if (!commerceConfig() || (target && !uuid.safeParse(target).success))
    return null;
  const db = await authDatabase();
  const result = await db?.rpc("commerce_customer", {
    section,
    target,
    page_no,
  });
  return schema.safeParse(result?.data).data ?? null;
}
export const customerOrder = cache((id: string) =>
  customerData(orderDetailSchema, "order", id),
);
export const customerOrders = cache((page: number) =>
  customerData(orderPageSchema, "orders", undefined, page),
);
export const customerAttempt = cache((id: string) =>
  customerData(checkoutAttempt, "attempt", id),
);

export async function readBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) return Buffer.concat(chunks, length);
      length += part.value.byteLength;
      if (length > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(part.value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
