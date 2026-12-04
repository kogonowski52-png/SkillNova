import "server-only";
import { authDatabase } from "@/lib/supabase/server";
import { commerceConfig } from "./config";

export async function financeRead(
  operation: string,
  filters: Record<string, unknown> = {},
) {
  if (!commerceConfig()) return null;
  const db = await authDatabase();
  const response = await db?.rpc("commerce_finance_read", {
    operation,
    filters,
  });
  return response?.data ?? null;
}
