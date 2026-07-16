/**
 * accountSecurityService.test.js
 * ------------------------------
 * Tests authenticated password changes.
 */

jest.mock('../../config/database', () => ({
  query: jest.fn(),
}));

jest.mock('../../services/refreshTokenService', () => ({
  revokeUserRefreshTokens: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const db = require('../../config/database');
const refreshTokenService = require('../../services/refreshTokenService');
const accountSecurityService = require('../../services/accountSecurityService');

describe('accountSecurityService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('changes password and revokes refresh sessions', async () => {
    const currentHash = await bcrypt.hash('OldPassword123', 10);
    db.query
      .mockResolvedValueOnce([[{
        user_id: 1,
        password: currentHash,
        disabled_at: null,
      }]])
      .mockResolvedValueOnce([{}]);

    await accountSecurityService.changePassword({
      userId: 1,
      currentPassword: 'OldPassword123',
      newPassword: 'NewPassword123',
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE users'),
      [expect.stringMatching(/^\$2[aby]\$/), 1]
    );
    const nextHash = db.query.mock.calls[1][1][0];
    await expect(bcrypt.compare('NewPassword123', nextHash)).resolves.toBe(true);
    expect(refreshTokenService.revokeUserRefreshTokens).toHaveBeenCalledWith(1);
  });

  test('rejects incorrect current password', async () => {
    const currentHash = await bcrypt.hash('OldPassword123', 10);
    db.query.mockResolvedValueOnce([[{
      user_id: 1,
      password: currentHash,
      disabled_at: null,
    }]]);

    await expect(
      accountSecurityService.changePassword({
        userId: 1,
        currentPassword: 'WrongPassword123',
        newPassword: 'NewPassword123',
      })
    ).rejects.toMatchObject({ errorCode: 'INVALID_CURRENT_PASSWORD' });

    expect(refreshTokenService.revokeUserRefreshTokens).not.toHaveBeenCalled();
  });

  test('rejects reusing the current password', async () => {
    const currentHash = await bcrypt.hash('OldPassword123', 10);
    db.query.mockResolvedValueOnce([[{
      user_id: 1,
      password: currentHash,
      disabled_at: null,
    }]]);

    await expect(
      accountSecurityService.changePassword({
        userId: 1,
        currentPassword: 'OldPassword123',
        newPassword: 'OldPassword123',
      })
    ).rejects.toMatchObject({ errorCode: 'PASSWORD_REUSE' });
  });

  test('rejects weak new passwords', async () => {
    await expect(
      accountSecurityService.changePassword({
        userId: 1,
        currentPassword: 'OldPassword123',
        newPassword: 'weakpass',
      })
    ).rejects.toMatchObject({ errorCode: 'VALIDATION_ERROR' });

    expect(db.query).not.toHaveBeenCalled();
  });
});
