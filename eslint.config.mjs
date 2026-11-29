import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      ".cloudflare/**",
      ".open-next/**",
      "dist/**",
      ".wrangler/**",
      ".source/**",
      "out/**",
      "build/**",
      "tmp/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
