// The light circuits, the colours they can take and the ready-made looks.
// render/post.py holds the same colours and looks, so the still pictures match what the page mixes.

export const CHANNELS = ["neon", "stageA", "stageB", "led", "bar", "house"];

// Circuits whose colour the visitor can change
export const TINTABLE = ["neon", "stageA", "stageB"];

export const COLORS = {
  gold: [1.0, 0.74, 0.36],
  amber: [1.0, 0.5, 0.14],
  red: [1.0, 0.1, 0.06],
  pink: [1.0, 0.08, 0.5],
  violet: [0.5, 0.18, 1.0],
  blue: [0.1, 0.25, 1.0],
  cyan: [0.1, 0.8, 1.0],
  green: [0.2, 1.0, 0.35],
  white: [1.0, 0.84, 0.62],
  plain: [1, 1, 1],
};

// The order the colour button steps through
export const COLOR_ORDER = ["gold", "amber", "red", "pink", "violet", "blue", "cyan", "green", "white"];

// How each colour is drawn on the desk (screen colours, not light)
export const COLOR_CSS = {
  gold: "#e6bd62",
  amber: "#ff9a3d",
  red: "#ff4a3a",
  pink: "#ff3f9c",
  violet: "#9a5cff",
  blue: "#4a7dff",
  cyan: "#4fd8ff",
  green: "#5be37d",
  white: "#fff0d6",
  plain: "#f0e8d8",
};

// A look: colour and level (0 to 100) for each circuit, and the tempo of its sound check
export const LOOKS = {
  casa: { bpm: 92, mix: { neon: ["gold", 100], stageA: ["amber", 55], stageB: ["white", 35], led: ["plain", 100], bar: ["plain", 90], house: ["plain", 12] } },
  latina: { bpm: 96, mix: { neon: ["pink", 100], stageA: ["pink", 100], stageB: ["blue", 100], led: ["plain", 60], bar: ["plain", 60], house: ["plain", 0] } },
  sertaneja: { bpm: 84, mix: { neon: ["gold", 100], stageA: ["amber", 100], stageB: ["red", 80], led: ["plain", 100], bar: ["plain", 80], house: ["plain", 5] } },
  prime: { bpm: 122, mix: { neon: ["gold", 100], stageA: ["violet", 100], stageB: ["gold", 90], led: ["plain", 80], bar: ["plain", 70], house: ["plain", 0] } },
  pagode: { bpm: 100, mix: { neon: ["gold", 100], stageA: ["amber", 90], stageB: ["cyan", 60], led: ["plain", 90], bar: ["plain", 100], house: ["plain", 30] } },
};
export const LOOK_ORDER = ["casa", "latina", "sertaneja", "prime", "pagode"];

// The sample week. day: 0 is Sunday. time: 24 h, house time (Framingham, MA).
export const NIGHTS = [
  { id: "latina", look: "latina", day: 4, time: "20:00", hours: 5 },
  { id: "sertaneja", look: "sertaneja", day: 5, time: "21:00", hours: 5 },
  { id: "prime", look: "prime", day: 6, time: "21:00", hours: 5 },
  { id: "pagode", look: "pagode", day: 0, time: "17:00", hours: 5 },
];

// Which part of each picture stays in view when the screen is wider or narrower than the picture (0 to 1).
// On an upright phone the words fill the lower half, so the picture is enlarged and moved up.
export const VIEWS = {
  palco: { at: [0.5, 0.42], tall: [0.5, 0.92], zoom: 1.36 },
  palcotall: { at: [0.5, 0.42], tall: [0.5, 1], zoom: 1.15, sign: 0.43 }, // the stage rendered upright, for phones. sign: how far down its sign ends
  bar: { at: [0.42, 0.5], tall: [0.3, 0.8], zoom: 1.25 },
  lounge: { at: [0.55, 0.55], tall: [0.66, 0.85], zoom: 1.25 },
  salao: { at: [0.5, 0.5], tall: [0.5, 0.75], zoom: 1.2 },
};
