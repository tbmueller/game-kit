import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["**/dist/", "**/.out/", ".nx/"] },
  js.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-cond-assign": ["error", "always"],
      "no-sequences": "error",
      "no-var": "error",
      "prefer-const": "error",
    },
  },
  { files: ["**/*.mjs"], languageOptions: { globals: globals.node } },
  {
    files: ["**/*.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.browser, module: "readonly" } },
  },
  {
    // the words of steps.js, which are there for a game's own dev/help.js
    files: ["packages/starter/dev/help.js"],
    languageOptions: { globals: { wait: "readonly" } },
  },
  {
    // functions that are handed to the page as text
    files: ["packages/testing/{phone,speed}.mjs"],
    languageOptions: { globals: globals.browser },
  },
];
