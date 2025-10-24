import js from "@eslint/js";
import globals from "globals";
import pluginImport from "eslint-plugin-import";
import pluginN from "eslint-plugin-n";
import pluginPromise from "eslint-plugin-promise";

export default [
  {
    ignores: [
      "node_modules/**",
      "coverage/**",
      "swagger/**/dist/**",
      "swagger/**/build/**"
    ]
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    plugins: {
      import: pluginImport,
      n: pluginN,
      promise: pluginPromise
    },
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
      globals: globals.node
    },
    settings: {
      "import/resolver": {
        node: {
          extensions: [".js", ".json"]
        }
      }
    },
    rules: {
      ...js.configs.recommended.rules,
      ...pluginN.configs.recommended.rules,
      ...pluginImport.configs.recommended.rules,
      ...pluginPromise.configs.recommended.rules,
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }
      ],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "import/order": "off", // Disable import ordering for CommonJS
      "import/newline-after-import": "off", // Not applicable to CommonJS
      "import/no-extraneous-dependencies": "off",
      "n/no-missing-require": "off",
      "n/no-unsupported-features/es-syntax": "off",
      "n/no-unpublished-require": "off", // Allow dotenv and other dev dependencies
      "n/no-extraneous-require": "off", // Allow AWS SDK and other packages
      "n/no-process-exit": "off", // Allow process.exit in scripts
      "promise/always-return": "off",
      "promise/catch-or-return": "error",
      "promise/no-callback-in-promise": "off", // CommonJS pattern
      "no-useless-escape": "off" // Allow regex escapes in validators
    }
  },
  {
    files: [
      "**/__tests__/**/*.js",
      "**/*.test.js",
      "**/*.spec.js",
      "jest.setup.js"
    ],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
        describe: "readonly",
        test: "readonly",
        expect: "readonly",
        beforeEach: "readonly",
        afterEach: "readonly",
        beforeAll: "readonly",
        afterAll: "readonly",
        jest: "readonly"
      }
    },
    rules: {
      "no-console": "off"
    }
  },
  {
    files: [
      "utils/testEmailTypes.js",
      "utils/emailTest.js"
    ],
    rules: {
      "no-console": "off"
    }
  },
  {
    files: ["**/*.mjs"],
    languageOptions: {
      sourceType: "module"
    },
    rules: {
      "n/no-unpublished-import": "off", // Allow dev dependencies in config files
      "n/no-extraneous-import": "off" // Allow ESLint plugins
    }
  },
  {
    files: ["frontend/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.es2022
      }
    },
    rules: {
      "no-console": "off", // Allow console in frontend
      "n/no-unpublished-import": "off", // Allow frontend dependencies
      "n/no-extraneous-import": "off", // Allow frontend dependencies
      "n/no-unsupported-features/node-builtins": "off", // Disable Node.js builtin checks for browser code
      "n/no-unsupported-features/es-syntax": "off", // Allow ES6+ syntax in frontend
      "import/no-extraneous-dependencies": "off" // Allow frontend dependencies
    }
  }
];
