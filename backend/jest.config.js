export default {
  preset: null,
  testEnvironment: 'node',
  transform: {},
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  testMatch: [
    '**/scripts/**/*.test.js',
    '**/tests/**/*.test.js',
    '!**/scripts/functional/**', // Exclude Playwright functional tests
  ],
  collectCoverageFrom: [
    'services/**/*.js',
    'controllers/**/*.js',
    'lib/**/*.js',
    '!lib/supabaseClient.js',
  ],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/tests/',
  ],
  setupFilesAfterEnv: [],
  moduleFileExtensions: ['js', 'json'],
  testTimeout: 10000,
};
