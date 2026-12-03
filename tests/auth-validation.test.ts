import { describe, expect, it } from "vitest";
import {
  passwordFields,
  passwordStrength,
  registerFields,
  safeReturnPath,
} from "../src/lib/auth/validation";

describe("walidacja kont", () => {
  it("przyjmuje tylko znane wewnętrzne trasy", () => {
    expect(safeReturnPath("/panel/ustawienia")).toBe("/panel/ustawienia");
    for (const url of [
      "https://example.test",
      "//example.test",
      "/\\example.test",
      "/logowanie?dalej=//example.test",
      "/panel/%2e%2e",
    ]) {
      expect(safeReturnPath(url)).toBe("/panel");
    }
  });
  it("sprawdza zgodność haseł, minimum i granicę bcrypt w bajtach", () => {
    expect(
      passwordFields.safeParse({
        password: "za krótkie",
        confirmPassword: "za krótkie",
      }).success,
    ).toBe(false);
    expect(
      passwordFields.safeParse({
        password: "ą".repeat(37),
        confirmPassword: "ą".repeat(37),
      }).success,
    ).toBe(false);
    expect(
      passwordFields.safeParse({
        password: "pewna długa fraza",
        confirmPassword: "inna długa fraza",
      }).success,
    ).toBe(false);
    expect(passwordStrength("bardzo długa fraza marchewki")).toBe(3);
  });
  it("wymaga regulaminu i obu wersji dokumentów, bez obowiązkowego marketingu", () => {
    const valid = {
      email: "student@example.test",
      firstName: "Anna",
      password: "zdrowa lampka 12",
      confirmPassword: "zdrowa lampka 12",
      terms: "on",
      termsVersion: "1",
      privacyVersion: "1",
    };
    expect(registerFields.safeParse(valid).success).toBe(true);
    expect(
      registerFields.safeParse({ ...valid, terms: undefined }).success,
    ).toBe(false);
    expect(
      registerFields.safeParse({ ...valid, privacyVersion: "" }).success,
    ).toBe(false);
  });
});
