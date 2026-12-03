import { brand } from "@/data/brand";

export function trustedOrigin(input: string) {
  try {
    const url = new URL(input);
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return null;
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol === "https:" || (url.protocol === "http:" && loopback))
      return url.origin;
  } catch {
    return null;
  }
  return null;
}

function isPublishable(key: string) {
  if (key.startsWith("sb_publishable_")) return true;
  try {
    const [, payload] = key.split(".");
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    return claims.role === "anon";
  } catch {
    return false;
  }
}

export function supabaseConfig() {
  const url = trustedOrigin(process.env.KURSAVIO_SUPABASE_URL ?? "");
  const key = process.env.KURSAVIO_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !isPublishable(key)) return null;
  return { url, key };
}

export function demoCatalogEnabled() {
  const {
    KURSAVIO_CATALOG_MODE,
    KURSAVIO_SUPABASE_URL,
    KURSAVIO_SUPABASE_PUBLISHABLE_KEY,
  } = process.env;
  return (
    !KURSAVIO_SUPABASE_URL &&
    !KURSAVIO_SUPABASE_PUBLISHABLE_KEY &&
    (KURSAVIO_CATALOG_MODE === "demo" ||
      (!KURSAVIO_CATALOG_MODE && process.env.NODE_ENV === "development"))
  );
}

export function authOrigin() {
  return trustedOrigin(process.env.KURSAVIO_AUTH_ORIGIN ?? brand.origin);
}

export function isLocalAuth() {
  const origin = authOrigin();
  return (
    !!origin &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)
  );
}

export function captchaSiteKey() {
  return process.env.KURSAVIO_TURNSTILE_SITE_KEY?.trim() || null;
}

export function authCanRun() {
  return (
    !!supabaseConfig() &&
    !!authOrigin() &&
    (isLocalAuth() ||
      (!!captchaSiteKey() &&
        Buffer.byteLength(process.env.KURSAVIO_AUTH_FLOW_SECRET ?? "") >= 32))
  );
}

export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: authOrigin()?.startsWith("https:") ?? true,
    sameSite: "lax" as const,
    path: "/",
  };
}
