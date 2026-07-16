/**
 * roundService.test.js
 * --------------------
 * Tests for the round service.
 *
 * Test cases:
 *   ✓ getRoundState returns 'reading' during reading phase
 *   ✓ getRoundState returns 'coding' during coding phase
 *   ✓ getRoundState returns 'ended' after time expires
 *   ✓ startNextRound returns null when no more rounds
 *   ✓ endRound handles correct answer (with winner)
 *   ✓ endRound handles timeout (no winner)
 */

const roundService = require('../../services/roundService');
const roundModel = require('../../models/roundModel');
const sessionService = require('../../services/sessionService');
const { createTestRound, createTestSession } = require('../helpers/setup');

jest.mock('../../models/roundModel');
jest.mock('../../services/sessionService');

describe('Round Service', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // Mock timers for setTimeout calls in scheduleRoundPhases
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe('getRoundState', () => {
        test("returns 'reading' when current time is before reading_end_time", () => {
            const round = createTestRound({
                reading_end_time: new Date(Date.now() + 5000), // 5 seconds from now
                end_time: new Date(Date.now() + 60000),
            });

            const state = roundService.getRoundState(round);

            expect(state).toBe('reading');
        });

        test("returns 'coding' when past reading phase but before end", () => {
            const round = createTestRound({
                reading_end_time: new Date(Date.now() - 5000), // 5 seconds ago
                end_time: new Date(Date.now() + 30000),        // 30 seconds from now
            });

            const state = roundService.getRoundState(round);

            expect(state).toBe('coding');
        });

        test("returns 'ended' when past end_time", () => {
            const round = createTestRound({
                reading_end_time: new Date(Date.now() - 55000),
                end_time: new Date(Date.now() - 5000), // 5 seconds ago
            });

            const state = roundService.getRoundState(round);

            expect(state).toBe('ended');
        });
    });

    describe('startNextRound', () => {
        test('returns null when no more rounds available', async () => {
            roundModel.getNextRound.mockResolvedValue(null);

            const result = await roundService.startNextRound(1);

            expect(result).toBeNull();
        });

        test('starts the next round and schedules phases', async () => {
            const nextRound = createTestRound({ round_id: 2, round_number: 2 });
            roundModel.getNextRound.mockResolvedValue(nextRound);
            roundModel.startRound.mockResolvedValue();

            const result = await roundService.startNextRound(1);

            expect(result).toBe(nextRound);
            expect(roundModel.startRound).toHaveBeenCalledWith(2);
        });
    });

    describe('endRound', () => {
        test('handles correct answer - sets winner and updates lives', async () => {
            const round = createTestRound({ round_id: 1, round_number: 1 });
            const session = createTestSession({ player1_id: 1, player2_id: 2 });
            roundModel.getByIdWithLock.mockResolvedValue(round);
            sessionService.getByIdWithLock.mockResolvedValue(session);

            // After deduction, session continues
            sessionService.getByIdWithLock
                .mockResolvedValueOnce(session) // First call
                .mockResolvedValue({ ...session, player1_lives: 3, player2_lives: 2 }); // After update

            roundModel.getNextRound.mockResolvedValue({ round_id: 2 });

            const result = await roundService.endRound(1, 1); // player1 wins

            expect(result).toBeDefined();
            expect(result.winnerId).toBe(1);
            expect(result.outcome).toBe('correct');
            expect(result.player1Lives).toBe(3);
            expect(result.player2Lives).toBe(2);
        });

        test('handles timeout - updates status with no winner', async () => {
            const round = createTestRound({ round_id: 1, round_number: 1 });
            const session = createTestSession({ player1_id: 1, player2_id: 2 });
            roundModel.getByIdWithLock.mockResolvedValue(round);
            roundModel.updateStatus.mockResolvedValue();

            sessionService.getByIdWithLock
                .mockResolvedValueOnce(session)
                .mockResolvedValue({ ...session, player1_lives: 2, player2_lives: 2 });

            roundModel.getNextRound.mockResolvedValue({ round_id: 2 });

            const result = await roundService.endRound(1, null);

            expect(result).toBeDefined();
            expect(result.outcome).toBe('timeout');
            expect(result.player1Lives).toBe(2);
            expect(result.player2Lives).toBe(2);
        });

        test('detects solo mode and handles timeout correctly', async () => {
            const round = createTestRound({ round_id: 1, round_number: 1 });
            const soloSession = createTestSession({ player1_id: 3, player2_id: 3 }); // Same player
            roundModel.getByIdWithLock.mockResolvedValue(round);
            roundModel.updateStatus.mockResolvedValue();

            sessionService.getByIdWithLock
                .mockResolvedValueOnce(soloSession)
                .mockResolvedValue({ ...soloSession, player1_lives: 2, player2_lives: 2 });

            roundModel.getNextRound.mockResolvedValue({ round_id: 2 });

            const result = await roundService.endRound(1, null);

            expect(result.outcome).toBe('timeout_solo');
        });
    });
});