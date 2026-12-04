import "server-only";
import { commerceConfig } from "./config";
import { need, num, obj, param, type Query } from "@/lib/admin/data";

export function salesFilters(query: Query) {
  const date = (field: string) => {
    const value = param(query, field);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
      ? ""
      : value;
  };
  return {
    q: param(query, "q").slice(0, 70),
    status: param(query, "status").slice(0, 32),
    from: date("from"),
    to: date("to"),
    product: param(query, "product").slice(0, 80),
    page: Math.min(
      10000,
      Math.max(1, Math.trunc(Number(param(query, "page")) || 1)),
    ),
  };
}

export async function salesData(
  section: "readiness" | "report" | "detail" | "orders" | "payments",
  query: Query = {},
  target?: string,
) {
  const { db, mfa, account } = await need(
    section === "detail" || section === "orders"
      ? "sales_support"
      : "sales_ops",
  );
  const filters = salesFilters(query);
  const result =
    section === "readiness" || commerceConfig()
      ? await db.rpc("commerce_admin", { section, filters, target })
      : null;
  return {
    data: result?.data ?? null,
    mfa,
    role: account.role,
    filters,
    failed: !!result?.error,
  };
}

export function currentPage(value: unknown) {
  return Math.max(0, num(obj(value).total));
}
