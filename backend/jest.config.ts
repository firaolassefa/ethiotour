import type { Config } from "jest";

const config: Config = {
  projects: [
    {
      displayName: "unit",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["**/__tests__/unit/**/*.test.ts"],
      moduleNameMapper: {
        "^@smart-tourism/shared$": "<rootDir>/../packages/shared/src/index.ts",
      },
    },
    {
      displayName: "property",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["**/__tests__/properties/**/*.test.ts"],
      moduleNameMapper: {
        "^@smart-tourism/shared$": "<rootDir>/../packages/shared/src/index.ts",
      },
    },
    {
      displayName: "integration",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["**/__tests__/integration/**/*.test.ts"],
      moduleNameMapper: {
        "^@smart-tourism/shared$": "<rootDir>/../packages/shared/src/index.ts",
      },
    },
  ],
  // Global setup for fast-check (property tests)
  globals: {
    "ts-jest": {
      tsconfig: {
        paths: {
          "@smart-tourism/shared": [
            "../packages/shared/src/index.ts",
          ],
        },
      },
    },
  },
};

export default config;
