import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { analyticsVisitCookie } from "@/lib/marketing/analytics";
import {
  privacyChoice,
  privacyCookie,
  privacyHistory,
  privacyMaxAge,
  privacyVersion,
} from "@/lib/marketing/privacy";

export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("content-type") !== "application/json"
  ) {
    return new Response(null, { status: 403 });
  }
  const buffer = new Uint8Array(100);
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > buffer.length) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      buffer.set(value, size);
      size += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  const choice = privacyChoice.safeParse(
    await new Response(buffer.subarray(0, size)).json().catch(() => null),
  );
  if (!choice.success) return new Response(null, { status: 400 });
  const jar = await cookies();
  const decision = {
    ...choice.data,
    version: privacyVersion,
    decidedAt: new Date().toISOString(),
  };
  const history = [
    ...privacyHistory(jar.get(privacyCookie)?.value).slice(-7),
    decision,
  ];
  const response = NextResponse.json(decision, {
    headers: { "Cache-Control": "private, no-store" },
  });
  response.cookies.set(privacyCookie, JSON.stringify(history), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: privacyMaxAge,
    secure: request.headers.get("origin")?.startsWith("https://") ?? false,
  });
  response.cookies.delete(analyticsVisitCookie);
  return response;
}
