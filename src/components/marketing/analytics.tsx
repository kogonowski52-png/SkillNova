"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  navigationEvent,
  publicAnalyticsPath,
  type analyticsEvents,
} from "@/lib/marketing/analytics";

export function recordNavigation(
  event: (typeof analyticsEvents)[number],
  path: string,
) {
  if (!publicAnalyticsPath.safeParse(path).success) return;
  void fetch("/api/analityka", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, path }),
    keepalive: true,
  }).catch(() => {});
}

export function reportCartChange(event: "add_to_cart" | "remove_from_cart") {
  window.dispatchEvent(
    new CustomEvent("kursavio-cart-analytics", { detail: event }),
  );
}

export function AnalyticsNavigation({ enabled }: { enabled: boolean }) {
  const path = usePathname();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled) {
      last.current = null;
      return;
    }
    if (!path || last.current === path) return;
    last.current = path;
    const event = navigationEvent(path);
    recordNavigation("page_view", path);
    if (event !== "page_view") recordNavigation(event, path);
  }, [enabled, path]);
  useEffect(() => {
    if (!enabled) return;
    function handleCart(event: Event) {
      const kind = (event as CustomEvent<unknown>).detail;
      if (kind === "add_to_cart" || kind === "remove_from_cart")
        recordNavigation(kind, path);
    }
    window.addEventListener("kursavio-cart-analytics", handleCart);
    return () =>
      window.removeEventListener("kursavio-cart-analytics", handleCart);
  }, [enabled, path]);
  return null;
}
