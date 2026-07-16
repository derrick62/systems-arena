import {
  filterLobbyConcepts,
  getChallengeExpiryPercent,
  getLobbyPlayerStats,
  getLobbyStateLabel,
  getPlayerChallengeState,
  getPresenceMeta,
  normalizePresenceStatus,
} from "../../pages/Lobby/utils/lobbyUtils";

describe("lobbyUtils", () => {
  test("normalizes presence status from several backend shapes", () => {
    expect(normalizePresenceStatus({ in_match: true })).toBe("in_match");
    expect(normalizePresenceStatus({ presence_status: "pending" })).toBe(
      "busy",
    );
    expect(normalizePresenceStatus({ availability: "stale" })).toBe("away");
    expect(normalizePresenceStatus({ status: "online" })).toBe("available");
  });

  test("returns presence metadata for known statuses", () => {
    expect(getPresenceMeta("busy")).toMatchObject({
      label: "Busy",
      actionLabel: "Busy",
    });
    expect(getPresenceMeta("in_match")).toMatchObject({
      label: "In match",
      actionLabel: "In Match",
    });
    expect(getPresenceMeta("unknown")).toMatchObject({
      label: "Available",
      actionLabel: "Challenge",
    });
  });

  test("filters concepts by text and playable availability", () => {
    const concepts = [
      { name: "Arrays", description: "Two pointers", problem_count: 2 },
      { name: "Graphs", description: "Traversal", problem_count: 0 },
      { name: "Stacks", description: "Monotonic stack", problem_count: 1 },
    ];

    expect(filterLobbyConcepts(concepts, { conceptSearch: "tra" })).toEqual([
      concepts[1],
    ]);
    expect(filterLobbyConcepts(concepts, { readyOnly: true })).toEqual([
      concepts[0],
      concepts[2],
    ]);
  });

  test("summarizes available and busy player counts", () => {
    const stats = getLobbyPlayerStats([
      { userId: 1, status: "available" },
      { userId: 2, busy: true },
      { userId: 3, in_match: true },
    ]);

    expect(stats).toEqual({ availablePlayers: 1, busyPlayers: 2 });
  });

  test("chooses lobby state label by priority", () => {
    expect(
      getLobbyStateLabel({
        connected: false,
        challenge: { id: 1 },
        challengedPlayer: null,
        players: [{ userId: 1 }],
      }),
    ).toBe("Reconnecting");
    expect(
      getLobbyStateLabel({
        connected: true,
        challenge: null,
        challengedPlayer: { userId: 1 },
        players: [{ userId: 1 }],
      }),
    ).toBe("Waiting for response");
    expect(
      getLobbyStateLabel({
        connected: true,
        challenge: null,
        challengedPlayer: null,
        players: [],
      }),
    ).toBe("Waiting for opponents");
  });

  test("clamps challenge expiry percent", () => {
    expect(
      getChallengeExpiryPercent({
        challengeSecondsLeft: null,
        challengeExpirySeconds: 30,
      }),
    ).toBe(0);
    expect(
      getChallengeExpiryPercent({
        challengeSecondsLeft: 45,
        challengeExpirySeconds: 30,
      }),
    ).toBe(100);
    expect(
      getChallengeExpiryPercent({
        challengeSecondsLeft: 10,
        challengeExpirySeconds: 30,
      }),
    ).toBeCloseTo(33.333, 2);
  });

  test("builds per-player challenge state", () => {
    expect(
      getPlayerChallengeState({
        connected: true,
        challengedPlayer: null,
        player: { userId: 7, username: "Ada", status: "available" },
      }),
    ).toMatchObject({
      canChallenge: true,
      challengeLabel: "Challenge",
      challengeTitle: "Challenge Ada",
      presenceStatus: "available",
    });

    expect(
      getPlayerChallengeState({
        connected: true,
        challengedPlayer: { userId: 7 },
        player: { userId: 7, username: "Ada", status: "available" },
      }),
    ).toMatchObject({
      canChallenge: false,
      challengeLabel: "Waiting...",
      challengeTitle: "Waiting for Ada to respond",
      isWaitingOnPlayer: true,
    });
  });
});
