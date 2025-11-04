export default {
  preset: null,
  testEnvironment: 'node',
  transform: {},
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1.js',
  },
  testMatch: [
    '**/scripts/**/*.test.js',
    '**/tests/**/*.test.js',
  ],
  setupFiles: ['<rootDir>/tests/setupEnv.js'],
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
  testTimeout: 30000, // Increased timeout for functional tests
  forceExit: true, // Force Jest to exit after all tests complete
  detectOpenHandles: false, // Suppress open handles warning since we're using forceExit
};
