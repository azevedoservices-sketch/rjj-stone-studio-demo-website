import { expect, test } from "vitest";
import type { ShownQuestion } from "@/lib/facts";
import { orderQuestions, usefulTopics } from "@/lib/planner";

const q = (id: string, topics: ShownQuestion["topics"]): ShownQuestion => ({ id, question: id, topics, answer: "x", unconfirmed: false });
const list = [q("a", ["sozinho"]), q("b", ["criancas"]), q("c", ["criancas", "familia"])];

test("no choice keeps the original order", () => expect(orderQuestions(list, []).map((x) => x.id)).toEqual(["a", "b", "c"]));
test("chosen topics rise, nothing disappears", () => expect(orderQuestions(list, ["criancas", "familia"]).map((x) => x.id)).toEqual(["c", "b", "a"]));
test("choices without an answer are not offered", () => {
  expect(usefulTopics(list, false).map((t) => t.id)).toEqual(["sozinho", "familia", "criancas"]);
  expect(usefulTopics([], true).map((t) => t.id)).toEqual(["conhecer"]);
});
