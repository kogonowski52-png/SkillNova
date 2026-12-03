import { cache } from "react";
import { redirect } from "next/navigation";
import {
  authDatabase,
  hasSessionCookie,
  publicDatabase,
} from "@/lib/supabase/server";
import type { Role } from "@/lib/supabase/database";

export const getAccount = cache(async () => {
  if (!(await hasSessionCookie())) return null;
  const db = await authDatabase();
  if (!db) return null;
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user?.email_confirmed_at) return null;
  const [profile, membership, capability] = await Promise.all([
    db.from("profiles").select("*").eq("user_id", user.id).single(),
    db.from("user_roles").select("role").eq("user_id", user.id).single(),
    db.rpc("admin_capabilities"),
  ]);
  if (!profile.data || !membership.data || !capability.data) return null;
  return {
    id: user.id,
    email: user.email ?? "",
    profile: profile.data,
    role: membership.data.role,
  };
});

export async function requireAccount(path = "/panel") {
  const account = await getAccount();
  if (!account) redirect(`/logowanie?dalej=${encodeURIComponent(path)}`);
  return account;
}

export function mayAdminister(role: Role) {
  return role === "admin" || role === "superadmin";
}

export const legalDocuments = cache(async () => {
  const database = publicDatabase();
  if (!database) return [];
  const { data } = await database.rpc("get_legal_documents");
  return data ?? [];
});

export const accountFavorites = cache(async () => {
  if (!(await getAccount())) return [];
  const database = await authDatabase();
  const response = await database?.rpc("get_favorite_slugs");
  return response?.data ?? [];
});
