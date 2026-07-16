export const normalizeRewardEvents = (events = [], userId = null) => {
  const normalizedUserId = userId == null ? null : Number(userId);

  return (Array.isArray(events) ? events : [])
    .filter((event) => {
      if (!event) return false;
      if (normalizedUserId == null || event.userId == null) return true;
      return Number(event.userId) === normalizedUserId;
    })
    .map((event) => ({
      ...event,
      xpAmount: Number(event.xpAmount || 0),
      pointsAmount: Number(event.pointsAmount || 0),
      metadata: event.metadata || {},
    }));
};

export const summarizeRewards = (events = [], userId = null) => {
  const rewards = normalizeRewardEvents(events, userId);
  const achievements = rewards.filter(
    (event) => event.eventType === "achievement_unlock",
  );

  return {
    rewards,
    achievements,
    totalXp: rewards.reduce((sum, event) => sum + event.xpAmount, 0),
    totalPoints: rewards.reduce((sum, event) => sum + event.pointsAmount, 0),
    hasRewards: rewards.length > 0,
  };
};
