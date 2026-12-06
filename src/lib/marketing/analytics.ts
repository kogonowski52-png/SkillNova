import { z } from "zod";

export const analyticsEvents = [
  "page_view",
  "view_item_list",
  "view_item",
  "view_cart",
  "add_to_cart",
  "remove_from_cart",
  "begin_checkout",
  "select_item",
  "view_promotion",
  "select_promotion",
] as const;

export const analyticsVisitCookie = "kursavio-analytics-visit";
export const analyticsVisitMaxAge = 30 * 60;

export type LocalAnalyticsEvent =
  | { event: (typeof analyticsEvents)[number]; path: string }
  | { event: "add_payment_info"; path: "/zamowienie" }
  | { event: "sign_up"; path: "/rejestracja" }
  | { event: "generate_lead"; path: "/newsletter" };

export const publicAnalyticsPath = z
  .string()
  .max(120)
  .regex(
    /^\/(?:kursy(?:\/[a-z0-9-]+)?|kategorie\/[a-z0-9-]+|blog(?:\/[a-z0-9-]+|\/kategorie\/[a-z0-9-]+)?|pakiety(?:\/[a-z0-9-]+)?|sciezki(?:\/[a-z0-9-]+)?|kampanie\/[a-z0-9-]+|premium|akademia|koszyk|zamowienie)?$/,
  );

export const analyticsEvent = z.strictObject({
  event: z.enum(analyticsEvents),
  path: publicAnalyticsPath,
});

export function navigationEvent(path: string) {
  if (path === "/kursy") return "view_item_list";
  if (path.startsWith("/kursy/")) return "view_item";
  if (path === "/koszyk") return "view_cart";
  if (path === "/zamowienie") return "begin_checkout";
  return "page_view";
}
