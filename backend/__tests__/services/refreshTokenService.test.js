/**
 * refreshTokenService.test.js
 * ---------------------------
 * Tests for rotating refresh-token persistence and idle expiry.
 */

jest.mock('../../config/database', () => ({
  query: jest.fn(),
}));

const db = require('../../config/database');
const refreshTokenService = require('../../services/refreshTokenService');

const baseReq = {
  headers: {
    'user-agent': 'jest-agent',
  },
  ip: '127.0.0.1',
  socket: {},
};

const activeTokenRow = (overrides = {}) => ({
  token_id: 1,
  user_id: 7,
  family_id: 'family-1',
  token_hash: 'hash',
  expires_at: new Date(Date.now() + 60 * 60 * 1000),
  revoked_at: null,
  replaced_by_token_id: null,
  created_at: new Date(Date.now() - 5 * 60 * 1000),
  last_used_at: null,
  disabled_at: null,
  ...overrides,
});

describe('refreshTokenService', () => {
  const originalIdleTimeout = process.env.REFRESH_IDLE_TIMEOUT_MINUTES;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    if (originalIdleTimeout === undefined) {
      delete process.env.REFRESH_IDLE_TIMEOUT_MINUTES;
    } else {
      process.env.REFRESH_IDLE_TIMEOUT_MINUTES = originalIdleTimeout;
    }
  });

  test('rotates an active refresh token and returns userId', async () => {
    db.query
      .mockResolvedValueOnce([[activeTokenRow()]])
      .mockResolvedValueOnce([{ insertId: 2 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await refreshTokenService.rotateRefreshToken({
      req: baseReq,
      token: 'raw-token',
    });

    expect(result.ok).toBe(true);
    expect(result.refreshToken).toBeTruthy();
    expect(result.userId).toBe(7);
    expect(result.user).toBeUndefined();
    expect(db.query).toHaveBeenCalledTimes(3);
    expect(db.query.mock.calls[2][0]).toContain('last_used_at = NOW()');
    expect(db.query.mock.calls[2][1]).toEqual([2, 1]);
  });

  test('revokes the token family when refresh activity is idle expired', async () => {
    db.query
      .mockResolvedValueOnce([[
        activeTokenRow({
          created_at: new Date(Date.now() - 250 * 60 * 1000),
          last_used_at: null,
        }),
      ]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await refreshTokenService.rotateRefreshToken({
      req: baseReq,
      token: 'raw-token',
    });

    expect(result).toEqual({ ok: false, reason: 'idle_expired' });
    expect(db.query).toHaveBeenCalledTimes(2);
    expect(db.query.mock.calls[1][0]).toContain('WHERE family_id = ?');
    expect(db.query.mock.calls[1][1]).toEqual(['family-1']);
  });

  test('uses last_used_at when checking idle expiry', async () => {
    db.query
      .mockResolvedValueOnce([[
        activeTokenRow({
          created_at: new Date(),
          last_used_at: new Date(Date.now() - 245 * 60 * 1000),
        }),
      ]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await refreshTokenService.rotateRefreshToken({
      req: baseReq,
      token: 'raw-token',
    });

    expect(result.reason).toBe('idle_expired');
  });
});
