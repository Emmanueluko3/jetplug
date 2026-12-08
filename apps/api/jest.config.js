/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: "src",
  testRegex: ".*\\.spec\\.ts$",
  transform: {
    "^.+\\.(t|j)s$": ["ts-jest", { tsconfig: "<rootDir>/../tsconfig.json" }],
  },
  moduleNameMapper: {
    "^@jetplug/types$": "<rootDir>/../../../packages/types/src",
    "^@mobilcharge/types$": "<rootDir>/../../../packages/types/src",
  },
  testEnvironment: "node",
  watchman: false,
};
