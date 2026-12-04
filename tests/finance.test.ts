import { describe, expect, it } from "vitest";
import {
  financeCents,
  parseTestSettlement,
} from "../src/lib/commerce/finance-model";
import { hotPayRefundForm } from "../src/lib/commerce/hotpay";
import { csvCell } from "../src/lib/admin/csv";

describe("Rozliczenia testowe", () => {
  it("odczytuje grosze bez działań zmiennoprzecinkowych", () => {
    expect([
      financeCents("29,99"),
      financeCents("-10.1"),
      financeCents("0,00"),
    ]).toEqual([2999, -1010, 0]);
    for (const amount of ["0,001", "1e3", "--2", "999999999.99", "1 200,01"])
      expect(financeCents(amount)).toBeNull();
  });
  it("akceptuje opisaną składnię raportu i rozpoznaje znak korekty", () => {
    expect(
      parseTestSettlement(
        "rodzaj;referencja;kwota_grosze;data\npayment;PAY-1;2999;2026-12-04\ncorrection;COR-2;-100;2026-12-04",
      ),
    ).toEqual([
      { kind: "payment", reference: "PAY-1", amount: 2999, date: "2026-12-04" },
      {
        kind: "correction",
        reference: "COR-2",
        amount: -100,
        date: "2026-12-04",
      },
    ]);
  });
  it("odrzuca nadmiar kolumn, złą datę i powtórzoną referencję", () => {
    const header = "rodzaj;referencja;kwota_grosze;data\n";
    for (const body of [
      "fee;X;10;2026-02-29",
      "fee;X;-10;2026-12-04",
      "fee;X;10;2026-12-04;dane",
      "fee;X;10;2026-12-04\nfee;X;11;2026-12-05",
    ])
      expect(parseTestSettlement(header + body)).toBeNull();
  });
  it("chroni komórki z importowanym opisem w eksporcie CSV", () => {
    expect(csvCell("  =1+1")).toBe('"\'  =1+1"');
    expect(csvCell('Oryginał; nr "07"')).toBe('"Oryginał; nr ""07"""');
  });
  it("serializuje zwrot HotPay w PLN bez zewnętrznego klucza idempotencji", () => {
    const request = {
      accountId: "qa",
      paymentId: "HP/123",
      currency: "PLN" as const,
      amount: 1000,
      reason: "test",
      idempotencyKey: "lokalny",
    };
    const account = {
      accountId: "qa",
      apiKey: "api-qa",
      serviceSecret: "service-qa",
    };
    expect(Object.fromEntries(hotPayRefundForm(request, account))).toEqual({
      API_KEY: "api-qa",
      USLUGA: "service-qa",
      ID_PLATNOSCI: "HP/123",
      KWOTA: "10.00",
    });
    expect(() =>
      hotPayRefundForm({ ...request, accountId: "obcy" }, account),
    ).toThrow();
  });
});
