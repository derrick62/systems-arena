const db = require('../../config/database');
const rewardService = require('../../services/rewardService');

jest.mock('../../config/database', () => {
  const query = jest.fn();
  return {
    query,
    withTransaction: jest.fn((callback) => callback({ query })),
  };
});

describe('rewardService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.withTransaction.mockImplementation((callback) => callback({ query: db.query }));
  });

  test('records a reward event and increments XP once', async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const reward = await rewardService.addRewardEvent({
      userId: 7,
      eventKey: 'practice_solve:42',
      eventType: 'practice_solve',
      xpAmount: 20,
      pointsAmount: 200,
      sourceType: 'problem',
      sourceId: 42,
      metadata: { difficulty: 'Medium' },
    });

    expect(reward).toMatchObject({
      eventKey: 'practice_solve:42',
      eventType: 'practice_solve',
      xpAmount: 20,
      pointsAmount: 200,
    });
    expect(db.query).toHaveBeenCalledTimes(2);
    expect(db.query.mock.calls[1][0]).toContain('INSERT INTO user_progress_summary');
    expect(db.query.mock.calls[1][1]).toEqual([7, 20]);
  });

  test('does not increment XP when the reward event already exists', async () => {
    db.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

    const reward = await rewardService.addRewardEvent({
      userId: 7,
      eventKey: 'practice_solve:42',
      eventType: 'practice_solve',
      xpAmount: 20,
    });

    expect(reward).toBeNull();
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  test('awards practice solve XP from the problem reward value', async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await rewardService.awardPracticeSolve({
      userId: 3,
      problem: {
        problem_id: 12,
        title: 'Loop Drill',
        difficulty: 'Easy',
        concept_id: 2,
        xp_reward: 10,
        points: 100,
      },
    });

    expect(db.query.mock.calls[0][1]).toEqual([
      3,
      'practice_solve:12',
      'practice_solve',
      10,
      100,
      'problem',
      12,
      JSON.stringify({
        title: 'Loop Drill',
        difficulty: 'Easy',
        conceptId: 2,
      }),
    ]);
  });

  test('awards match completion and win as separate idempotent events', async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const rewards = await rewardService.awardCompetitiveMatch({
      userId: 9,
      sessionId: 44,
      won: true,
    });

    expect(rewards).toHaveLength(2);
    expect(rewards.map((reward) => reward.eventKey)).toEqual([
      'match_completion:44',
      'match_win:44',
    ]);
  });

  test('awards achievement unlocks as idempotent reward events', async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const reward = await rewardService.awardAchievement({
      userId: 5,
      achievementId: rewardService.ACHIEVEMENTS.firstPracticeSolve.id,
      sourceType: 'problem',
      sourceId: 12,
      metadata: { problemId: 12 },
    });

    expect(reward).toMatchObject({
      eventKey: 'achievement:first_practice_solve',
      eventType: 'achievement_unlock',
      xpAmount: 25,
      sourceType: 'problem',
      sourceId: 12,
    });
    expect(db.query.mock.calls[0][1][7]).toBe(JSON.stringify({
      achievementId: 'first_practice_solve',
      title: 'First Clean Solve',
      description: 'Solved your first practice problem and started building real problem-solving momentum.',
      tier: 'starter',
      problemId: 12,
    }));
  });

  test('returns user achievements ordered by unlock time', async () => {
    const unlockedAt = new Date('2026-06-01T10:00:00Z');
    db.query.mockResolvedValueOnce([
      [
        {
          event_id: 10,
          event_key: 'achievement:first_arena_win',
          xp_amount: 75,
          points_amount: 0,
          source_type: 'session',
          source_id: 44,
          metadata: JSON.stringify({
            achievementId: 'first_arena_win',
            title: 'Pressure Solver',
            description: 'Won your first competitive arena match under pressure.',
            tier: 'competitive',
          }),
          created_at: unlockedAt,
        },
      ],
    ]);

    const achievements = await rewardService.getUserAchievements(5);

    expect(db.query.mock.calls[0][0]).toContain('ORDER BY created_at DESC, event_id DESC');
    expect(db.query.mock.calls[0][1]).toEqual([5]);
    expect(achievements).toEqual([
      {
        eventId: 10,
        eventKey: 'achievement:first_arena_win',
        achievementId: 'first_arena_win',
        title: 'Pressure Solver',
        description: 'Won your first competitive arena match under pressure.',
        tier: 'competitive',
        xpAmount: 75,
        pointsAmount: 0,
        sourceType: 'session',
        sourceId: 44,
        unlockedAt,
      },
    ]);
  });
});
