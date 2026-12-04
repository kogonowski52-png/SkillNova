import { describe, expect, it } from "vitest";
import { redactDiagnosticLine } from "../scripts/ops/diagnostics";

describe("Filtrowanie diagnostyki Kursavio", () => {
  it.each([
    [
      "    - cookie: sb-127-auth-token=base64-proba-sesji",
      ["base64-proba-sesji"],
    ],
    ["  Authorization: Bearer przykladowy-test=1", ["przykladowy-test=1"]],
    ['  "Proxy-Authorization": Basic wartość testowa', ["wartość testowa"]],
    ["  X-API-Key: sztuczny-klucz", ["sztuczny-klucz"]],
    ["\x1b[2mSet-Cookie:\x1b[0m próbka=123; HttpOnly", ["próbka=123"]],
    [
      "export KURSAVIO_STUDIO_WORKER_PASSWORD='syntetyczna próbka z odstępem'",
      ["syntetyczna próbka z odstępem"],
    ],
    ['{"access_token":"sztuczna\\"próba","rola":"student"}', ["sztuczna"]],
    [
      "https://127.0.0.1/auth?token_hash=fikcyjny-test&type=signup&code=testowy-kod",
      ["fikcyjny-test", "testowy-kod"],
    ],
    [
      "https://proba:test-nie-jest-haslem@example.test/strona",
      ["proba:", "test-nie-jest-haslem"],
    ],
    [
      "eyJzdWIiOiJwcm9iYSJ9.eyJyb2xlIjoic3ludGV0eWN6bnkifQ.podpis_proba",
      ["eyJzdWIiOiJwcm9iYSJ9", "podpis_proba"],
    ],
    [
      "  X-Kursavio-Project-Access: fikcyjny-podpis-testu",
      ["fikcyjny-podpis-testu"],
    ],
  ])("maskuje dane we wierszu %s", (source, values) => {
    const safe = redactDiagnosticLine(source);
    expect(safe).toContain("[ukryto]");
    for (const value of values) expect(safe).not.toContain(value);
  });

  it("pozostawia użyteczne dane o wyniku", () => {
    expect(redactDiagnosticLine("27 passed (58.1s)")).toBe("27 passed (58.1s)");
    expect(
      redactDiagnosticLine('{"status":"draft","refresh_token":"próba"}'),
    ).toContain('"status":"draft"');
  });
});
