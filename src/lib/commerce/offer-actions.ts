"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { need } from "@/lib/admin/data";
import { sameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/supabase/server";
import { commerceConfig } from "./config";
import { uuid } from "./model";

const text = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();
const targetSchema = z.string().regex(/^[a-z0-9:-]{3,110}$/);

export async function finishPath(id: string, form: FormData) {
  const valid = uuid.safeParse(id);
  if (!valid.success || !commerceConfig() || !(await sameOrigin())) return;
  const href = `/panel/sciezki/${id}`;
  const db = await authDatabase();
  const result = await db?.rpc("path_finish", {
    target: id,
    given: text(form, "given").slice(0, 81),
    family: text(form, "family").slice(0, 101),
    confirmed: form.get("confirmed") === "yes",
  });
  const reply = z
    .object({ error: z.string().optional(), certificate: uuid.optional() })
    .safeParse(result?.data).data;
  if (reply?.certificate) redirect(`/panel/certyfikaty/${reply.certificate}`);
  redirect(
    `${href}?wynik=${encodeURIComponent(reply?.error ?? (reply ? "ok" : "unavailable"))}`,
  );
}

export async function writeOffer(
  section: string,
  target: string,
  form: FormData,
) {
  if (
    !["pakiety", "sciezki", "premium"].includes(section) ||
    !targetSchema.safeParse(target).success ||
    !(await sameOrigin())
  )
    return;
  const op = text(form, "operation");
  if (!["draft", "approve", "archive"].includes(op)) return;
  if (op === "approve" && !commerceConfig()) return;
  const { db, mfa } = await need(op === "draft" ? "pricing" : "publish");
  const url =
    section === "premium"
      ? `/administracja/premium/biblioteka/${encodeURIComponent(target)}`
      : `/administracja/${section}/${encodeURIComponent(target)}`;
  if (!mfa) redirect(`${url}?wynik=mfa`);
  let payload: object;
  if (op === "draft") {
    const memberInput = text(form, "members");
    const amount = text(form, "amount");
    if (memberInput.length > 16000 || (amount && !/^\d{1,8}$/.test(amount)))
      redirect(`${url}?wynik=input`);
    const members = z
      .array(
        z.object({
          id: z.string().regex(/^SN-\d{3,5}$/),
          assessment: uuid.nullable(),
        }),
      )
      .min(1)
      .max(250)
      .safeParse(
        memberInput
          .split(/[\r\n]+/)
          .filter(Boolean)
          .map((line) => {
            const [id, assessment] = line.trim().split(/\s+/);
            return { id, assessment: assessment || null };
          }),
      );
    if (
      !members.success ||
      new Set(members.data.map(({ id }) => id)).size !== members.data.length
    )
      redirect(`${url}?wynik=input`);
    payload = {
      title: text(form, "title"),
      description: text(form, "description"),
      audience: text(form, "audience"),
      goals: text(form, "goals").split(/[\r\n]+/),
      requirements: text(form, "requirements"),
      access: text(form, "access"),
      completion: text(form, "completion"),
      members: members.data,
      amount: amount ? Number(amount) : null,
      note: text(form, "note"),
      certificate: form.get("certificate") === "yes",
      project: form.get("project") === "yes",
    };
  } else {
    payload = { edition: text(form, "edition"), note: text(form, "note") };
  }
  const { error } = await db.rpc("offer_admin_write", {
    operation: op,
    target,
    payload,
  });
  redirect(
    `${url}?wynik=${error ? (error.message === "offer_gate" ? "gate" : "input") : "ok"}`,
  );
}

export async function approveProject(form: FormData) {
  if (!commerceConfig() || !(await sameOrigin())) return;
  const id = uuid.safeParse(form.get("item"));
  if (!id.success) redirect("/administracja/sciezki?wynik=input");
  const { db, mfa } = await need("certificates");
  if (!mfa) redirect("/administracja/sciezki?wynik=mfa");
  const { error } = await db.rpc("path_project_approve", {
    target: id.data,
    reason: text(form, "note"),
  });
  redirect(`/administracja/sciezki?wynik=${error ? "input" : "ok"}`);
}

export async function searchOfferCourses(search: string, page: number) {
  const { db } = await need("pricing");
  const { data } = await db.rpc("offer_admin_list", {
    section: "courses",
    search: search.slice(0, 120),
    page_no: Math.max(1, Math.min(10000, Math.trunc(page) || 1)),
  });
  return (
    z
      .object({
        total: z.int(),
        rows: z.array(
          z.object({
            id: z.string(),
            title: z.string(),
            ready: z.boolean(),
            exam: uuid.nullable(),
          }),
        ),
      })
      .safeParse(data).data ?? null
  );
}
