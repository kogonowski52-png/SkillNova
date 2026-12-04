import { z } from "zod";

export const emailSchema = z
  .email("Wpisz poprawny adres e-mail.")
  .max(254)
  .trim()
  .toLowerCase();
export const nameSchema = z
  .string()
  .trim()
  .min(1, "Wpisz imię.")
  .max(80, "Imię może mieć do 80 znaków.");
export const passwordSchema = z
  .string()
  .min(12, "Hasło musi mieć co najmniej 12 znaków.")
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    "Wybierz krótsze hasło (do 72 bajtów).",
  );
export const passwordFields = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    message: "Hasła muszą być takie same.",
    path: ["confirmPassword"],
  });

export const registerFields = passwordFields.safeExtend({
  firstName: nameSchema,
  email: emailSchema,
  terms: z.literal("on", { error: "Zaakceptuj regulamin." }),
  termsVersion: z.string().min(1).max(60),
  privacyVersion: z.string().min(1).max(60),
});
export const loginFields = z.object({
  email: emailSchema,
  password: z.string().min(1, "Wpisz hasło.").max(256),
});

const privatePaths = new Set([
  "/panel",
  "/zamowienie",
  "/koszyk",
  "/panel/zamowienia",
  "/panel/kursy",
  "/panel/egzaminy",
  "/panel/zgloszenia",
  "/panel/certyfikaty",
  "/administracja/certyfikaty",
  "/panel/notatki",
  "/panel/zakladki",
  "/panel/ustawienia",
  "/ulubione",
  "/administracja",
]);
export function safeReturnPath(value: unknown) {
  return typeof value === "string" &&
    (privatePaths.has(value) ||
      (value.length <= 210 &&
        /^\/administracja(?:\/[a-z0-9-]+){1,2}$/.test(value)) ||
      (/^\/(?:nauka|egzaminy)\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(
        value,
      ) &&
        value.length <= 208) ||
      /^\/(?:podejscia|panel\/(?:certyfikaty|zamowienia))\/[a-f0-9-]{36}$/i.test(
        value,
      ))
    ? value
    : "/panel";
}

export function passwordStrength(value: string) {
  if (!value) return 0;
  if (!passwordSchema.safeParse(value).success) return 1;
  const groups = [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\p{N}\s]/u].filter(
    (pattern) => pattern.test(value),
  ).length;
  return value.length >= 18 || groups >= 3 ? 3 : 2;
}

export type ActionState = {
  error?: string;
  message?: string;
  fields?: Record<string, string[] | undefined>;
  resend?: boolean;
};
