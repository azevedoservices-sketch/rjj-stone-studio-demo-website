/** The showing copy is one single file, so it has its own version of this (src/demo/wall-thread.ts). */
export const wallThread = (): Worker => new Worker(new URL("./wall.worker.ts", import.meta.url), { type: "module" });
