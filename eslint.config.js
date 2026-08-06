import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";

const unusedVariablesRule = [
  "warn",
  {
    varsIgnorePattern: "^[A-Z_]",
    argsIgnorePattern: "^_",
    caughtErrorsIgnorePattern: "^_",
    ignoreRestSiblings: true,
  },
];

export default defineConfig([
  globalIgnores([
    "dist/**",
    "coverage/**",
    "node_modules/**",
    "backend/**",
    "uploads/**",
    ".vercel/**",
  ]),

  {
    files: ["src/**/*.{js,jsx}"],
    extends: [js.configs.recommended],
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    languageOptions: {
      ecmaVersion: "latest",
      globals: globals.browser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
        sourceType: "module",
      },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "no-unused-vars": unusedVariablesRule,
    },
  },

  {
    files: ["public/**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: "latest",
      globals: {
        ...globals.browser,
        ...globals.serviceworker,
      },
      parserOptions: {
        sourceType: "script",
      },
    },
    rules: {
      "no-unused-vars": unusedVariablesRule,
    },
  },

  {
    files: [
      "eslint.config.js",
      "vite.config.js",
      "scripts/**/*.{js,mjs}",
    ],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: "latest",
      globals: globals.node,
      parserOptions: {
        sourceType: "module",
      },
    },
    rules: {
      "no-unused-vars": unusedVariablesRule,
    },
  },
]);
