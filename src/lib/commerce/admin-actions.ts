"use server";

import { revalidatePath } from "next/cache";
import { need } from "@/lib/admin/data";
import { sameOrigin } from "@/lib/auth/guards";
import { commerceConfig } from "./config";
import { uuid } from "./model";

export async function retryFulfillment(form: FormData) {
  if (!commerceConfig() || !(await sameOrigin())) return;
  const target = uuid.safeParse(form.get("id")).data;
  if (!target) return;
  const { db, mfa } = await need("sales_ops");
  if (!mfa) return;
  await db.rpc("commerce_admin", { section: "retry", target });
  revalidatePath(`/administracja/zamowienia/${target}`);
}
