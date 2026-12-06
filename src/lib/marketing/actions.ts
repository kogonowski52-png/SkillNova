"use server";

import { collectCompletedAction } from "@/lib/marketing/analytics-server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { need } from "@/lib/admin/data";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/supabase/server";
import {
  consentVersion,
  marketingBlocks,
  purposeSchema,
  syntheticAddress,
  tokenSchema,
  trackingKeys,
  trackingValue,
} from "./model";
import { marketingConfig, marketingMachine } from "./transport";

const field = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();
const maybe = (form: FormData, key: string) => field(form, key) || null;
const number = (form: FormData, key: string) =>
  field(form, key) ? Number(field(form, key)) : null;
const split = (form: FormData, key: string) =>
  field(form, key)
    .split(/[\s,]+/)
    .filter(Boolean);
const date = (form: FormData, key: string) => {
  const raw = field(form, key);
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) ? raw + ":00Z" : null;
};

export async function subscribeMarketing(form: FormData) {
  const purpose = purposeSchema.safeParse(form.get("purpose")).data;
  const scope = field(form, "scope");
  const email = syntheticAddress.safeParse(
    field(form, "email").toLowerCase(),
  ).data;
  const accepted = form.get("accept") === "yes";
  if (
    marketingConfig() &&
    purpose &&
    email &&
    accepted &&
    !field(form, "company") &&
    (await sameOrigin()) &&
    (await allowAttempt("marketing-subscribe", email, 4))
  ) {
    try {
      await marketingMachine("subscribe", {
        email,
        purpose,
        scope,
        accepted,
        version: consentVersion,
        source: purpose === "interest" ? "course" : "newsletter",
      });
    } catch {
      /* Response remains neutral and contains no address. */
    }
  }
  redirect("/newsletter?stan=zapis");
}
export async function confirmMarketing(form: FormData) {
  const token = tokenSchema.safeParse(form.get("token")).data;
  let ok = false;
  if (
    token &&
    marketingConfig() &&
    (await sameOrigin()) &&
    (await allowAttempt("marketing-confirm", token, 6))
  ) {
    try {
      ok =
        (
          (await marketingMachine("confirm", { token })) as {
            ok?: boolean;
          } | null
        )?.ok === true;
    } catch {
      /* Expired and unavailable use the same outcome. */
    }
  }
  if (ok)
    await collectCompletedAction({
      event: "generate_lead",
      path: "/newsletter",
    });
  redirect("/newsletter?stan=" + (ok ? "potwierdzono" : "link"));
}

export async function withdrawMarketing(form: FormData) {
  const token = tokenSchema.safeParse(form.get("token")).data;
  const id = z.uuid().safeParse(form.get("id")).data;
  if (token && marketingConfig() && (await sameOrigin())) {
    await marketingMachine("withdraw", { token, id });
  }
  redirect("/newsletter?stan=wypis");
}

export async function addPreference(form: FormData) {
  const token = tokenSchema.safeParse(form.get("token")).data;
  const purpose = purposeSchema.safeParse(form.get("purpose")).data;
  if (
    !token ||
    !purpose ||
    purpose === "interest" ||
    !marketingConfig() ||
    !(await sameOrigin())
  )
    return;
  await marketingMachine("preference_add", {
    token,
    purpose,
    accepted: form.get("accept") === "yes",
    version: consentVersion,
  });
  redirect("/newsletter?stan=zapis");
}

export async function accountMarketing(form: FormData) {
  if (!marketingConfig() || !(await sameOrigin())) return;
  const db = await authDatabase();
  if (!db) return;
  const action = field(form, "operation");
  if (action === "join" || action === "link") {
    const { data } = await db.rpc("marketing_customer", {
      operation: action,
      payload: { code: field(form, "code").slice(0, 40) },
    });
    const result = data as { ok?: boolean } | null;
    redirect(
      "/panel/polecenia" +
        (action === "join" ? "?stan=" + (result?.ok ? "ok" : "blad") : ""),
    );
  }
  if (action === "withdraw") {
    const id = z.uuid().safeParse(form.get("id")).data;
    if (id)
      await db.rpc("marketing_customer", {
        operation: action,
        payload: { id },
      });
  } else if (action === "subscribe") {
    const purpose = purposeSchema.safeParse(form.get("purpose")).data;
    if (purpose && purpose !== "interest")
      await db.rpc("marketing_customer", {
        operation: action,
        payload: {
          purpose,
          accepted: form.get("accept") === "yes",
          version: consentVersion,
        },
      });
  }
  redirect(
    "/panel/ustawienia/komunikacja?stan=" +
      (action === "withdraw" ? "wypis" : "zapis"),
  );
}

export async function updateMarketingCart(form: FormData) {
  if (!marketingConfig() || !(await sameOrigin())) return;
  const db = await authDatabase();
  if (!db) redirect("/logowanie?dalej=%2Fkoszyk");
  const operation = field(form, "operation");
  if (operation === "discount") {
    await db.rpc("commerce_cart", {
      operation,
      payload: { code: field(form, "code").slice(0, 44) },
    });
  } else if (operation === "attribution") {
    const sources = Object.fromEntries(
      trackingKeys.flatMap((key) => {
        const value = trackingValue.safeParse(form.get(key)).data;
        return value ? [[key, value]] : [];
      }),
    );
    if (form.get("accept") === "yes")
      await db.rpc("commerce_cart", { operation, payload: { sources } });
  }
  revalidatePath("/koszyk");
  redirect("/koszyk");
}

const adminSections = [
  "panel",
  "newsletter",
  "odbiorcy",
  "kampanie",
  "automatyzacje",
  "szablony",
  "kody",
  "promocje",
  "historia-cen",
  "polecenia",
  "koszyki",
  "strony",
  "banery",
  "raporty",
  "budzet",
  "ustawienia",
];
export async function writeMarketing(section: string, form: FormData) {
  if (
    !adminSections.includes(section) ||
    !marketingConfig() ||
    !(await sameOrigin())
  )
    return;
  const op = field(form, "operation");
  const admin = await need(
    op === "settings" || op === "block" || op === "cost"
      ? "owner"
      : ["draft", "creative", "preview"].includes(op)
        ? "website"
        : [
              "approve",
              "schedule",
              "pause",
              "cancel",
              "publish_creative",
            ].includes(op)
          ? "publish"
          : "pricing",
  );
  const target = z.uuid().safeParse(form.get("id")).data;
  const path =
    section === "panel"
      ? "/administracja/marketing"
      : "/administracja/marketing/" + section;
  if (!["draft", "creative"].includes(op) && !admin.mfa)
    redirect(path + "?wynik=mfa");
  let content = {};
  if (op === "draft" || op === "creative") {
    let blocks;
    try {
      blocks = marketingBlocks.parse(JSON.parse(field(form, "blocks")));
    } catch {
      redirect(path + "?wynik=bloki");
    }
    content =
      op === "draft"
        ? {
            label: field(form, "label"),
            subject: field(form, "subject"),
            preheader: field(form, "preheader"),
            purpose: field(form, "purpose"),
            segment: field(form, "segment"),
            scope: field(form, "scope"),
            limit: number(form, "limit"),
            blocks,
          }
        : {
            kind: section === "strony" ? "landing" : "banner",
            slug: field(form, "slug"),
            scope: field(form, "scope"),
            title: field(form, "title"),
            start: date(form, "start"),
            end: date(form, "end"),
            priority: number(form, "priority"),
            blocks,
          };
  } else if (op === "discount_draft") {
    content = {
      code: field(form, "code"),
      mode: field(form, "mode"),
      value: number(form, "value"),
      minimum: number(form, "minimum"),
      maximum: number(form, "maximum"),
      start: date(form, "start"),
      end: date(form, "end"),
      capacity: number(form, "capacity"),
      customerLimit: number(form, "customerLimit"),
      firstOrder: form.get("firstOrder") === "yes",
      buyer: maybe(form, "buyer"),
      products: split(form, "products"),
      excluded: split(form, "excluded"),
      kinds: split(form, "kinds"),
      category: maybe(form, "category"),
      campaign: maybe(form, "campaign"),
      visibility: field(form, "visibility"),
    };
  } else if (op === "settings") {
    content = {
      paused: form.get("paused") === "yes",
      limit: number(form, "limit"),
      google: number(form, "google"),
      meta: number(form, "meta"),
    };
  } else if (op === "automation")
    content = {
      kind: field(form, "kind"),
      enabled: form.get("enabled") === "yes",
    };
  else if (op === "schedule") content = { at: date(form, "at") };
  else if (op === "price_evidence")
    content = {
      product: field(form, "product"),
      amount: number(form, "amount"),
      at: date(form, "at"),
      until: date(form, "until"),
    };
  else if (op === "cost")
    content = {
      campaign: maybe(form, "campaign"),
      channel: field(form, "channel"),
    };
  else if (op === "block") content = { status: field(form, "status") };
  const { data, error } = await admin.db.rpc("marketing_admin_write", {
    operation: op,
    data: { ...content, id: target, reason: field(form, "reason") },
  });
  const result = data as { id?: string } | null;
  const detail = section === "kampanie" && result?.id ? "/" + result.id : "";
  redirect(
    path +
      detail +
      "?wynik=" +
      (error?.message === "marketing_price_history"
        ? "historia"
        : error
          ? "blad"
          : "ok"),
  );
}
