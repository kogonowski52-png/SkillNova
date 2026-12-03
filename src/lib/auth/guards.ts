import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { headers, cookies } from "next/headers";
import {
  authCookieOptions,
  authOrigin,
  isLocalAuth,
} from "@/lib/supabase/config";
import { authDatabase } from "@/lib/supabase/server";

const buckets = new Map<string, { count: number; expires: number }>();
const rateSecret = randomBytes(32);
const recoveryName = "kursavio-recovery";
const windowMs = 15 * 60 * 1000;

export async function sameOrigin() {
  const origin = authOrigin();
  return !!origin && (await headers()).get("origin") === origin;
}

export async function allowAttempt(
  scope: string,
  identity: string,
  limit: number,
) {
  const now = Date.now();
  if (buckets.size > 4000) {
    for (const [key, state] of buckets)
      if (state.expires <= now) buckets.delete(key);
    if (buckets.size > 12000) return false;
  }
  const header =
    process.env.KURSAVIO_TRUST_PROXY === "true"
      ? (await headers())
          .get("x-forwarded-for")
          ?.split(",")[0]
          ?.trim()
          .slice(0, 64)
      : null;
  const keys = [
    [`identity:${identity}`, limit],
    [
      header ? `ip:${header}` : "global",
      header ? Math.max(25, limit * 4) : 1500,
    ],
  ] as const;
  const state = keys.map(([key, count]) => {
    const hash = createHmac("sha256", rateSecret)
      .update(`${scope}:${key}`)
      .digest("hex");
    const old = buckets.get(hash);
    return {
      hash,
      count,
      bucket:
        old && old.expires > now ? old : { count: 0, expires: now + windowMs },
    };
  });
  if (state.some(({ count, bucket }) => bucket.count >= count)) return false;
  for (const { hash, bucket } of state)
    buckets.set(hash, { ...bucket, count: bucket.count + 1 });
  return true;
}

function recoverySecret() {
  const secret = process.env.KURSAVIO_AUTH_FLOW_SECRET;
  return secret && Buffer.byteLength(secret) >= 32
    ? secret
    : isLocalAuth()
      ? rateSecret
      : null;
}

type AuthDb = NonNullable<Awaited<ReturnType<typeof authDatabase>>>;

async function sessionIdentity(db: AuthDb) {
  const { data } = await db.auth.getClaims();
  const claims = data?.claims;
  return typeof claims?.sub === "string" &&
    typeof claims.session_id === "string"
    ? `${claims.sub}:${claims.session_id}`
    : null;
}

export async function markRecovery(db: AuthDb) {
  const identity = await sessionIdentity(db);
  const secret = recoverySecret();
  if (!identity || !secret) return false;
  const expires = Math.floor(Date.now() / 1000) + 600;
  const signature = createHmac("sha256", secret)
    .update(`${identity}:${expires}`)
    .digest("hex");
  (await cookies()).set(recoveryName, `${expires}.${signature}`, {
    ...authCookieOptions(),
    maxAge: 600,
  });
  return true;
}

export async function recoveryIsValid(db: AuthDb) {
  const value = (await cookies()).get(recoveryName)?.value ?? "";
  const parts = /^(\d{10})\.([0-9a-f]{64})$/.exec(value);
  const secret = recoverySecret();
  if (!parts || Number(parts[1]) <= Date.now() / 1000 || !secret) return false;
  const identity = await sessionIdentity(db);
  if (!identity) return false;
  const expected = createHmac("sha256", secret)
    .update(`${identity}:${parts[1]}`)
    .digest();
  return timingSafeEqual(expected, Buffer.from(parts[2], "hex"));
}

export async function clearRecovery() {
  (await cookies()).delete(recoveryName);
}
