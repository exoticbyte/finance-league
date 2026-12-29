import js from "@eslint/js";
import globals from "globals";

// Each folder may use the ones above it, never the ones below. This keeps the code readable from
// the top down and stops two files from needing each other.
const LAYERS = ["lib", "data", "market", "games", "ui", "pages", "app"];

// What the page is showing right now. Everyone reads these, so they sit outside the order.
const SHARED_STATE = ["**/app/state.js", "**/market/state.js", "**/games/state.js", "**/games/rules.js"];

const layerRules = LAYERS.slice(0, -1).map((layer, index) => ({
  files: [`site/src/${layer}/**/*.js`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: [
              ...LAYERS.slice(index + 1).map((lower) => `**/${lower}/**`),
              ...SHARED_STATE.map((file) => `!${file}`),
            ],
            message: `${layer}/ can't use ${LAYERS.slice(index + 1).join("/, ")}/. See docs/architecture.md.`,
          },
        ],
      },
    ],
  },
}));

export default [
  { ignores: ["dist/", "build/", "node_modules/", "test-results/"] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: {
      "arrow-body-style": ["error", "as-needed"],
      curly: ["error", "multi-line"],
      eqeqeq: "error",
      "max-depth": ["error", 3],
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      "no-else-return": "error",
      "no-implicit-globals": "error",
      "no-lonely-if": "error",
      "no-sequences": "error",
      "no-shadow": "error",
      "no-unneeded-ternary": "error",
      "no-unused-expressions": ["error", { allowTaggedTemplates: true }],
      "no-useless-return": "error",
      "no-var": "error",
      "object-shorthand": "error",
      "one-var": ["error", "never"],
      "operator-assignment": "error",
      "prefer-const": "error",
      "prefer-template": "error",
    },
  },
  { files: ["site/src/**/*.js"], languageOptions: { globals: globals.browser } },
  ...layerRules,
  { files: ["tools/**", "tests/**", "*.js", "*.mjs"], languageOptions: { globals: globals.node } },
  {
    files: ["tests/**"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { "max-lines-per-function": "off", "no-empty-pattern": "off" }, // Playwright asks for an empty one
  },
];
