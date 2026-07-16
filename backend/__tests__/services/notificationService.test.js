jest.mock("../../models/notificationModel", () => ({
  create: jest.fn(),
  getUnreadCount: jest.fn(),
  getPreferences: jest.fn(),
  getUsersForAudience: jest.fn(),
}));

const notificationModel = require("../../models/notificationModel");
const notificationService = require("../../services/notificationService");

describe("notificationService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    notificationService.setIO(null);
  });

  test("creates a notification and emits unread count to the user room", async () => {
    const emit = jest.fn();
    const io = {
      to: jest.fn(() => ({ emit })),
    };
    const notification = {
      notificationId: 10,
      userId: 7,
      type: "match_result",
      title: "You won the match",
    };

    notificationModel.create.mockResolvedValue(notification);
    notificationModel.getUnreadCount.mockResolvedValue(3);
    notificationModel.getPreferences.mockResolvedValue({ match: true });
    notificationService.setIO(io);

    const created = await notificationService.createNotification({
      userId: 7,
      eventKey: "match_result:44:7",
      type: "match_result",
      title: "You won the match",
    });

    expect(created).toBe(notification);
    expect(notificationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 7,
        eventKey: "match_result:44:7",
        type: "match_result",
        title: "You won the match",
      }),
    );
    expect(io.to).toHaveBeenCalledWith("user:7");
    expect(emit).toHaveBeenCalledWith("notification:new", {
      notification,
      unreadCount: 3,
    });
  });

  test("safe creation swallows notification failures", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    notificationModel.create.mockRejectedValue(new Error("db unavailable"));
    notificationModel.getPreferences.mockResolvedValue({ match: true });

    await expect(
      notificationService.createNotificationSafe({
        userId: 7,
        type: "match_result",
        title: "Match ready",
      }),
    ).resolves.toBeNull();

    errorSpy.mockRestore();
  });

  test("match result notification summarizes user-specific XP", async () => {
    notificationModel.create.mockResolvedValue({
      notificationId: 11,
      userId: 7,
      type: "match_result",
      title: "You won the match",
    });
    notificationModel.getPreferences.mockResolvedValue({ match: true });

    await notificationService.notifyMatchResult({
      userId: 7,
      sessionId: 44,
      result: "Won",
      opponentName: "Grace",
      rewards: [
        { userId: 7, xpAmount: 15 },
        { userId: 7, xpAmount: 50 },
        { userId: 8, xpAmount: 15 },
      ],
    });

    expect(notificationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 7,
        eventKey: "match_result:44:7",
        type: "match_result",
        title: "You won the match",
        message: "Against Grace. +65 XP earned.",
        actionUrl: "/match-result/44",
        metadata: expect.objectContaining({ rewardXp: 65 }),
      }),
    );
  });

  test("skips match-result notifications disabled by user preference", async () => {
    notificationModel.getPreferences.mockResolvedValue({ match: false });

    await expect(
      notificationService.notifyMatchResult({
        userId: 7,
        opponentName: "Grace",
        sessionId: 44,
        result: "Won",
      }),
    ).resolves.toBeNull();

    expect(notificationModel.create).not.toHaveBeenCalled();
  });

  test("concept completion is toast-only and does not create an inbox notification", async () => {
    const emit = jest.fn();
    const io = {
      to: jest.fn(() => ({ emit })),
    };
    notificationService.setIO(io);

    await notificationService.notifyConceptCompleted({
      userId: 7,
      conceptId: 12,
      reward: { xpAmount: 20 },
    });

    expect(notificationModel.create).not.toHaveBeenCalled();
    expect(io.to).toHaveBeenCalledWith("user:7");
    expect(emit).toHaveBeenCalledWith(
      "notification:toast",
      expect.objectContaining({
        type: "success",
        title: "Concept completed",
        message: "You completed a concept and earned +20 XP.",
        actionUrl: "/practice",
        metadata: expect.objectContaining({ conceptId: 12 }),
      }),
    );
  });
});
