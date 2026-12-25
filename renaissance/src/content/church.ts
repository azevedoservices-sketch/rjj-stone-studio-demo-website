import { confirmed, unconfirmed, type Church, type Photo } from "@/lib/facts";

/**
 * Church information, in one place. To publish something, check it with the
 * church and change unconfirmed("...", value) to confirmed(value).
 *
 * When a database is connected, this file only fills it the first time
 * (npm run seed). After that the church edits in /admin and this file is unused.
 *
 * Where each fact came from: see VERIFICACAO.md.
 */
const photo = (file: string, width: number, height: number, pt: string, en: string, es: string, focus?: string): Photo => ({ src: file.startsWith("/") ? file : `/fotos/${file}`, width, height, alt: { pt, en, es }, focus });
const preaching = (file: string, width: number, height: number, focus?: string) =>
  photo(file, width, height, "Pr. Moabe Azevedo pregando na Renaissance Church", "Pr. Moabe Azevedo preaching at Renaissance Church", "Pr. Moabe Azevedo predicando en Renaissance Church", focus);

export const church: Church = {
  name: "Renaissance Church",
  city: "Marlborough, MA",
  instagram: "https://www.instagram.com/renaissancechurchoficial",
  facebook: "https://www.facebook.com/RenaissanceChurchOfficial",
  youtube: "https://www.youtube.com/@RenaissanceChurchOfficial",

  address: confirmed({ street: "221 Boston Post Rd East", unit: "Suite 130", city: "Marlborough, MA" }),
  services: confirmed([
    { id: "domingo-manha", weekday: 0, start: "10:00" },
    { id: "domingo-noite", weekday: 0, start: "18:00" },
  ]),
  // The usual hours are not a promise for these dates. To confirm one:
  // exceptions: [{ serviceId: "domingo-manha", date: "2026-12-27", confirmed: true }]
  holidays: [{ from: "2026-12-24", until: "2027-01-03" }],
  // One date only: { serviceId, date, cancelled: true } or { serviceId, date, start: "11:00" }.
  // New place: venue: { street, city }. Place changed, address unknown: venue: null.
  exceptions: [],
  // Provisional, by the site owner's decision on 2026-12-24. Replace when the church names one.
  contact: confirmed({ phone: "978-417-9798", href: "tel:+19784179798" }),

  // Titles and speakers as printed on the church's own YouTube covers.
  messages: [
    confirmed({ slug: "movidos-por-fe", title: "Movidos por Fé", speaker: "Pr. Moabe Azevedo", duration: "46:32", videoId: "tS68RZPf0oQ", photo: preaching("bracos.webp", 1280, 720, "50% 30%") }),
    confirmed({ slug: "comunhao", title: "Comunhão", speaker: "Pr. Moabe Azevedo", series: "Uma Vida com Propósito", duration: "40:59", videoId: "EX4If1tM4AA", photo: preaching("comunhao.webp", 612, 720, "40% 15%") }),
    confirmed({ slug: "evangelismo-minha-missao", title: "Evangelismo: Minha Missão", speaker: "Pr. Moabe Azevedo", series: "Uma Vida com Propósito", duration: "54:18", videoId: "FW8phTjU-J8", photo: preaching("evangelismo.webp", 612, 720, "40% 15%") }),
    confirmed({ slug: "a-igreja-da-presenca", title: "A Igreja da Presença", speaker: "Pr. Moabe Azevedo", series: "A Igreja da Presença", duration: "1:02:56", videoId: "YjQdTTZkJzQ", photo: preaching("presenca-1.webp", 1280, 720, "50% 20%") }),
    confirmed({ slug: "a-igreja-da-presenca-2", title: "A Igreja da Presença 2", speaker: "Pr. Moabe Azevedo", series: "A Igreja da Presença", duration: "1:08:43", videoId: "uvrwsamISmw", photo: preaching("presenca-2.webp", 1280, 720, "50% 20%") }),
    unconfirmed("Mensagem Café de Pastores: título e pregador", { slug: "cafe-de-pastores", title: "Café de Pastores", speaker: "Pr. Ariosvaldo Silva", duration: "46:16", videoId: "ORFwJm02Sbc", photo: photo("cafe.webp", 1280, 720, "Pregador no palco da Renaissance Church", "Speaker on the stage at Renaissance Church", "Predicador en el escenario de Renaissance Church", "60% 30%") }),
  ],
  live: null,

  pastorPortrait: unconfirmed("Retrato do pastor (esta foto é só uma sugestão, da capa de uma mensagem)", preaching("comunhao.webp", 612, 720, "30% 10%")),
  // { paragraphs: ["..."], name: "...", role: "...", signature: photo, videoId: "...", transcript: ["..."] }
  pastorWelcome: unconfirmed("Resposta do pastor, com as palavras dele"),

  arrival: {
    photo: unconfirmed("Foto da entrada vista do estacionamento"),
    entrance: unconfirmed("Porta correta"),
    parking: unconfirmed("Onde estacionar"),
    accessible: unconfirmed("Entrada acessível"),
  },
  journey: [
    { id: "chegar", title: { pt: "Chegando ao prédio", en: "Arriving at the building", es: "Llegando al edificio" }, need: "Foto do prédio visto da rua", text: confirmed({ pt: "Estamos no 221 Boston Post Rd East, em Marlborough.", en: "We are at 221 Boston Post Rd East, in Marlborough.", es: "Estamos en 221 Boston Post Rd East, en Marlborough." }) },
    { id: "estacionar", title: { pt: "Encontrando uma vaga", en: "Finding a parking spot", es: "Encontrando estacionamiento" }, need: "Onde estacionar, e uma foto", text: unconfirmed("Primeiro domingo: estacionamento") },
    { id: "porta", title: { pt: "A porta certa", en: "The right door", es: "La puerta correcta" }, need: "Foto da porta e como reconhecer", text: confirmed({ pt: "Procure pela Suite 130.", en: "Look for Suite 130.", es: "Busca la Suite 130." }) },
    { id: "recepcao", title: { pt: "Alguém recebe você", en: "Someone welcomes you", es: "Alguien te recibe" }, need: "Quem recebe, onde e como", text: unconfirmed("Primeiro domingo: recepção") },
    { id: "salao", title: { pt: "Entrando no salão", en: "Entering the worship space", es: "Entrando al salón" }, need: "Onde sentar, e uma foto do salão", text: unconfirmed("Primeiro domingo: salão") },
    { id: "culto", title: { pt: "Durante o culto", en: "During the service", es: "Durante el culto" }, need: "O que acontece, em que ordem e por quanto tempo", text: unconfirmed("Primeiro domingo: o culto") },
    { id: "depois", title: { pt: "Depois do culto", en: "After the service", es: "Después del culto" }, need: "Como conhecer pessoas depois do culto", text: unconfirmed("Primeiro domingo: depois do culto") },
  ],
  questions: [
    { id: "chegada", question: { pt: "O que acontece quando eu chegar?", en: "What happens when I arrive?", es: "¿Qué pasa cuando llego?" }, topics: ["sozinho", "familia", "conhecer"], answer: unconfirmed("Resposta: o que acontece na chegada") },
    { id: "sozinho", question: { pt: "Posso ir sozinho?", en: "Can I come alone?", es: "¿Puedo ir por mi cuenta?" }, topics: ["sozinho", "conhecer"], answer: unconfirmed("Resposta: ir sozinho") },
    { id: "filhos", question: { pt: "Meus filhos ficam comigo?", en: "Do my children stay with me?", es: "¿Mis hijos se quedan conmigo?" }, topics: ["criancas", "familia"], answer: unconfirmed("Resposta: crianças") },
    { id: "roupa", question: { pt: "Como devo me vestir?", en: "What should I wear?", es: "¿Cómo debo vestirme?" }, topics: ["sozinho", "familia"], answer: unconfirmed("Resposta: roupa") },
    { id: "duracao", question: { pt: "Quanto tempo dura o culto?", en: "How long is the service?", es: "¿Cuánto dura el culto?" }, topics: ["criancas", "familia"], answer: unconfirmed("Resposta: duração do culto") },
    { id: "idioma", question: { pt: "O culto é em português?", en: "Is the service in Portuguese?", es: "¿El culto es en portugués?" }, topics: ["familia"], answer: unconfirmed("Resposta: idioma do culto") },
    { id: "interpretacao", question: { pt: "Existe interpretação?", en: "Is there interpretation?", es: "¿Hay interpretación?" }, topics: ["familia", "acessibilidade"], answer: unconfirmed("Resposta: interpretação") },
    { id: "estacionar", question: { pt: "Onde posso estacionar?", en: "Where can I park?", es: "¿Dónde puedo estacionar?" }, topics: ["criancas", "acessibilidade"], answer: unconfirmed("Resposta: estacionamento") },
    { id: "porta", question: { pt: "Por qual porta devo entrar?", en: "Which door should I use?", es: "¿Por cuál puerta debo entrar?" }, topics: ["acessibilidade"], answer: unconfirmed("Resposta: porta de entrada") },
    { id: "acessivel", question: { pt: "A entrada é acessível?", en: "Is the entrance accessible?", es: "¿La entrada es accesible?" }, topics: ["acessibilidade"], answer: unconfirmed("Resposta: acessibilidade") },
  ],

  // From the church's own YouTube and Instagram. People in the seats must agree first:
  // photos under /reservado live in private/fotos, outside git, and open only in the private preview.
  community: [
    unconfirmed("Permissão das pessoas que aparecem na foto da congregação", photo("/reservado/congregacao.webp", 1130, 490, "Pessoas sorrindo, sentadas, durante um culto na Renaissance Church", "People smiling in their seats during a service at Renaissance Church", "Personas sonriendo, sentadas, durante un culto en Renaissance Church", "60% 40%")),
    confirmed(photo("ceia.webp", 480, 640, "Pregador ao microfone, de braço estendido, durante a Ceia do Senhor na Renaissance Church", "Speaker at the microphone with an outstretched arm during the Lord's Supper at Renaissance Church", "Predicador al micrófono, con el brazo extendido, durante la Cena del Señor en Renaissance Church", "55% 25%")),
    unconfirmed("Permissão da pessoa na foto do encontro de mulheres", photo("/reservado/mulheres.webp", 430, 640, "Mulher falando ao microfone no palco da Renaissance Church", "Woman speaking into a microphone on the stage at Renaissance Church", "Mujer hablando al micrófono en el escenario de Renaissance Church", "50% 25%")),
  ],
  // The church's own Instagram posts. They show people, so each one waits for permission.
  collage: [
    unconfirmed("Permissão de quem aparece no post: celebracao", photo("/reservado/post-celebracao.webp", 348, 628, "Cartaz Celebração da Família, com uma mulher ao microfone", "Family Celebration poster with a woman at the microphone", "Cartel Celebración de la Familia, con una mujer al micrófono")),
    unconfirmed("Permissão de quem aparece no post: gente", photo("/reservado/post-gente.webp", 1280, 500, "Pessoas da igreja sentadas, ouvindo e sorrindo", "People of the church in their seats, listening and smiling", "Personas de la iglesia sentadas, escuchando y sonriendo")),
    unconfirmed("Permissão de quem aparece no post: mulheres", photo("/reservado/post-mulheres.webp", 430, 640, "Mulher falando ao microfone no encontro Renaissance Women", "Woman at the microphone at a Renaissance Women gathering", "Mujer al micrófono en el encuentro Renaissance Women")),
    unconfirmed("Permissão de quem aparece no post: poster", photo("/reservado/post-poster.webp", 348, 628, "Cartaz Celebração da Família, domingo, 10am e 6pm", "Family Celebration poster, Sunday, 10am and 6pm", "Cartel Celebración de la Familia, domingo, 10am y 6pm")),
    unconfirmed("Permissão de quem aparece no post: colagem", photo("/reservado/post-colagem.webp", 480, 640, "Colagem com mulheres falando e ouvindo na Renaissance", "Collage of women speaking and listening at Renaissance", "Collage de mujeres hablando y escuchando en Renaissance")),
    unconfirmed("Permissão de quem aparece no post: domingo", photo("/reservado/post-domingo.webp", 348, 628, "Cartaz Domingo na Renaissance, com uma mulher em pé", "Sunday at Renaissance poster with a woman standing", "Cartel Domingo en Renaissance, con una mujer de pie")),
    unconfirmed("Permissão de quem aparece no post: missao", photo("/reservado/post-missao.webp", 348, 628, "Cartaz Mission Sunday, domingo, 10am", "Mission Sunday poster, Sunday, 10am", "Cartel Mission Sunday, domingo, 10am")),
  ],
  ministries: [],
  events: [],
  // From the church's YouTube description and Instagram posters.
  about: unconfirmed("Texto sobre a igreja (estas palavras vêm do YouTube e do Instagram da igreja)", { paragraphs: [
    { pt: "Um lugar de recomeços. Uma família para pertencer.", en: "A place for new beginnings. A family to belong to.", es: "Un lugar para comenzar de nuevo. Una familia a la cual pertenecer." },
    { pt: "Amar, conectar, discipular, servir e adorar.", en: "Love, connect, disciple, serve and worship.", es: "Amar, conectar, discipular, servir y adorar." },
  ] }),
  forms: {
    connect: unconfirmed("Cartão de conexão: texto de privacidade aprovado e alguém para responder"),
    prayer: unconfirmed("Pedidos de oração: texto de privacidade aprovado e equipe pastoral definida"),
  },
  // The two names are the usual ones. Everything on the receipt waits for the church.
  giving: unconfirmed("Ofertas: conta Stripe da igreja, nome legal, EIN e texto do recibo conferido", {
    legalName: "", feePercent: 2.9, feeFixed: 30, applePay: true,
    funds: [{ id: "dizimo", name: { pt: "Dízimo", en: "Tithe", es: "Diezmo" }, kind: "oferta" }, { id: "oferta", name: { pt: "Oferta", en: "Offering", es: "Ofrenda" }, kind: "oferta" }],
  }),
  zelle: unconfirmed("Zelle da igreja, se ela usa"),
  retentionDays: 90,
  translations: { en: unconfirmed("Inglês lido por alguém da igreja"), es: unconfirmed("Espanhol lido por alguém da igreja") },
};
