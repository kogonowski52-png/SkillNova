import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { allowAttempt } from "@/lib/auth/guards";
import { getCatalog } from "@/lib/catalog";
import { marketingLandings } from "@/data/marketing-landings";
import { articleTopic } from "@/data/blog-topics";
import { getArticles } from "@/lib/website";
import {
  analyticsEvent,
  analyticsVisitCookie,
  analyticsVisitMaxAge,
} from "@/lib/marketing/analytics";
import {
  analyticsConfig,
  collectAnalytics,
  visitId,
} from "@/lib/marketing/analytics-server";
import {
  currentPrivacy,
  privacyCookie,
  privacyHistory,
} from "@/lib/marketing/privacy";

async function knownPage(path: string) {
  const [, area, slug, topic] = path.split("/");
  if (!slug) return true;
  if (area === "kampanie")
    return marketingLandings.some((page) => page.slug === slug);
  if (area === "blog") {
    const articles = await getArticles();
    return slug === "kategorie"
      ? articles.some(
          (article) => articleTopic(article.category)?.slug === topic,
        )
      : articles.some((article) => article.slug === slug);
  }
  const catalog = await getCatalog();
  if (area === "kategorie") return Object.hasOwn(catalog.categoryById, slug);
  const items =
    area === "kursy"
      ? catalog.courses
      : area === "pakiety"
        ? catalog.bundles
        : catalog.paths;
  return items.some((item) => item.slug === slug);
}

export async function POST(request: Request) {
  const deny = () => new Response(null, { status: 204 });
  if (
    !analyticsConfig() ||
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("content-type") !== "application/json"
  )
    return deny();
  const store = await cookies();
  if (
    !currentPrivacy(privacyHistory(store.get(privacyCookie)?.value))
      ?.analytics ||
    !(await allowAttempt("analytics-local", "browser", 300))
  )
    return deny();

  // Enforce the byte ceiling for both fixed-length and chunked requests.
  const reader = request.body?.getReader();
  if (!reader) return deny();
  const body = new Uint8Array(256);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > body.length) {
        await reader.cancel();
        return deny();
      }
      body.set(value, length);
      length += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  const result = analyticsEvent.safeParse(
    await new Response(body.subarray(0, length)).json().catch(() => null),
  );
  if (!result.success || !(await knownPage(result.data.path))) return deny();
  const previous = visitId.safeParse(
    store.get(analyticsVisitCookie)?.value,
  ).data;
  const session = previous ?? randomUUID();
  try {
    if (!(await collectAnalytics(result.data, session)))
      return new Response(null, { status: 503 });
    if (!previous)
      store.set(analyticsVisitCookie, session, {
        path: "/",
        sameSite: "strict",
        httpOnly: true,
        maxAge: analyticsVisitMaxAge,
        secure: request.headers.get("origin")?.startsWith("https://") ?? false,
      });
    return deny();
  } catch {
    return new Response(null, { status: 503 });
  }
}
