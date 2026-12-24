import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "next-env.d.ts", "test-results/**"] },
  ...coreWebVitals,
  ...typescript,
  // Images are already sized and compressed. Page links are plain <a> on purpose: full navigations are what cross-document
  // View Transitions and Speculation Rules work with.
  { rules: { "@next/next/no-html-link-for-pages": "off", "@next/next/no-img-element": "off" } },
];
export default config;
