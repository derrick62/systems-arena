/**
 * authController.test.js
 * ----------------------
 * Tests for the authentication controller.
 */

const bcrypt = require('bcryptjs');
const actualJwt = require('jsonwebtoken');
const { mockRequest, mockResponse, mockNext, createTestUser } = require('../helpers/setup');

// Mock dependencies
jest.mock('../../models/userAdminRoleModel');
jest.mock('../../models/userAccountSecurityModel');
jest.mock('../../models/userIdentityModel');
jest.mock('../../models/userLifecycleModel');
jest.mock('../../models/userAuthStateModel');
jest.mock('../../models/userProfileSettingsModel');
jest.mock('../../models/userProgressSummaryModel');
jest.mock('../../services/loginSecurityService', () => ({
    normalizeIdentifier: jest.fn((value) => String(value || '').trim().toLowerCase()),
    checkLockout: jest.fn(),
    recordFailureAndMaybeLock: jest.fn(),
    recordSuccess: jest.fn(),
}));
jest.mock('../../services/refreshTokenService', () => ({
    REFRESH_TOKEN_COOKIE_NAME: 'livecode_refresh',
    REFRESH_TOKEN_DAYS: 30,
    issueRefreshToken: jest.fn(),
    rotateRefreshToken: jest.fn(),
    revokeToken: jest.fn(),
    revokeUserRefreshTokens: jest.fn(),
}));
jest.mock('../../services/passwordResetService', () => ({
    requestPasswordReset: jest.fn(),
    verifyResetToken: jest.fn(),
    resetPassword: jest.fn(),
}));
jest.mock('../../services/accountSecurityService', () => ({
    changePassword: jest.fn(),
}));
jest.mock('../../services/legalDocumentService', () => ({
    CURRENT_LEGAL_VERSION: '2026-07-05',
    getCurrentDocuments: jest.fn(),
    getRequiredDocuments: jest.fn(),
    recordCurrentAcceptance: jest.fn(),
}));
jest.mock('../../services/notificationService', () => ({
    notifyAdminsAccountDeletionRequest: jest.fn(),
    notifyAdminsSecurityEvent: jest.fn(),
    notifyAdminsUserSelfDeactivated: jest.fn(),
}));
jest.mock('../../services/auditService', () => ({
    recordAdminAction: jest.fn(),
}));
jest.mock('../../services/activityService', () => ({
    beginSession: jest.fn(),
    endOpenSessions: jest.fn(),
    recordEvent: jest.fn(),
    touchUserActivity: jest.fn(),
}));
jest.mock('../../services/rewardService', () => ({
    addRewardEvent: jest.fn(),
    getUserAchievements: jest.fn(),
}));
jest.mock('../../services/emailService', () => ({
    sendVerificationEmail: jest.fn(),
}));
jest.mock('../../services/recommendationService', () => ({
    getUserNextAction: jest.fn(),
}));
jest.mock('../../services/dashboardService', () => ({
    getUserProgressSummary: jest.fn(),
}));

// Mock JWT config - return a deterministic token for tests
jest.mock('../../config/jwt', () => ({
    signToken: jest.fn(() => 'test-token'),
    verifyToken: jest.fn(),
    SECRET_KEY: 'test-secret',
    EXPIRES_IN: '1h',
}));

// Require modules AFTER mocks so the controller picks up the mocked modules
const userAdminRoleModel = require('../../models/userAdminRoleModel');
const userAccountSecurityModel = require('../../models/userAccountSecurityModel');
const userIdentityModel = require('../../models/userIdentityModel');
const userLifecycleModel = require('../../models/userLifecycleModel');
const userAuthStateModel = require('../../models/userAuthStateModel');
const userProfileSettingsModel = require('../../models/userProfileSettingsModel');
const userProgressSummaryModel = require('../../models/userProgressSummaryModel');
const loginSecurityService = require('../../services/loginSecurityService');
const refreshTokenService = require('../../services/refreshTokenService');
const passwordResetService = require('../../services/passwordResetService');
const accountSecurityService = require('../../services/accountSecurityService');
const legalDocumentService = require('../../services/legalDocumentService');
const notificationService = require('../../services/notificationService');
const auditService = require('../../services/auditService');
const activityService = require('../../services/activityService');
const rewardService = require('../../services/rewardService');
const recommendationService = require('../../services/recommendationService');
const dashboardService = require('../../services/dashboardService');
const { AppError } = require('../../middleware/errorHandler');
const jwt = require('../../config/jwt');
const db = require('../../config/database');
const authController = require('../../controllers/authController');

describe('Auth Controller', () => {
    let req, res, next;

    beforeEach(() => {
        req = mockRequest();
        res = mockResponse();
        next = mockNext();
        jest.clearAllMocks();
        jwt.signToken.mockReturnValue('test-token');
        loginSecurityService.normalizeIdentifier.mockImplementation((value) =>
            String(value || '').trim().toLowerCase()
        );
        loginSecurityService.checkLockout.mockResolvedValue(null);
        loginSecurityService.recordFailureAndMaybeLock.mockResolvedValue({
            locked: false,
            failedCount: 1,
        });
        loginSecurityService.recordSuccess.mockResolvedValue(undefined);
        refreshTokenService.issueRefreshToken.mockResolvedValue({
            token: 'refresh-token',
            tokenId: 1,
            familyId: 'family-1',
            expiresAt: new Date(Date.now() + 86400000),
        });
        refreshTokenService.rotateRefreshToken.mockResolvedValue({
            ok: true,
            refreshToken: 'next-refresh-token',
            userId: 1,
        });
        refreshTokenService.revokeToken.mockResolvedValue(undefined);
        refreshTokenService.revokeUserRefreshTokens.mockResolvedValue(undefined);
        activityService.beginSession.mockResolvedValue(1);
        activityService.endOpenSessions.mockResolvedValue(undefined);
        activityService.recordEvent.mockResolvedValue(1);
        activityService.touchUserActivity.mockResolvedValue(undefined);
        passwordResetService.requestPasswordReset.mockResolvedValue({
            sent: true,
            resetLink: 'http://localhost:3000/reset-password/raw-token',
            token: 'raw-token',
        });
        passwordResetService.verifyResetToken.mockResolvedValue(true);
        passwordResetService.resetPassword.mockResolvedValue({ userId: 1 });
        accountSecurityService.changePassword.mockResolvedValue({ userId: 1 });
        userAuthStateModel.bumpAuthVersion.mockResolvedValue(undefined);
        legalDocumentService.recordCurrentAcceptance.mockResolvedValue([
            { documentKey: 'privacy_policy', version: '2026-07-05' },
            { documentKey: 'terms_of_use', version: '2026-07-05' },
        ]);
        notificationService.notifyAdminsAccountDeletionRequest.mockResolvedValue({
            targeted: 1,
            created: 1,
        });
        rewardService.getUserAchievements.mockResolvedValue([]);
        rewardService.addRewardEvent.mockImplementation(async ({ xpAmount = 0 }) => ({ xpAmount }));
        recommendationService.getUserNextAction.mockResolvedValue({
            type: 'general_practice',
            label: 'Continue Practice',
            reason: 'Build a stronger practice signal before your next arena match.',
            target: { conceptId: null, problemId: null },
            route: '/practice',
            priority: 10,
        });
    });

    describe('registerUser', () => {
        const validBody = {
            username: 'newuser',
            email: 'new@test.com',
            password: 'Password123',
            legalAccepted: true,
        };

        test('creates a new user and returns token with 201', async () => {
            req.body = validBody;
            userIdentityModel.findUserByEmail.mockResolvedValue(null);
            userIdentityModel.findUserByUsername.mockResolvedValue(null);
            userIdentityModel.createUser.mockResolvedValue({
                user_id: 1,
                username: 'newuser',
                email: 'new@test.com',
            });

            await authController.registerUser(req, res, next);

            expect(userIdentityModel.createUser).toHaveBeenCalledWith(
                'newuser',
                'new@test.com',
                expect.any(String),
                expect.objectContaining({ query: expect.any(Function) })
            );
            expect(res.status).toHaveBeenCalledWith(201);

            // Check response contains token (any non-empty string)
            const responseData = res.json.mock.calls[0][0];
            expect(responseData.success).toBe(true);
            const token = responseData.token || responseData.data?.token;
            const user = responseData.user || responseData.data?.user;
            expect(token).toBeTruthy();
            expect(typeof token).toBe('string');
            expect(user.username).toBe('newuser');
            expect(refreshTokenService.issueRefreshToken).toHaveBeenCalledWith(
                expect.objectContaining({ req, userId: 1 })
            );
            expect(res.setHeader).toHaveBeenCalledWith(
                'Set-Cookie',
                expect.stringContaining('livecode_refresh=')
            );
            expect(user.email).toBe('new@test.com');
            expect(userAdminRoleModel.promoteToOwner).not.toHaveBeenCalled();
            expect(user.is_admin).toBe(false);
            expect(user.admin_role).toBe('user');
            expect(legalDocumentService.recordCurrentAcceptance).toHaveBeenCalledWith({
                req,
                userId: 1,
                queryRunner: expect.objectContaining({ query: expect.any(Function) }),
            });
            expect(user.terms_accepted).toBe(true);
            expect(user.legal_acceptances).toEqual([
                { document_key: 'privacy_policy', version: '2026-07-05' },
                { document_key: 'terms_of_use', version: '2026-07-05' },
            ]);
        });

        test('refuses owner provisioning through ordinary registration', async () => {
            req.body = {
                ...validBody,
                ownerBootstrapToken: process.env.OWNER_BOOTSTRAP_TOKEN,
            };
            await authController.registerUser(req, res, next);
            expect(userIdentityModel.createUser).not.toHaveBeenCalled();
            expect(next.mock.calls[0][0]).toEqual(expect.objectContaining({
                statusCode: 400,
                errorCode: 'OWNER_BOOTSTRAP_ENDPOINT_REQUIRED',
            }));
        });

        test('does not inspect bootstrap tokens on ordinary registration', async () => {
            req.body = { ...validBody, ownerBootstrapToken: 'invalid' };

            await authController.registerUser(req, res, next);

            expect(userIdentityModel.createUser).not.toHaveBeenCalled();
            expect(next.mock.calls[0][0]).toEqual(
                expect.objectContaining({
                    statusCode: 400,
                    errorCode: 'OWNER_BOOTSTRAP_ENDPOINT_REQUIRED',
                }),
            );
        });

        test('requires legal policy acceptance before creating account', async () => {
            req.body = {
                ...validBody,
                legalAccepted: false,
            };

            await authController.registerUser(req, res, next);

            expect(userIdentityModel.findUserByEmail).not.toHaveBeenCalled();
            expect(userIdentityModel.createUser).not.toHaveBeenCalled();
            expect(legalDocumentService.recordCurrentAcceptance).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(400);
            expect(error.errorCode).toBe('LEGAL_ACCEPTANCE_REQUIRED');
        });

        test('rejects duplicate email with 409', async () => {
            req.body = validBody;
            userIdentityModel.findUserByEmail.mockResolvedValue(createTestUser());

            await authController.registerUser(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(409);
            expect(error.errorCode).toBe('EMAIL_EXISTS');
        });

        test('rejects duplicate username with 409', async () => {
            req.body = validBody;
            userIdentityModel.findUserByEmail.mockResolvedValue(null);
            userIdentityModel.findUserByUsername.mockResolvedValue(createTestUser());

            await authController.registerUser(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(409);
            expect(error.errorCode).toBe('USERNAME_EXISTS');
        });

        test('hashes password with bcrypt before storing', async () => {
            req.body = validBody;
            userIdentityModel.findUserByEmail.mockResolvedValue(null);
            userIdentityModel.findUserByUsername.mockResolvedValue(null);
            userIdentityModel.createUser.mockResolvedValue({
                user_id: 1,
                username: 'newuser',
                email: 'new@test.com',
            });

            await authController.registerUser(req, res, next);

            const hashedPassword = userIdentityModel.createUser.mock.calls[0][2];
            expect(hashedPassword).not.toBe('Password123');
            expect(hashedPassword).toMatch(/^\$2[aby]\$/);
        });
    });

    describe('loginUser', () => {
        const validCredentials = {
            username: 'testuser',
            password: 'Password123',
        };

        test('returns token for valid credentials', async () => {
            req.body = validCredentials;

            const hashedPassword = await bcrypt.hash('Password123', 10);
            userIdentityModel.findUserByUsername.mockResolvedValue({
                ...createTestUser(),
                password: hashedPassword,
            });

            await authController.loginUser(req, res, next);

            const responseData = res.json.mock.calls[0][0];
            expect(responseData.success).toBe(true);
            const token = responseData.token || responseData.data?.token;
            const user = responseData.user || responseData.data?.user;
            expect(token).toBeTruthy();
            expect(typeof token).toBe('string');
            expect(user.username).toBe('testuser');
            expect(loginSecurityService.recordSuccess).toHaveBeenCalledWith(
                expect.objectContaining({
                    req,
                    loginIdentifier: 'testuser',
                    userId: 1,
                })
            );
            expect(refreshTokenService.issueRefreshToken).toHaveBeenCalledWith(
                expect.objectContaining({ req, userId: 1 })
            );
            expect(userProgressSummaryModel.updateStreak).toHaveBeenCalledWith(
                1,
                1,
                expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
            );
            expect(rewardService.addRewardEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: 1,
                    eventType: 'daily_login',
                    xpAmount: 5,
                })
            );
        });

        test('rejects invalid password with 401', async () => {
            req.body = { ...validCredentials, password: 'WrongPassword' };

            const hashedPassword = await bcrypt.hash('Password123', 10);
            userIdentityModel.findUserByUsername.mockResolvedValue({
                ...createTestUser(),
                password: hashedPassword,
            });

            await authController.loginUser(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(401);
            expect(error.errorCode).toBe('INVALID_CREDENTIALS');
            expect(loginSecurityService.recordFailureAndMaybeLock).toHaveBeenCalledWith(
                expect.objectContaining({
                    req,
                    loginIdentifier: 'testuser',
                    userId: 1,
                    reason: 'invalid_password',
                })
            );
        });

        test('rejects non-existent user with 401', async () => {
            req.body = validCredentials;
            userIdentityModel.findUserByUsername.mockResolvedValue(null);

            await authController.loginUser(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(401);
            expect(error.message).toBe('Invalid username/email or password.');
            expect(loginSecurityService.recordFailureAndMaybeLock).toHaveBeenCalledWith(
                expect.objectContaining({
                    req,
                    loginIdentifier: 'testuser',
                    reason: 'unknown_identifier',
                })
            );
        });

        test('handles email login', async () => {
            req.body = { email: 'test@example.com', password: 'Password123' };

            const hashedPassword = await bcrypt.hash('Password123', 10);
            userIdentityModel.findUserByEmail.mockResolvedValue({
                ...createTestUser(),
                password: hashedPassword,
            });

            await authController.loginUser(req, res, next);

            expect(userIdentityModel.findUserByEmail).toHaveBeenCalledWith('test@example.com');
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({ success: true })
            );
        });

        test('rejects temporarily locked login attempts before password checks', async () => {
            req.body = validCredentials;
            loginSecurityService.checkLockout.mockResolvedValue({
                retryAfterSeconds: 600,
                lockedUntil: '2026-05-31 12:15:00',
            });

            await authController.loginUser(req, res, next);

            expect(userIdentityModel.findUserByUsername).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(423);
            expect(error.errorCode).toBe('LOGIN_LOCKED');
            expect(error.details.retry_after_seconds).toBe(600);
        });

        test('locks the account identifier after the failed attempt threshold', async () => {
            req.body = { ...validCredentials, password: 'WrongPassword' };
            const hashedPassword = await bcrypt.hash('Password123', 10);
            userIdentityModel.findUserByUsername.mockResolvedValue({
                ...createTestUser(),
                password: hashedPassword,
            });
            loginSecurityService.recordFailureAndMaybeLock.mockResolvedValue({
                locked: true,
                failedCount: 5,
                retryAfterSeconds: 900,
                lockedUntil: '2026-05-31 12:15:00',
            });

            await authController.loginUser(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(423);
            expect(error.errorCode).toBe('LOGIN_LOCKED');
            expect(error.details.retry_after_seconds).toBe(900);
        });

        test('rotates refresh token, hydrates user via findUserById, and returns a new access token', async () => {
            req.headers.cookie = 'livecode_refresh=old-refresh-token';
            userIdentityModel.findUserById.mockResolvedValue(createTestUser({
                onboarding_completed_at: '2026-06-20 12:00:00',
                terms_accepted_at: '2026-06-20 12:00:00',
            }));

            await authController.refreshSession(req, res, next);

            expect(refreshTokenService.rotateRefreshToken).toHaveBeenCalledWith({
                req,
                token: 'old-refresh-token',
            });
            expect(userIdentityModel.findUserById).toHaveBeenCalledWith(1);
            expect(res.setHeader).toHaveBeenCalledWith(
                'Set-Cookie',
                expect.stringContaining('livecode_refresh=')
            );
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    token: 'test-token',
                    user: expect.objectContaining({
                        user_id: 1,
                        onboarding_complete: true,
                        terms_accepted: true,
                    }),
                })
            );
        });

        test('returns a specific error when refresh session expired from inactivity', async () => {
            req.headers.cookie = 'livecode_refresh=old-refresh-token';
            refreshTokenService.rotateRefreshToken.mockResolvedValue({
                ok: false,
                reason: 'idle_expired',
            });

            await authController.refreshSession(req, res, next);

            expect(res.setHeader).toHaveBeenCalledWith(
                'Set-Cookie',
                expect.stringContaining('livecode_refresh=')
            );
            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(401);
            expect(error.errorCode).toBe('SESSION_IDLE_EXPIRED');
            expect(error.message).toBe('You were signed out due to inactivity. Please log in again.');
        });

        test('revokes refresh token on logout', async () => {
            req.headers.cookie = 'livecode_refresh=old-refresh-token';
            req.user = { userId: 1 };

            await authController.logoutUser(req, res, next);

            expect(refreshTokenService.revokeToken).toHaveBeenCalledWith('old-refresh-token');
            expect(activityService.endOpenSessions).toHaveBeenCalledWith({
                userId: 1,
                endedReason: 'logout',
            });
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({ success: true })
            );
        });

        test('revokes every refresh session on logout all devices', async () => {
            req.user = { userId: 1 };

            await authController.logoutAllDevices(req, res, next);

            expect(refreshTokenService.revokeUserRefreshTokens).toHaveBeenCalledWith(1);
            expect(userAuthStateModel.bumpAuthVersion).toHaveBeenCalledWith(1);
            expect(activityService.recordEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    req,
                    userId: 1,
                    eventType: 'logout_all_devices',
                    context: 'account',
                })
            );
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'All sessions have been signed out.',
            });
        });

        test('self deactivates account and revokes sessions', async () => {
            req.user = { userId: 1 };
            userLifecycleModel.selfDeactivate.mockResolvedValue(undefined);
            userIdentityModel.findUserById.mockResolvedValue(createTestUser());

            await authController.selfDeactivate(req, res, next);

            expect(userLifecycleModel.selfDeactivate).toHaveBeenCalledWith(1);
            expect(refreshTokenService.revokeUserRefreshTokens).toHaveBeenCalledWith(1);
            expect(notificationService.notifyAdminsUserSelfDeactivated).toHaveBeenCalledWith({
                userId: 1,
                username: 'testuser',
                email: 'test@example.com',
            });
            expect(auditService.recordAdminAction).toHaveBeenCalledWith(
                expect.objectContaining({ user: null }),
                expect.objectContaining({ action: 'user.self_deactivate', entityId: 1 })
            );
            expect(activityService.endOpenSessions).toHaveBeenCalledWith({
                userId: 1,
                endedReason: 'self_deactivate',
            });
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Your account has been deactivated.',
            });
        });

        test('records account deletion request and revokes sessions', async () => {
            req.user = { userId: 1 };
            req.body = { reason: 'Please remove my account' };
            userLifecycleModel.requestDeletion.mockResolvedValue(undefined);
            userIdentityModel.findUserById.mockResolvedValue(createTestUser());

            await authController.requestAccountDeletion(req, res, next);

            expect(userLifecycleModel.requestDeletion).toHaveBeenCalledWith(1, 'Please remove my account');
            expect(refreshTokenService.revokeUserRefreshTokens).toHaveBeenCalledWith(1);
            expect(notificationService.notifyAdminsAccountDeletionRequest).toHaveBeenCalledWith({
                userId: 1,
                username: 'testuser',
                email: 'test@example.com',
                reason: 'Please remove my account',
            });
            expect(auditService.recordAdminAction).toHaveBeenCalledWith(
                expect.objectContaining({ user: null }),
                expect.objectContaining({ action: 'user.deletion_request', entityId: 1 })
            );
            expect(activityService.recordEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    req,
                    userId: 1,
                    eventType: 'account_deletion_requested',
                    context: 'account',
                })
            );
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Your account deletion request has been recorded.',
            });
        });
    });

    describe('getUserProgress', () => {
        test('returns user stats with match history', async () => {
            req.user = { userId: 1 };

            dashboardService.getUserProgressSummary.mockResolvedValue({
                totalMatches: 5,
                wins: 3,
                losses: 2,
                matchHistory: [],
                nextAction: {
                    type: 'general_practice',
                    route: '/practice',
                },
                practice: {
                    solved: 0,
                    attempted: 0,
                },
            });

            await authController.getUserProgress(req, res, next);

            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        totalMatches: 5,
                        wins: 3,
                        losses: 2,
                        nextAction: expect.objectContaining({
                            type: 'general_practice',
                            route: '/practice',
                        }),
                        practice: expect.objectContaining({
                            solved: 0,
                            attempted: 0,
                        }),
                    }),
                })
            );
        });

        test('returns 401 when no user in request', async () => {
            req.user = null;

            await authController.getUserProgress(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(401);
            expect(error.errorCode).toBe('AUTH_REQUIRED');
        });

        test('returns 404 when user not found', async () => {
            req.user = { userId: 999 };
            dashboardService.getUserProgressSummary.mockResolvedValue(null);

            await authController.getUserProgress(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(404);
        });
    });

    describe('acknowledgeOnboarding', () => {
        test('stores onboarding and terms acknowledgement for authenticated users', async () => {
            req.user = { userId: 1 };
            req.body = {
                onboardingCompleted: true,
                termsAccepted: true,
            };
            userProfileSettingsModel.acknowledgeOnboarding.mockResolvedValue(createTestUser({
                onboarding_completed_at: '2026-06-20 12:00:00',
                terms_accepted_at: '2026-06-20 12:00:00',
            }));

            await authController.acknowledgeOnboarding(req, res, next);

            expect(userProfileSettingsModel.acknowledgeOnboarding).toHaveBeenCalledWith(1, {
                onboardingCompleted: true,
                termsAccepted: true,
            });
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    user: expect.objectContaining({
                        onboarding_complete: true,
                        terms_accepted: true,
                    }),
                })
            );
        });

        test('requires terms acknowledgement', async () => {
            req.user = { userId: 1 };
            req.body = { termsAccepted: false };

            await authController.acknowledgeOnboarding(req, res, next);

            expect(userProfileSettingsModel.acknowledgeOnboarding).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(400);
            expect(error.errorCode).toBe('TERMS_REQUIRED');
        });
    });

    describe('password reset', () => {
        test('requests a reset link with a generic response', async () => {
            req.body = { email: 'test@example.com' };

            await authController.forgotPassword(req, res, next);

            expect(passwordResetService.requestPasswordReset).toHaveBeenCalledWith({
                req,
                email: 'test@example.com',
            });
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    message: 'If that email exists, a reset link has been sent.',
                })
            );
        });

        test('keeps forgot-password response generic on delivery failure', async () => {
            req.body = { email: 'test@example.com' };
            passwordResetService.requestPasswordReset.mockRejectedValue(
                new Error('email provider unavailable')
            );

            await authController.forgotPassword(req, res, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'If that email exists, a reset link has been sent.',
            });
        });

        test('verifies reset token validity', async () => {
            req.params = { token: 'raw-token' };
            passwordResetService.verifyResetToken.mockResolvedValue(true);

            await authController.verifyResetToken(req, res, next);

            expect(passwordResetService.verifyResetToken).toHaveBeenCalledWith('raw-token');
            expect(res.json).toHaveBeenCalledWith({ success: true, valid: true });
        });

        test('resets a password using the reset service', async () => {
            req.body = { token: 'raw-token', password: 'NewPassword123' };

            await authController.resetPassword(req, res, next);

            expect(passwordResetService.resetPassword).toHaveBeenCalledWith({
                token: 'raw-token',
                password: 'NewPassword123',
            });
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    message: 'Password reset successfully. You can now log in.',
                })
            );
        });
    });

    describe('changePassword', () => {
        test('changes password for authenticated user and clears refresh cookie', async () => {
            req.user = { userId: 1 };
            req.body = {
                currentPassword: 'OldPassword123',
                newPassword: 'NewPassword123',
            };

            await authController.changePassword(req, res, next);

            expect(accountSecurityService.changePassword).toHaveBeenCalledWith({
                userId: 1,
                currentPassword: 'OldPassword123',
                newPassword: 'NewPassword123',
            });
            expect(res.setHeader).toHaveBeenCalledWith(
                'Set-Cookie',
                expect.stringContaining('livecode_refresh=')
            );
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Password changed successfully. Please log in again.',
            });
        });

        test('passes service errors to error handler', async () => {
            req.user = { userId: 1 };
            req.body = {
                currentPassword: 'bad',
                newPassword: 'NewPassword123',
            };
            const error = new AppError(
                'Current password is incorrect.',
                401,
                'INVALID_CURRENT_PASSWORD'
            );
            accountSecurityService.changePassword.mockRejectedValue(error);

            await authController.changePassword(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });

    describe('email verification', () => {
        test('verifies a valid email token', async () => {
            req.body = { token: 'verify-token' };
            userAccountSecurityModel.verifyEmailByToken.mockResolvedValue({
                user_id: 1,
                username: 'testuser',
            });

            await authController.verifyEmail(req, res, next);

            expect(userAccountSecurityModel.verifyEmailByToken).toHaveBeenCalledWith('verify-token');
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Email verified successfully!',
            });
        });

        test('rejects missing email verification token', async () => {
            req.body = {};

            await authController.verifyEmail(req, res, next);

            expect(userAccountSecurityModel.verifyEmailByToken).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(400);
            expect(error.errorCode).toBe('VALIDATION_ERROR');
        });

        test('rejects invalid or expired email verification token', async () => {
            req.body = { token: 'expired-token' };
            userAccountSecurityModel.verifyEmailByToken.mockResolvedValue(null);

            await authController.verifyEmail(req, res, next);

            expect(next).toHaveBeenCalled();
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(400);
            expect(error.errorCode).toBe('INVALID_TOKEN');
        });

        test('resends verification for unverified users', async () => {
            req.user = { userId: 1 };
            userAccountSecurityModel.createVerificationToken.mockResolvedValue({
                email: 'test@example.com',
                username: 'testuser',
                token: 'next-token',
            });

            await authController.resendVerification(req, res, next);

            expect(userAccountSecurityModel.createVerificationToken).toHaveBeenCalledWith(1);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Verification email sent.',
            });
        });

        test('does not resend verification for already verified users', async () => {
            req.user = { userId: 1 };
            const error = new Error('Email is already verified');
            error.errorCode = 'ALREADY_VERIFIED';
            userAccountSecurityModel.createVerificationToken.mockRejectedValue(error);

            await authController.resendVerification(req, res, next);

            expect(next).toHaveBeenCalled();
            const appError = next.mock.calls[0][0];
            expect(appError.statusCode).toBe(400);
            expect(appError.errorCode).toBe('ALREADY_VERIFIED');
        });
    });
});
