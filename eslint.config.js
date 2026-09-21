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
    files: ["frontend/src/**/*.{js,jsx}"],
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
        {
          allowConstantExport: true,
          allowExportNames: [
            "appToast",
            "badgeVariants",
            "buttonVariants",
            "DEFAULT_ANALYTICS_FILTERS",
            "buildAnalyticsParams",
            "POS_CATEGORIES",
            "useCart",
            "useCurrency",
            "BRAND_VIEW_FIELDS",
            "BRAND_FORM_FIELDS",
            "CATEGORY_VIEW_FIELDS",
            "CATEGORY_FORM_FIELDS",
            "PRODUCT_VIEW_FIELDS",
            "PRODUCT_FORM_FIELDS",
            "SUBCATEGORY_VIEW_FIELDS",
            "SUBCATEGORY_FORM_FIELDS",
            "UNITS_VIEW_FIELDS",
            "UNITS_FORM_FIELDS",
            "WARRANTY_VIEW_FIELDS",
            "WARRANTY_FORM_FIELDS",
            "MANAGE_STOCK_VIEW_FIELDS",
            "MANAGE_STOCK_FORM_FIELDS",
            "STOCK_ADJUSTMENT_VIEW_FIELDS",
            "STOCK_ALERT_VIEW_FIELDS",
            "STOCK_ALERT_FORM_FIELDS",
            "STOCK_TRANSFER_VIEW_FIELDS",
            "STOCK_TRANSFER_FORM_FIELDS",
            "STOCK_VALUATION_VIEW_FIELDS",
            "STOCK_VALUATION_FORM_FIELDS",
          ],
        },
      ],
      "no-unused-vars": unusedVariablesRule,
    },
  },

  {
    files: ["frontend/public/**/*.js"],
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
