import { describe, expect, test } from "vitest";
import { greet, checkGift, cleanGift, feeFor, giftDay, money, net, receiptNumber, toCents, type Fund } from "@/lib/giving";

const funds: Fund[] = [{ id: "dizimo", name: "Dízimo", kind: "oferta" }, { id: "retiro", name: "Retiro", kind: "pagamento", price: 15000 }];
const gift = (x: object = {}) => cleanGift({ fund: "dizimo", amount: 5000, rhythm: "month", fees: false, name: " Ana  Lima ", email: " Ana@Example.com ", ...x });

test("typed money: Brazilian and American ways mean the same, and doubt is refused", () => {
  for (const [t, c] of [["50", 5000], ["50,5", 5050], ["50.50", 5050], ["1.234,56", 123456], ["1,234.56", 123456], ["1,234", 123400], ["1.234", 123400], ["1.234.567", 123456700], ["$ 25", 2500], ["0,99", 99]] as const) expect(toCents(t), t).toBe(c);
  for (const t of ["", "abc", "-5", "1,23,45", "12,34.567", "1.234.56", "5e3", "1 000 x", ".", "50,", "99999999999999999999"]) expect(toCents(t), t).toBeNull();
});
test("the fee leaves the church with the whole gift", () => {
  for (const a of [100, 999, 5000, 12345, 2_500_000]) { const total = a + feeFor(a, 2.9, 30); expect(total - Math.round(total * 0.029 + 30), String(a)).toBeGreaterThanOrEqual(a); expect(total - Math.round(total * 0.029 + 30) - a).toBeLessThanOrEqual(1); }
  expect(feeFor(5000, 0, 0)).toBe(0);
});
describe("rules", () => {
  test("a good gift passes, cleaned", () => { expect(checkGift(gift(), funds)).toEqual({}); expect(gift()).toMatchObject({ name: "Ana Lima", email: "ana@example.com" }); });
  test("bad ones are named", () => {
    expect(checkGift(gift({ fund: "x", amount: 99, name: "", email: "ana@" }), funds)).toEqual({ fund: "choose", amount: "low", name: "required", email: "emailBad" });
    for (const amount of ["5000", 50.5, -5, NaN, null]) expect(checkGift(gift({ amount }), funds).amount).toBeDefined();
    expect(checkGift(gift({ amount: 2_500_001 }), funds)).toEqual({ amount: "high" });
  });
  test("a priced payment keeps its price and never repeats", () => {
    expect(checkGift(gift({ fund: "retiro", amount: 100, rhythm: "month" }), funds)).toEqual({ amount: "choose", rhythm: "choose" });
    expect(checkGift(gift({ fund: "retiro", amount: 15000, rhythm: "once" }), funds)).toEqual({});
  });
});
test("the year ends at midnight in Massachusetts, not in London", () => {
  expect(giftDay("2027-01-01T04:59:00Z")).toBe("2026-12-31");
  expect(receiptNumber(7, "2027-01-01T04:59:00Z")).toBe("RC-2026-000007");
  expect(giftDay("2027-01-01T05:00:00Z")).toBe("2027-01-01");
});
test("money reads as dollars in every language, and what went back does not count", () => {
  expect([money(123456, "pt"), money(123456, "en"), money(123456, "es")]).toEqual(["US$\u00a01.234,56", "$1,234.56", "$1,234.56"]);
  expect([net({ cents: 100, refunded: 40, state: "parcial" }), net({ cents: 100, refunded: 0, state: "contestada" }), net({ cents: 100, refunded: 0, state: "anulada" })]).toEqual([60, 0, 0]);
});

test("the greeting without a name is still a sentence", () => {
  expect(greet("Obrigado, {name}.", "Ana")).toBe("Obrigado, Ana.");
  for (const n of ["", "-"]) expect(greet("Obrigado, {name}.", n)).toBe("Obrigado.");
});
