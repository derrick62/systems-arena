/**
 * sessionService.test.js
 * ----------------------
 * Tests for the session service.
 *
 * Test cases:
 *   ✓ Creates session with problems and rounds
 *   ✓ Throws error when no concepts available
 *   ✓ Throws error when no problems available
 *   ✓ Updates lives correctly
 *   ✓ Ends session and updates stats
 *   ✓ Deducts life from specific player
 */

const sessionService = require('../../services/sessionService');
const sessionModel = require('../../models/sessionModel');
const roundModel = require('../../models/roundModel');
const problemService = require('../../services/problemService');
const userIdentityModel = require('../../models/userIdentityModel');
const userProgressSummaryModel = require('../../models/userProgressSummaryModel');
const rewardService = require('../../services/rewardService');
const notificationService = require('../../services/notificationService');
const { createTestSession, createTestUser } = require('../helpers/setup');

// Mock dependencies
jest.mock('../../models/sessionModel');
jest.mock('../../models/roundModel');
jest.mock('../../services/problemService');
jest.mock('../../models/userIdentityModel');
jest.mock('../../models/userProgressSummaryModel');
jest.mock('../../services/rewardService');
jest.mock('../../services/notificationService');

describe('Session Service', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        sessionModel.getActiveSessionsForUsers.mockResolvedValue([]);
        sessionModel.endSession.mockResolvedValue(true);
        rewardService.awardCompetitiveMatch.mockResolvedValue([]);
        rewardService.ACHIEVEMENTS = {
            firstArenaMatch: { id: 'first_arena_match' },
            firstArenaWin: { id: 'first_arena_win' },
        };
        rewardService.awardAchievement.mockResolvedValue(null);
        notificationService.notifyAchievementUnlocked.mockResolvedValue(null);
        notificationService.notifyMatchResult.mockResolvedValue(null);
    });

    describe('createSession', () => {
        test('creates session with problems and starts first round', async () => {
            // Arrange
            const concept = { concept_id: 1, name: 'Arrays' };
            const problems = [
                { problem_id: 1 }, { problem_id: 2 }, { problem_id: 3 },
                { problem_id: 4 }, { problem_id: 5 },
            ];

            problemService.getRandomConcept.mockResolvedValue(concept);
            problemService.getProblemsForMatch.mockResolvedValue(problems);
            sessionModel.getActiveSessionsForUsersWithConnection.mockResolvedValue([]);
            sessionModel.createWithConnection.mockResolvedValue({ session_id: 1 });
            sessionModel.storeSessionProblemsWithConnection.mockResolvedValue();
            sessionModel.createRoundWithConnection.mockResolvedValue({ round_id: 1 });
            sessionModel.getById.mockResolvedValue(createTestSession());

            // Act
            const session = await sessionService.createSession(1, 2);

            // Assert
            expect(sessionModel.getActiveSessionsForUsersWithConnection).toHaveBeenCalledWith(
                expect.any(Object),
                [1, 2],
            );
            expect(sessionModel.createWithConnection).toHaveBeenCalledWith(expect.any(Object), {
                player1_id: 1,
                player2_id: 2,
                concept_id: 1,
            });
            expect(sessionModel.storeSessionProblemsWithConnection).toHaveBeenCalledWith(
                expect.any(Object),
                1,
                problems,
            );
            expect(sessionModel.createRoundWithConnection).toHaveBeenCalledTimes(5); // 5 problems = 5 rounds
            expect(session).toBeDefined();
        });

        test('throws error when no concepts available', async () => {
            problemService.getRandomConcept.mockResolvedValue(null);

            await expect(
                sessionService.createSession(1, 2)
            ).rejects.toThrow('No coding challenges available');
        });

        test('throws error when no problems available', async () => {
            const concept = { concept_id: 1, name: 'Arrays' };
            problemService.getRandomConcept.mockResolvedValue(concept);
            problemService.getProblemsForMatch.mockResolvedValue([]);

            await expect(
                sessionService.createSession(1, 2)
            ).rejects.toThrow('Not enough competition-ready problems');
        });
    });

    describe('updateLives', () => {
        test('decreases player2 life when player1 wins', async () => {
            const session = createTestSession({ player1_id: 1, player2_id: 2 });
            sessionModel.getById.mockResolvedValue(session);

            await sessionService.updateLives(1, 1); // winnerId = player1

            expect(sessionModel.decreasePlayer2Life).toHaveBeenCalledWith(1);
            expect(sessionModel.decreasePlayer1Life).not.toHaveBeenCalled();
        });

        test('decreases player1 life when player2 wins', async () => {
            const session = createTestSession({ player1_id: 1, player2_id: 2 });
            sessionModel.getById.mockResolvedValue(session);

            await sessionService.updateLives(1, 2); // winnerId = player2

            expect(sessionModel.decreasePlayer1Life).toHaveBeenCalledWith(1);
            expect(sessionModel.decreasePlayer2Life).not.toHaveBeenCalled();
        });
    });

    describe('endSession', () => {
        test('marks session as completed and updates both player stats', async () => {
            const session = createTestSession({ player1_id: 1, player2_id: 2 });
            sessionModel.getByIdWithLock.mockResolvedValue(session);
            userIdentityModel.findUserById.mockResolvedValue(createTestUser());
            userProgressSummaryModel.getUserStats.mockResolvedValue([{ elo: 1200 }]);

            await sessionService.endSession(1, 1); // winnerId = player1

            expect(userProgressSummaryModel.updateUserStats).toHaveBeenCalledTimes(2); // Both players
            expect(rewardService.awardCompetitiveMatch).toHaveBeenCalledWith(expect.objectContaining({
                userId: 1,
                sessionId: 1,
                won: true,
            }));
            expect(rewardService.awardCompetitiveMatch).toHaveBeenCalledWith(expect.objectContaining({
                userId: 2,
                sessionId: 1,
                won: false,
            }));
            expect(rewardService.awardAchievement).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: 1,
                    achievementId: 'first_arena_match',
                    sourceType: 'session',
                    sourceId: 1,
                }),
            );
            expect(rewardService.awardAchievement).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: 1,
                    achievementId: 'first_arena_win',
                    sourceType: 'session',
                    sourceId: 1,
                }),
            );
        });

        test('handles draw (no winner)', async () => {
            const session = createTestSession({ player1_id: 1, player2_id: 2 });
            sessionModel.getByIdWithLock.mockResolvedValue(session);
            userIdentityModel.findUserById.mockResolvedValue(createTestUser());
            userProgressSummaryModel.getUserStats.mockResolvedValue([{ elo: 1200 }]);

            await sessionService.endSession(1, null);

            expect(userProgressSummaryModel.updateUserStats).toHaveBeenCalledTimes(2);
        });

        test('skips stats and rewards when the session was already finalized', async () => {
            const session = createTestSession({
                player1_id: 1,
                player2_id: 2,
                status: 'completed',
                winner_id: 1,
                result_finalized_at: new Date('2026-07-10T10:00:00Z'),
            });
            sessionModel.getByIdWithLock.mockResolvedValue(session);

            const result = await sessionService.endSession(1, 2);

            expect(result).toMatchObject({
                sessionId: 1,
                winnerId: 1,
                alreadyFinalized: true,
                rewards: [],
            });
            expect(userProgressSummaryModel.updateUserStats).not.toHaveBeenCalled();
            expect(rewardService.awardCompetitiveMatch).not.toHaveBeenCalled();
            expect(rewardService.awardAchievement).not.toHaveBeenCalled();
        });
    });
});
