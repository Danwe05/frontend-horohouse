// Lint rules for the site: Next's recommended set. Run with `npm run lint`.
// Needs: npm install -D eslint@9 eslint-config-next@15.5.29 @eslint/eslintrc
import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

export default [
  { ignores: [".next/**", "node_modules/**", "public/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // The code base has many of these today: show them, don't fail on them
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      "@next/next/no-img-element": "warn",
      "react/no-unescaped-entities": "off",
    },
  },
];
