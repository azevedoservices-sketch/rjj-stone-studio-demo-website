import { expect, test } from "vitest";
import { MAX, startAmount, STOPS } from "@/lib/giving";

test("an amount in the address is taken only when it is plain and allowed", () => {
  expect(["1", "50", "25000"].map(startAmount)).toEqual(["1", "50", "25000"]);
  expect([undefined, null, 50, ["50"], "", "0", "050", "50.5", "-1", "25001", "99999", "<b>"].map(startAmount)).toEqual(Array(12).fill(""));
});
test("the ruler only goes up, and never past the limit", () => {
  expect(STOPS).toEqual([...STOPS].sort((a, b) => a - b));
  expect(STOPS.at(-1)).toBeLessThanOrEqual(MAX);
});
