import { afterEach, describe, expect, it, vi } from "vitest";
import {
  courseIndexable,
  indexingEnabled,
  meta,
  searchConsoleVerification,
  siteUrl,
  structuredData,
} from "../src/lib/seo";
import {
  analyticsEvent,
  navigationEvent,
} from "../src/lib/marketing/analytics";
import {
  consentMode,
  currentPrivacy,
  privacyHistory,
  privacyVersion,
} from "../src/lib/marketing/privacy";

afterEach(() => vi.unstubAllEnvs());

describe("polityka indeksowania", () => {
  it("blokuje środowiska domyślnie, zachowuje blokady tras i kanoniczny origin", () => {
    vi.stubEnv("SITE_URL", "https://preview.example.test");
    vi.stubEnv("SITE_INDEXABLE", "false");
    expect(indexingEnabled()).toBe(false);
    expect(meta("Kursy", "Programy", "/kursy").robots).toMatchObject({
      index: false,
    });
    expect(siteUrl.href).toBe("https://kursavio.pl/");
    vi.stubEnv("SITE_INDEXABLE", "true");
    expect(
      meta("Kursy", "Programy", "/kursy", { canonical: "/kursy?strona=2" }),
    ).toMatchObject({
      robots: { index: true },
      alternates: { canonical: "/kursy?strona=2" },
    });
    for (const path of [
      "/panel/certyfikaty/123",
      "/administracja",
      "/weryfikacja/123",
      "/kampanie/demo",
      "/zamowienie",
    ]) {
      expect(meta("Strona", "Opis", path).robots).toMatchObject({
        index: false,
      });
    }
  });

  it("uwzględnia publikację i wycofanie kursu bez zmiany jego adresu", () => {
    for (const status of ["draft", "coming_soon", "archived"]) {
      expect(courseIndexable({ slug: "kurs", status })).toBe(false);
    }
    expect(courseIndexable({ slug: "kurs", status: "published" })).toBe(true);
    expect(
      courseIndexable({ slug: "test-sprzedazy-kurs", status: "published" }),
    ).toBe(false);
  });

  it("serializuje dane JSON-LD bez zamykania znacznika skryptu", () => {
    const value = { name: "</script><p>Kurs</p>" };
    expect(structuredData(value)).not.toContain("<");
    expect(JSON.parse(structuredData(value))).toEqual(value);
  });

  it("przyjmuje poprawny identyfikator weryfikacji tylko po włączeniu indeksowania", () => {
    vi.stubEnv("KURSAVIO_GOOGLE_SITE_VERIFICATION", "test-token_12345");
    vi.stubEnv("SITE_INDEXABLE", "false");
    expect(searchConsoleVerification()).toBeUndefined();
    vi.stubEnv("SITE_INDEXABLE", "true");
    expect(searchConsoleVerification()).toBe("test-token_12345");
    vi.stubEnv("KURSAVIO_GOOGLE_SITE_VERIFICATION", "<meta name=secret>");
    expect(searchConsoleVerification()).toBeUndefined();
  });
});

describe("prywatność i minimalizacja", () => {
  it("rozdziela analitykę od reklamy i działa zachowawczo bez aktualnej decyzji", () => {
    const decidedAt = new Date().toISOString();
    const history = privacyHistory(
      JSON.stringify([
        {
          analytics: true,
          advertising: false,
          version: privacyVersion,
          decidedAt,
        },
      ]),
    );
    expect(consentMode(currentPrivacy(history))).toEqual({
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(
      consentMode(currentPrivacy([{ ...history[0], version: "stara" }])),
    ).toEqual({
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(privacyHistory("{")).toEqual([]);
  });

  it("odrzuca prywatne trasy, parametry, kwoty i zdarzenia handlowe zgłoszone przez klienta", () => {
    for (const path of [
      "/panel/certyfikaty/sekret",
      "/logowanie",
      "/kursy?q=adres@example.test",
      "/kursy/abc#token",
      "//example.test",
    ]) {
      expect(
        analyticsEvent.safeParse({ event: "page_view", path }).success,
      ).toBe(false);
    }
    expect(
      analyticsEvent.safeParse({ event: "purchase", path: "/koszyk" }).success,
    ).toBe(false);
    expect(
      analyticsEvent.safeParse({ event: "page_view", path: "/", value: 100 })
        .success,
    ).toBe(false);
    expect(
      analyticsEvent.safeParse({
        event: "view_item",
        path: "/kursy/excel-od-podstaw",
      }).success,
    ).toBe(true);
    expect(navigationEvent("/zamowienie")).toBe("begin_checkout");
  });
});
