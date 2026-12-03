import { describe, expect, it } from "vitest";
import { csvCell } from "../src/lib/admin/csv";
import { identifyMedia } from "../src/lib/admin/media-validation";
import { can } from "../src/lib/admin/access";

describe("administracja Kursavio", () => {
  it("rozdziela dostęp do klientów, kluczy, cen i własności", () => {
    expect(can("student", "desk")).toBe(false);
    expect(can("editor", "questions")).toBe(true);
    expect(can("editor", "customers")).toBe(false);
    expect(can("support", "questions")).toBe(false);
    expect(can("admin", "pricing")).toBe(true);
    expect(can("admin", "owner")).toBe(false);
    expect(can("superadmin", "owner")).toBe(true);
  });
  it("zabezpiecza formuły i pola cytowane w CSV", () => {
    for (const text of ["=1", "+1", "-2", "@ABC", "   =1", "\t123", "\n@A"])
      expect(csvCell(text).startsWith("\"'")).toBe(true);
    expect(csvCell('Opis "A"; "B"')).toBe('"Opis ""A""; ""B"""');
  });
  it("sprawdza sygnatury i odrzuca aktywne dane w plikach tekstowych", () => {
    expect(
      identifyMedia("instrukcja.txt", Buffer.from("Polskie ćwiczenie.\n"))
        ?.mime,
    ).toBe("text/plain");
    expect(identifyMedia("schemat.png", Buffer.from("<svg/>"))).toBeNull();
    expect(
      identifyMedia("plik.txt", Buffer.from("<!DOCTYPE html><html></html>")),
    ).toBeNull();
    expect(
      identifyMedia("../plik.txt", Buffer.from("Prawidłowy tekst.")),
    ).toBeNull();
    expect(identifyMedia("dane.csv", Buffer.from("A;B\n1;2"))?.mime).toBe(
      "text/csv",
    );
  });
});
