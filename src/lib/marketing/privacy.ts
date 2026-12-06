import { z } from "zod";

export const privacyVersion = "11-draft-1";
export const privacyCookie = "kursavio-privacy";
export const privacyMaxAge = 180 * 24 * 60 * 60;
export const privacyChoice = z.strictObject({
  analytics: z.boolean(),
  advertising: z.boolean(),
});
export type PrivacyChoice = z.infer<typeof privacyChoice>;

const decisionSchema = privacyChoice.extend({
  version: z.string().max(30),
  decidedAt: z.iso.datetime(),
});
export type PrivacyDecision = z.infer<typeof decisionSchema>;

export function privacyHistory(raw?: string): PrivacyDecision[] {
  if (!raw || raw.length > 2000) return [];
  try {
    return z.array(decisionSchema).max(8).parse(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function currentPrivacy(history: PrivacyDecision[]) {
  const entry = history.at(-1);
  return entry?.version === privacyVersion &&
    Date.now() - Date.parse(entry.decidedAt) < privacyMaxAge * 1000
    ? entry
    : null;
}

export function consentMode(choice?: PrivacyChoice | null) {
  return {
    analytics_storage: choice?.analytics ? "granted" : "denied",
    ad_storage: choice?.advertising ? "granted" : "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  } as const;
}
