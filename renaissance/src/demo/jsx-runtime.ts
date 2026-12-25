/** Showing copy only: photos come from inside the file instead of a server. */
import * as real from "react/jsx-runtime?real";

declare const DEMO_IMAGES: Record<string, string>;
type Jsx = typeof real.jsx;
const swap = (make: Jsx): Jsx => (type, props, key) => {
  const p = props as { src?: string; srcSet?: string };
  if (type === "source" && p.srcSet && DEMO_IMAGES[p.srcSet]) return make(type, { ...p, srcSet: DEMO_IMAGES[p.srcSet] }, key);
  return type === "img" && p.src && DEMO_IMAGES[p.src] ? make(type, { ...p, src: DEMO_IMAGES[p.src], srcSet: undefined }, key) : make(type, props, key);
};
export const Fragment = real.Fragment;
export const jsx = swap(real.jsx);
export const jsxs = swap(real.jsxs);
