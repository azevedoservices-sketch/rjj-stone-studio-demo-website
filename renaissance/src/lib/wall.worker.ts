import { drawWall, type Order } from "./wall";

/** The live wall in its own thread, so it can never hold back a tap or a scroll. */
let give: ((o: Order) => void) | null = null;
addEventListener("message", (e: MessageEvent<Order | { to: "start"; canvas: OffscreenCanvas }>) => {
  if (e.data.to === "start") give = drawWall(e.data.canvas, () => postMessage("drawn"));
  else give?.(e.data);
});
