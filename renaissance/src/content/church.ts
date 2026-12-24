import { confirmed, unconfirmed, type Church } from "@/lib/facts";

/**
 * Church information. To publish something, check it with the church and change
 * unconfirmed("...", value) to confirmed(value). Nothing else needs to change.
 *
 * Address, Sunday times and phone were confirmed by the site owner on 2026-12-24.
 * The phone is provisional: replace it when the church names one to answer visitors.
 */
export const church: Church = {
  name: "Renaissance Church",
  city: "Marlborough, MA",
  // These accounts link to each other through the church's Linktree.
  instagram: "https://www.instagram.com/renaissancechurchoficial",
  facebook: "https://www.facebook.com/RenaissanceChurchOfficial",
  youtube: "https://www.youtube.com/@RenaissanceChurchOfficial",

  // Title and speaker as printed on the church's own YouTube cover, where the photo comes from.
  message: confirmed({
    title: "Movidos por Fé",
    speaker: "Pr. Moabe Azevedo",
    href: "https://www.youtube.com/watch?v=tS68RZPf0oQ",
    photo: { src: "/movidos-por-fe.webp", alt: "Pr. Moabe Azevedo pregando na Renaissance Church", width: 616, height: 720 },
  }),
  address: confirmed({ street: "221 Boston Post Rd East", unit: "Suite 130", city: "Marlborough, MA" }),
  services: confirmed([
    { id: "domingo-manha", weekday: 0, start: "10:00" },
    { id: "domingo-noite", weekday: 0, start: "18:00" },
  ]),
  // One date only: { serviceId, date, cancelled: true } or { serviceId, date, start: "11:00" }.
  // New place: venue: { street, city }. Place changed, address unknown: venue: null.
  exceptions: [],

  contact: confirmed({ label: "Ligar para 978-417-9798", href: "tel:+19784179798" }),
  pastorWelcome: unconfirmed("Mensagem e retrato do pastor"),

  arrival: {
    photo: unconfirmed("Foto da entrada vista do estacionamento"),
    entrance: unconfirmed("Porta correta"),
    parking: unconfirmed("Onde estacionar"),
    accessible: unconfirmed("Entrada acessível"),
  },

  questions: [
    { id: "chegada", question: "O que acontece quando eu chegar?", topics: ["sozinho", "familia", "conhecer"], answer: unconfirmed("Resposta: o que acontece na chegada") },
    { id: "sozinho", question: "Posso ir sozinho?", topics: ["sozinho", "conhecer"], answer: unconfirmed("Resposta: ir sozinho") },
    { id: "filhos", question: "Meus filhos ficam comigo?", topics: ["criancas", "familia"], answer: unconfirmed("Resposta: crianças") },
    { id: "roupa", question: "Como devo me vestir?", topics: ["sozinho", "familia"], answer: unconfirmed("Resposta: roupa") },
    { id: "duracao", question: "Quanto tempo dura o culto?", topics: ["criancas", "familia"], answer: unconfirmed("Resposta: duração do culto") },
    { id: "idioma", question: "O culto é em português?", topics: ["familia"], answer: unconfirmed("Resposta: idioma do culto") },
    { id: "interpretacao", question: "Existe interpretação?", topics: ["familia", "acessibilidade"], answer: unconfirmed("Resposta: interpretação") },
    { id: "estacionar", question: "Onde posso estacionar?", topics: ["criancas", "acessibilidade"], answer: unconfirmed("Resposta: estacionamento") },
    { id: "porta", question: "Por qual porta devo entrar?", topics: ["acessibilidade"], answer: unconfirmed("Resposta: porta de entrada") },
    { id: "acessivel", question: "A entrada é acessível?", topics: ["acessibilidade"], answer: unconfirmed("Resposta: acessibilidade") },
  ],
};
