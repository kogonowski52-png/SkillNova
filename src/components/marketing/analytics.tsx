"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  navigationEvent,
  publicAnalyticsPath,
  type analyticsEvents,
} from "@/lib/marketing/analytics";

let pending = Promise.resolve();

export function recordNavigation(
  event: (typeof analyticsEvents)[number],
  path: string,
) {
  if (!publicAnalyticsPath.safeParse(path).success) return;
  pending = pending
    .then(() =>
      fetch("/api/analityka", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, path }),
        keepalive: true,
        signal: AbortSignal.timeout(6000),
      }),
    )
    .then(
      () => {},
      () => {},
    );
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
  useEffect(() => {
    if (!enabled) return;
    function handleClick(event: MouseEvent) {
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-analytics-selection]")
          : null;
      const selection = link?.dataset.analyticsSelection;
      if (selection === "item" || selection === "promotion")
        recordNavigation(
          selection === "item" ? "select_item" : "select_promotion",
          path,
        );
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio < 0.5) continue;
          recordNavigation("view_promotion", path);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.5 },
    );
    const observePromotions = () => {
      document
        .querySelectorAll("[data-analytics-promotion]")
        .forEach((banner) => {
          if (banner.hasAttribute("data-analytics-observed")) return;
          banner.setAttribute("data-analytics-observed", "");
          observer.observe(banner);
        });
    };
    observePromotions();
    const changes = new MutationObserver(observePromotions);
    changes.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("click", handleClick, { capture: true });
    return () => {
      observer.disconnect();
      changes.disconnect();
      document
        .querySelectorAll("[data-analytics-observed]")
        .forEach((item) => item.removeAttribute("data-analytics-observed"));
      document.removeEventListener("click", handleClick, { capture: true });
    };
  }, [enabled, path]);
  return null;
}
