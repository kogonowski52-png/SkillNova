import { describe, expect, it } from "vitest";
import {
  marketingBlocks,
  syntheticAddress,
  trackingValue,
} from "../src/lib/marketing/model";
import { renderMarketingEmail } from "../src/lib/marketing/email";
import { marketingTemplates } from "../src/data/marketing-templates";

describe("Treść i zabezpieczenia marketingu", () => {
  it("wszystkie szablony zawierają bezpieczne bloki i wersję tekstową", () => {
    expect(marketingTemplates.length).toBeGreaterThanOrEqual(12);
    for (const template of marketingTemplates) {
      const validated = marketingBlocks.parse(template.blocks);
      const output = renderMarketingEmail({
        origin: "https://kursavio.pl",
        preheader: template.preheader,
        blocks: validated,
        unsubscribe: "https://kursavio.pl/newsletter/wypisz",
      });
      expect(output.text).toContain(template.preheader);
      expect(output.html).toContain("Preferencje i wypisanie");
      expect(output.html).not.toContain("<script");
    }
  });
  it("odrzuca JavaScript, zewnętrzne adresy i podszywanie się pod ścieżkę", () => {
    for (const href of [
      "javascript:alert(1)",
      "//inna-domena.test/",
      "/kursy/../panel",
      "/kursy/kurs?secret=x",
    ])
      expect(
        marketingBlocks.safeParse([{ type: "button", text: "Otwórz", href }])
          .success,
      ).toBe(false);
    expect(
      marketingBlocks.safeParse([
        { type: "image", src: "https://inna-domena.test/x.webp" },
      ]).success,
    ).toBe(false);
  });
  it("renderer ucieka treść w HTML", () => {
    const email = renderMarketingEmail({
      origin: "https://kursavio.pl",
      preheader: "<>",
      blocks: [{ type: "text", text: '<img src=x onerror="x">' }],
    });
    expect(email.html).toContain("&lt;img src=x onerror=&quot;x&quot;&gt;");
    expect(email.html).not.toContain("<img src=x");
  });
  it("odrzuca prawdziwe adresy pocztowe i dane prywatne w źródłach", () => {
    expect(syntheticAddress.safeParse("osoba@kursavio.pl").success).toBe(false);
    expect(syntheticAddress.safeParse("osoba+test@example.test").success).toBe(
      true,
    );
    for (const value of [
      "https://kursavio.pl",
      "osoba@example.test",
      "google?key=secret",
    ])
      expect(trackingValue.safeParse(value).success).toBe(false);
  });
});
