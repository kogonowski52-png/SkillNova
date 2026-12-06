import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions, supabaseConfig } from "@/lib/supabase/config";

import { indexingEnabled, pathRequiresNoIndex } from "@/lib/seo";

export async function proxy(request: NextRequest) {
  const config = supabaseConfig();
  function next() {
    const response = NextResponse.next({ request });
    if (!indexingEnabled() || pathRequiresNoIndex(request.nextUrl.pathname)) {
      response.headers.set("X-Robots-Tag", "noindex");
    }
    return response;
  }
  let response = next();
  if (
    !config ||
    !request.cookies
      .getAll()
      .some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name))
  )
    return response;
  const supabase = createServerClient(config.url, config.key, {
    cookieOptions: authCookieOptions(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (entries) => {
        for (const { name, value } of entries) request.cookies.set(name, value);
        response = next();
        for (const { name, value, options } of entries)
          response.cookies.set(name, value, options);
      },
    },
  });
  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|images/|fonts/|brand/).*)",
  ],
};
