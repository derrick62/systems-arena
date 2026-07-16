/**
 * passwordResetService.test.js
 * ----------------------------
 * Tests one-time password reset token behavior.
 */

jest.mock('../../config/database', () => ({
  query: jest.fn(),
  getConnection: jest.fn(),
}));

jest.mock('../../models/userIdentityModel', () => ({
  findUserByEmail: jest.fn(),
}));

jest.mock('../../services/emailService', () => ({
  sendPasswordResetEmail: jest.fn(),
}));

jest.mock('../../services/refreshTokenService', () => ({
  revokeUserRefreshTokens: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const db = require('../../config/database');
const userIdentityModel = require('../../models/userIdentityModel');
const emailService = require('../../services/emailService');
const refreshTokenService = require('../../services/refreshTokenService');
const passwordResetService = require('../../services/passwordResetService');

describe('passwordResetService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.FRONTEND_URL = 'http://localhost:3000';
  });

  test('returns generic result without emailing unknown addresses', async () => {
    userIdentityModel.findUserByEmail.mockResolvedValue(null);

    const result = await passwordResetService.requestPasswordReset({
      req: { headers: {} },
      email: 'missing@example.com',
    });

    expect(result.sent).toBe(false);
    expect(db.query).not.toHaveBeenCalled();
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  test('stores a hashed reset token and sends a reset email for active users', async () => {
    userIdentityModel.findUserByEmail.mockResolvedValue({
      user_id: 7,
      username: 'derrick',
      email: 'derrick@example.com',
      disabled_at: null,
    });
    db.query.mockResolvedValue([{}]);

    const result = await passwordResetService.requestPasswordReset({
      req: {
        headers: { 'user-agent': 'jest' },
        ip: '127.0.0.1',
      },
      email: 'DERRICK@example.com',
    });

    expect(result.sent).toBe(true);
    expect(result.token).toBeTruthy();
    expect(result.resetLink).toContain('/reset-password/');
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO password_reset_tokens'),
      expect.arrayContaining([
        7,
        expect.stringMatching(/^[a-f0-9]{64}$/),
      ])
    );
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'derrick@example.com',
        username: 'derrick',
        resetLink: result.resetLink,
      })
    );
  });

  test('verifies only valid unused tokens', async () => {
    db.query.mockResolvedValue([[{ token_id: 1 }]]);

    await expect(passwordResetService.verifyResetToken('raw-token')).resolves.toBe(true);

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('password_reset_tokens'),
      [passwordResetService.hashToken('raw-token')]
    );
  });

  test('resets password, marks token used, and revokes refresh sessions', async () => {
    const connection = {
      beginTransaction: jest.fn(),
      query: jest.fn(),
      commit: jest.fn(),
      rollback: jest.fn(),
      release: jest.fn(),
    };
    db.getConnection.mockResolvedValue(connection);
    connection.query
      .mockResolvedValueOnce([[{ token_id: 9, user_id: 7 }]])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{}]);

    await passwordResetService.resetPassword({
      token: 'raw-token',
      password: 'NewPassword123',
    });

    expect(connection.beginTransaction).toHaveBeenCalled();
    expect(connection.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE users'),
      [expect.stringMatching(/^\$2[aby]\$/), 7]
    );
    const passwordHash = connection.query.mock.calls[1][1][0];
    await expect(bcrypt.compare('NewPassword123', passwordHash)).resolves.toBe(true);
    expect(connection.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE password_reset_tokens'),
      [9]
    );
    expect(connection.commit).toHaveBeenCalled();
    expect(refreshTokenService.revokeUserRefreshTokens).toHaveBeenCalledWith(7);
    expect(connection.release).toHaveBeenCalled();
  });

  test('rejects reused or expired reset tokens', async () => {
    const connection = {
      beginTransaction: jest.fn(),
      query: jest.fn().mockResolvedValueOnce([[]]),
      commit: jest.fn(),
      rollback: jest.fn(),
      release: jest.fn(),
    };
    db.getConnection.mockResolvedValue(connection);

    await expect(
      passwordResetService.resetPassword({
        token: 'bad-token',
        password: 'NewPassword123',
      })
    ).rejects.toMatchObject({ errorCode: 'INVALID_TOKEN' });

    expect(connection.rollback).toHaveBeenCalled();
    expect(refreshTokenService.revokeUserRefreshTokens).not.toHaveBeenCalled();
  });
});
