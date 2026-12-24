import type { ShownQuestion, Topic } from "./facts";

export const TOPICS: Topic[] = ["sozinho", "familia", "criancas", "acessibilidade", "conhecer"];

const score = (q: ShownQuestion, chosen: Topic[]) => q.topics.filter((t) => chosen.includes(t)).length;

/** Most relevant answers first; the original order breaks ties. */
export const orderQuestions = (questions: ShownQuestion[], chosen: Topic[]) =>
  questions.toSorted((a, b) => score(b, chosen) - score(a, chosen));

/** Never offer a choice that leads to no answer. */
export const usefulTopics = (questions: ShownQuestion[], hasContact: boolean) =>
  TOPICS.filter((id) => (id === "conhecer" ? hasContact : questions.some((q) => q.topics.includes(id))));
