/**
 * jest.config.js
 * --------------
 * Jest configuration for backend testing.
 */

module.exports = {
    // Test environment
    testEnvironment: 'node',

    // Root directory
    rootDir: './',

    // Test file patterns
    testMatch: [
        '**/__tests__/**/*.test.js',
        '**/__tests__/**/*.spec.js',
    ],

    // Files to collect coverage from
    collectCoverageFrom: [
        'controllers/**/*.js',
        'services/**/*.js',
        'models/**/*.js',
        'middleware/**/*.js',
        'config/**/*.js',
        '!config/database.js',
    ],

    // Coverage thresholds
    coverageThreshold: {
        global: {
            branches: 10,
            functions: 7,
            lines: 15,
            statements: 15,
        },
    },

    // Setup files
    setupFiles: ['./__tests__/helpers/setup.js'],

    // Clear mocks between tests
    clearMocks: true,
    resetMocks: true,
    restoreMocks: true,

    // Timeout for tests (ms)
    testTimeout: 10000,

    // Verbose output
    verbose: true,

    // Keep routine test runs readable. Set JEST_SHOW_CONSOLE=1 when debugging
    // tests that intentionally inspect console output.
    silent: process.env.JEST_SHOW_CONSOLE !== '1',

    // Force exit after tests complete
    forceExit: true,
};
