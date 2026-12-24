import type { ShownQuestion, Topic } from "./facts";

export const TOPICS: { id: Topic; label: string }[] = [
  { id: "sozinho", label: "Vou sozinho" },
  { id: "familia", label: "Vou com minha família" },
  { id: "criancas", label: "Vou com crianças" },
  { id: "acessibilidade", label: "Preciso de informações sobre acessibilidade" },
  { id: "conhecer", label: "Quero conhecer alguém antes de chegar" },
];

const score = (q: ShownQuestion, chosen: Topic[]) => q.topics.filter((t) => chosen.includes(t)).length;

/** Most relevant answers first; the original order breaks ties. */
export const orderQuestions = (questions: ShownQuestion[], chosen: Topic[]) =>
  questions.toSorted((a, b) => score(b, chosen) - score(a, chosen));

/** Never offer a choice that leads to no answer. */
export const usefulTopics = (questions: ShownQuestion[], hasContact: boolean) =>
  TOPICS.filter((t) => (t.id === "conhecer" ? hasContact : questions.some((q) => q.topics.includes(t.id))));
