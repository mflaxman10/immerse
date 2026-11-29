// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const baseConfig = {
  testEnvironment: "jsdom",
  moduleFileExtensions: ["js", "jsx", "json", "ts", "tsx"],
  moduleNameMapper: {
    "\\.css$": "identity-obj-proxy",
    "\\.sass$": "identity-obj-proxy",
    "\\.scss$": "identity-obj-proxy",
    "^react-transition-group/CSSTransitionGroup$":
      "<rootDir>/src/utils/react18-compat/css-transition-group-shim.js",
    "^actions/(.*)$": "<rootDir>/src/actions/$1",
    "^constants/(.*)$": "<rootDir>/src/constants/$1",
    "^services/(.*)$": "<rootDir>/src/services/$1",
    "^utils/(.*)$": "<rootDir>/src/utils/$1",
    "^@heavyai/data-layer$":
      "<rootDir>/node_modules/@heavyai/data-layer/packages/data-layer/dist/heavyai-data-layer.js",

    "^vega-lite$": "<rootDir>/node_modules/vega-lite/build/vega-lite.min.js",
    "^fs$": "<rootDir>/test-config/__mocks__/fs.js",
    "^node:fs$": "<rootDir>/test-config/__mocks__/fs.js"
  },
  modulePaths: ["<rootDir>/src/", "<rootDir>/test-config/"],
  transform: {
    "^.+\\.(png|jpg|svg)$": "jest-transform-stub",
    "\\.[jt]sx?$": "babel-jest"
  },
  transformIgnorePatterns: [
    "<rootDir>/node_modules/(?!(@heavyai|robust-predicates|delaunator|d3-.*|axios|internmap|formdata-polyfill|fetch-blob|data-uri-to-buffer|node-fetch|vega|suneditor|quill-next|@quill-next|parchment|lodash-es|legendables|@mapbox-controls|@mapbox|vega-.*|cheerio|cheerio-.*))"
  ],
  setupFiles: ["jest-canvas-mock", "<rootDir>/test-config/jest-shim"]
}

module.exports = {
  ...baseConfig,
  automock: false,
  snapshotSerializers: ["enzyme-to-json/serializer"],
  collectCoverageFrom: [
    "src/**/*.{js,jsx,ts,tsx}",
    "!src/**/*.test.{js,jsx,ts,tsx}",
    "!src/**/*.spec.{js,jsx,ts,tsx}",
    "!src/ui-tests/*.{js,jsx,ts,tsx}"
  ],
  coverageDirectory: "coverage_jest",
  coverageReporters: ["html", "text"],
  reporters: ["default", ["jest-junit", { outputName: "jest-results.xml" }]],
  testEnvironmentOptions: {
    url: "http://localhost/"
  },
  projects: [
    {
      ...baseConfig,
      displayName: "UNIT",
      testMatch: [
        "<rootDir>/src/**/?(*.)unit.test.js?(x)",
        "<rootDir>/src/**/?(*.)unit.test.ts?(x)"
      ],
      setupFilesAfterEnv: ["<rootDir>/test-config/setup-jest.js"]
    },
    {
      ...baseConfig,
      displayName: "COMPONENT",
      testMatch: [
        "<rootDir>/src/**/?(*.)component.test.js?(x)",
        "<rootDir>/src/**/?(*.)component.test.ts?(x)"
      ],
      setupFilesAfterEnv: ["<rootDir>/test-config/setup-jest.js"]
    }
  ]
}
