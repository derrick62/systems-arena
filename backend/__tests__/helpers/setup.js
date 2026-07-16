/**
 * setup.js - Test Helpers & Setup
 * -------------------------------
 * Common utilities and mock configurations for all backend tests.
 *
 * This file is loaded before each test suite via jest.config.js.
 */

// ==============================
// Mock Environment Variables
// ==============================

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_secret_key_for_testing_only";
process.env.JWT_EXPIRES_IN = "1h";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.OWNER_BOOTSTRAP_TOKEN = "test-owner-bootstrap-token-at-least-32-chars";

// ==============================
// Helper: Create Mock Express objects
// ==============================

/**
 * Create mock Express request object.
 *
 * @param {Object} [overrides] - Properties to override
 * @returns {Object} Mock request
 */
const mockRequest = (overrides = {}) => ({
  body: {},
  params: {},
  query: {},
  headers: {},
  user: null,
  app: {
    get: jest.fn().mockReturnValue(null),
  },
  ...overrides,
});

/**
 * Create mock Express response object.
 * All methods are jest spies so we can assert they were called.
 *
 * @returns {Object} Mock response
 */
const mockResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.setHeader = jest.fn().mockReturnValue(res);
  return res;
};

/**
 * Create mock Express next function.
 *
 * @returns {Function} Mock next
 */
const mockNext = () => jest.fn();

/**
 * Create a mock Socket.io instance.
 *
 * @returns {Object} Mock io
 */
const mockIO = () => ({
  to: jest.fn().mockReturnThis(),
  emit: jest.fn(),
  on: jest.fn(),
  sockets: {
    emit: jest.fn(),
  },
});

/**
 * Create a mock Socket instance.
 *
 * @param {Object} [data={}] - Socket data (userId, username)
 * @returns {Object} Mock socket
 */
const mockSocket = (data = {}) => ({
  id: `test-socket-${Date.now()}`,
  data: {
    userId: data.userId || 1,
    username: data.username || "testuser",
  },
  emit: jest.fn(),
  on: jest.fn(),
  join: jest.fn(),
  to: jest.fn().mockReturnThis(),
});

// ==============================
// Helper: Create Test User Data
// ==============================

/**
 * Generate test user data.
 *
 * @param {Object} [overrides]
 * @returns {Object} Test user
 */
const createTestUser = (overrides = {}) => ({
  user_id: 1,
  username: "testuser",
  email: "test@example.com",
  password: "$2a$12$hashedpasswordvalue",
  total_matches: 5,
  wins: 3,
  losses: 2,
  ...overrides,
});

/**
 * Generate test session data.
 *
 * @param {Object} [overrides]
 * @returns {Object} Test session
 */
const createTestSession = (overrides = {}) => ({
  session_id: 1,
  player1_id: 1,
  player2_id: 2,
  player1_lives: 3,
  player2_lives: 3,
  status: "active",
  winner_id: null,
  selected_concept_id: 1,
  ...overrides,
});

/**
 * Generate test round data.
 *
 * @param {Object} [overrides]
 * @returns {Object} Test round
 */
const createTestRound = (overrides = {}) => ({
  round_id: 1,
  session_id: 1,
  round_number: 1,
  problem_id: 1,
  status: "reading",
  winner_id: null,
  start_time: new Date(),
  reading_end_time: new Date(Date.now() + 10000),
  end_time: new Date(Date.now() + 60000),
  ...overrides,
});

/**
 * Generate test problem data.
 *
 * @param {Object} [overrides]
 * @returns {Object} Test problem
 */
const createTestProblem = (overrides = {}) => ({
  problem_id: 1,
  concept_id: 1,
  title: "Two Sum",
  description: "Given an array of integers...",
  difficulty: "Easy",
  ...overrides,
});

// ==============================
// Exports
// ==============================

module.exports = {
  mockRequest,
  mockResponse,
  mockNext,
  mockIO,
  mockSocket,
  createTestUser,
  createTestSession,
  createTestRound,
  createTestProblem,
};
