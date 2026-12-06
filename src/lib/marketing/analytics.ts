import { z } from "zod";

export const analyticsEvents = [
  "page_view",
  "view_item_list",
  "view_item",
  "view_cart",
  "add_to_cart",
  "remove_from_cart",
  "begin_checkout",
] as const;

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
