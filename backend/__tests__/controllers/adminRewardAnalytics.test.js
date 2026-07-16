const { mockRequest, mockResponse, mockNext } = require('../helpers/setup');

jest.mock('../../config/database', () => ({
  query: jest.fn(),
}));

jest.mock('../../services/healthService', () => ({
  liveness: jest.fn(),
  readiness: jest.fn(),
}));

const db = require('../../config/database');
const analyticsController = require('../../controllers/admin/analyticsController');

describe('Admin reward analytics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns platform reward economy summaries', async () => {
    const unlockedAt = new Date('2026-06-02T10:00:00Z');
    db.query
      .mockResolvedValueOnce([[
        {
          xp_awarded: 250,
          points_awarded: 100,
          event_count: 5,
          rewarded_users: 2,
          achievement_unlocks: 1,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          event_type: 'practice_solve',
          event_count: 3,
          xp_awarded: 150,
          points_awarded: 100,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          user_id: 7,
          username: 'Ada',
          xp_awarded: 180,
          event_count: 4,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          achievement_id: 'first_practice_solve',
          title: 'First Clean Solve',
          unlock_count: 1,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          event_id: 9,
          user_id: 7,
          username: 'Ada',
          event_key: 'achievement:first_practice_solve',
          event_type: 'achievement_unlock',
          xp_amount: 25,
          points_amount: 0,
          source_type: 'problem',
          source_id: 12,
          metadata: JSON.stringify({ title: 'First Clean Solve' }),
          created_at: unlockedAt,
        },
      ]]);

    const req = mockRequest();
    const res = mockResponse();
    const next = mockNext();

    await analyticsController.getRewardAnalytics(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledTimes(5);
    expect(db.query.mock.calls[1][0]).toContain('GROUP BY event_type');
    expect(db.query.mock.calls[3][0]).toContain('GROUP BY');
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        totals: {
          xpAwarded: 250,
          pointsAwarded: 100,
          eventCount: 5,
          rewardedUsers: 2,
          achievementUnlocks: 1,
        },
        breakdown: [
          {
            eventType: 'practice_solve',
            eventCount: 3,
            xpAwarded: 150,
            pointsAwarded: 100,
          },
        ],
        topEarners: [
          {
            userId: 7,
            username: 'Ada',
            xpAwarded: 180,
            eventCount: 4,
          },
        ],
        achievements: [
          {
            achievementId: 'first_practice_solve',
            title: 'First Clean Solve',
            unlockCount: 1,
          },
        ],
        recentEvents: [
          {
            eventId: 9,
            userId: 7,
            username: 'Ada',
            eventKey: 'achievement:first_practice_solve',
            eventType: 'achievement_unlock',
            xpAmount: 25,
            pointsAmount: 0,
            sourceType: 'problem',
            sourceId: 12,
            metadata: { title: 'First Clean Solve' },
            createdAt: unlockedAt,
          },
        ],
      },
    });
  });
});
