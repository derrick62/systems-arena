/**
 * lobbyService.js
 * ---------------
 * Owns in-memory lobby presence and challenge state.
 *
 * Production notes:
 * - Presence is tracked at user level, not just socket level, so multiple tabs
 *   do not create multiple challengeable players.
 * - A player is challengeable only when they are lobby-present, available, not
 *   in a match, and not locked by an active challenge.
 * - Challenge state is authoritative in this service. The frontend can display
 *   state, but cannot enforce integrity.
 * - This is still in-memory. For multi-instance production, replace these maps
 *   with Redis keys/sets using the same state model.
 */

const crypto = require("crypto");

const playerPool = new Map(); // userId -> PlayerInfo
const socketToUser = new Map(); // socketId -> userId
const activeChallenges = new Map(); // challengeId -> ChallengeInfo

const CHALLENGE_EXPIRY_MS = 30000;
const PLAYER_STATUS = {
  AVAILABLE: "available",
  BUSY: "busy",
  IN_MATCH: "in_match",
};

const normalizeUserId = (userId) => {
  const id = Number(userId);
  return Number.isFinite(id) ? id : userId;
};

const now = () => Date.now();

const getOrCreatePlayer = (userId, username = "Player") => {
  const id = normalizeUserId(userId);
  const existing = playerPool.get(id);
  if (existing) return existing;

  const player = {
    userId: id,
    username,
    socketIds: new Set(),
    lobbySocketIds: new Set(),
    socketId: null,
    status: PLAYER_STATUS.AVAILABLE,
    activeChallengeId: null,
    activeMatchId: null,
    joinedAt: now(),
    lastSeenAt: now(),
  };

  playerPool.set(id, player);
  return player;
};

const serializePlayer = (player) => ({
  userId: player.userId,
  username: player.username,
  socketId: player.socketId,
  socketIds: Array.from(player.socketIds || []),
  status: player.status || PLAYER_STATUS.AVAILABLE,
  availability: player.status || PLAYER_STATUS.AVAILABLE,
  presenceStatus: player.status || PLAYER_STATUS.AVAILABLE,
  activeChallengeId: player.activeChallengeId || null,
  activeMatchId: player.activeMatchId || null,
  hasPendingChallenge: Boolean(player.activeChallengeId),
  joinedAt: player.joinedAt,
  lastSeenAt: player.lastSeenAt,
});

const releasePlayerFromChallengeIfOwned = (player, challengeId, releasePlayers = true) => {
  if (!player) return;
  if (player.activeChallengeId === challengeId) {
    player.activeChallengeId = null;
  }

  if (
    releasePlayers &&
    player.status === PLAYER_STATUS.BUSY &&
    !player.activeChallengeId &&
    !player.activeMatchId &&
    player.lobbySocketIds.size > 0
  ) {
    player.status = PLAYER_STATUS.AVAILABLE;
  }
};

const clearChallengeTimer = (challenge) => {
  if (challenge?.timer) clearTimeout(challenge.timer);
};

const resolveChallenge = (challengeId, status = "resolved", options = {}) => {
  const { releasePlayers = true } = options;
  const challenge = activeChallenges.get(challengeId);
  if (!challenge) return null;

  clearChallengeTimer(challenge);
  activeChallenges.delete(challengeId);
  challenge.status = status;
  challenge.resolvedAt = now();

  const fromPlayer = playerPool.get(challenge.fromUserId);
  const toPlayer = playerPool.get(challenge.toUserId);

  releasePlayerFromChallengeIfOwned(fromPlayer, challenge.challengeId, releasePlayers);
  releasePlayerFromChallengeIfOwned(toPlayer, challenge.challengeId, releasePlayers);

  return challenge;
};

const expireChallenge = (challengeId) => resolveChallenge(challengeId, "expired", { releasePlayers: true });

const pruneExpiredChallenges = () => {
  for (const [challengeId, challenge] of activeChallenges) {
    if (challenge.status === "pending" && now() >= challenge.expiresAt) {
      expireChallenge(challengeId);
    }
  }
};

const addToLobby = (userId, username, socketId, options = {}) => {
  if (!userId || !username || !socketId) {
    console.warn("⚠️ addToLobby called with missing arguments:", {
      userId,
      username,
      socketId,
    });
    return null;
  }

  const id = normalizeUserId(userId);
  const player = getOrCreatePlayer(id, username);

  player.username = username || player.username;
  player.socketIds.add(socketId);
  player.lobbySocketIds.add(socketId);
  player.socketId = socketId;
  player.lastSeenAt = now();
  player.joinedAt = player.joinedAt || now();
  socketToUser.set(socketId, id);

  if (options.activeMatchId) {
    player.activeMatchId = options.activeMatchId;
    player.status = PLAYER_STATUS.IN_MATCH;
  } else if (options.status) {
    player.status = options.status;
  } else if (!player.activeChallengeId && !player.activeMatchId) {
    player.status = PLAYER_STATUS.AVAILABLE;
  }

  console.log(`👤 ${player.username} joined lobby (${player.status}). Total players: ${playerPool.size}`);
  return serializePlayer(player);
};

const touchPlayer = (userId) => {
  const player = playerPool.get(normalizeUserId(userId));
  if (!player) return false;
  player.lastSeenAt = now();
  return true;
};

const touchSocket = (socketId) => {
  const userId = socketToUser.get(socketId);
  if (!userId) return false;
  return touchPlayer(userId);
};

const removeFromLobby = (userId, socketId = null) => {
  const id = normalizeUserId(userId);
  const player = playerPool.get(id);
  if (!player) return false;

  if (socketId) {
    player.lobbySocketIds.delete(socketId);
    player.socketIds.delete(socketId);
    socketToUser.delete(socketId);
  } else {
    for (const sid of player.socketIds) socketToUser.delete(sid);
    player.lobbySocketIds.clear();
    player.socketIds.clear();
  }

  if (player.lobbySocketIds.size > 0) {
    player.socketId = Array.from(player.lobbySocketIds).at(-1) || player.socketId;
    player.lastSeenAt = now();
    return true;
  }

  cancelPlayerChallenges(id);
  playerPool.delete(id);
  console.log(`👋 ${player.username} left lobby. Total players: ${playerPool.size}`);
  return true;
};

const setPlayerStatus = (userId, status, metadata = {}) => {
  const player = playerPool.get(normalizeUserId(userId));
  if (!player) return false;

  player.status = status;
  player.lastSeenAt = now();

  if (metadata.activeMatchId !== undefined) player.activeMatchId = metadata.activeMatchId;
  if (status !== PLAYER_STATUS.IN_MATCH && metadata.clearMatch) player.activeMatchId = null;

  console.log(`📊 Player ${player.username} status: ${status}`);
  return true;
};

const markPlayersInMatch = (userIds, sessionId = null) => {
  for (const userId of userIds) {
    setPlayerStatus(userId, PLAYER_STATUS.IN_MATCH, { activeMatchId: sessionId });
  }
};

const isInLobby = (userId) => {
  const player = playerPool.get(normalizeUserId(userId));
  return Boolean(player && player.lobbySocketIds.size > 0);
};

const getPlayerStatus = (userId) => {
  const player = playerPool.get(normalizeUserId(userId));
  return player ? player.status : null;
};

const hasActiveChallenge = (userId) => {
  pruneExpiredChallenges();
  const id = normalizeUserId(userId);
  for (const challenge of activeChallenges.values()) {
    if (challenge.status !== "pending") continue;
    if (challenge.fromUserId === id || challenge.toUserId === id) return true;
  }
  return false;
};

const isPlayerAvailable = (userId) => {
  pruneExpiredChallenges();
  const player = playerPool.get(normalizeUserId(userId));
  return Boolean(
    player &&
      player.status === PLAYER_STATUS.AVAILABLE &&
      player.lobbySocketIds.size > 0 &&
      !player.activeMatchId &&
      !player.activeChallengeId &&
      !hasActiveChallenge(player.userId),
  );
};

const findChallengeBetween = (player1Id, player2Id) => {
  pruneExpiredChallenges();
  const p1 = normalizeUserId(player1Id);
  const p2 = normalizeUserId(player2Id);

  for (const challenge of activeChallenges.values()) {
    if (challenge.status !== "pending") continue;
    const direct = challenge.fromUserId === p1 && challenge.toUserId === p2;
    const reverse = challenge.fromUserId === p2 && challenge.toUserId === p1;
    if (direct || reverse) return challenge;
  }
  return null;
};

const createChallenge = (fromUserId, toUserId, details = {}, onExpire = null) => {
  pruneExpiredChallenges();

  const fromId = normalizeUserId(fromUserId);
  const toId = normalizeUserId(toUserId);

  if (fromId === toId) {
    throw Object.assign(new Error("You cannot challenge yourself."), {
      code: "SELF_CHALLENGE",
    });
  }
  if (!isPlayerAvailable(fromId)) {
    throw Object.assign(new Error("You are not available to send a challenge right now."), {
      code: "CHALLENGER_NOT_AVAILABLE",
    });
  }
  if (!isPlayerAvailable(toId)) {
    throw Object.assign(new Error("This player is not available for challenges right now."), {
      code: "TARGET_NOT_AVAILABLE",
    });
  }
  if (findChallengeBetween(fromId, toId)) {
    throw Object.assign(new Error("A challenge already exists between you and this player."), {
      code: "CHALLENGE_EXISTS",
    });
  }

  const challengeId = `ch_${Date.now()}_${fromId}_${toId}_${crypto.randomBytes(4).toString("hex")}`;
  const expiresAt = now() + CHALLENGE_EXPIRY_MS;

  const challenge = {
    challengeId,
    fromUserId: fromId,
    toUserId: toId,
    details,
    status: "pending",
    createdAt: now(),
    expiresAt,
    timer: null,
  };

  challenge.timer = setTimeout(() => {
    const current = activeChallenges.get(challengeId);
    if (!current || current.status !== "pending") return;
    if (onExpire) onExpire(challengeId);
    else expireChallenge(challengeId);
  }, CHALLENGE_EXPIRY_MS);

  activeChallenges.set(challengeId, challenge);

  const fromPlayer = playerPool.get(fromId);
  const toPlayer = playerPool.get(toId);

  if (fromPlayer) {
    fromPlayer.status = PLAYER_STATUS.BUSY;
    fromPlayer.activeChallengeId = challengeId;
  }
  if (toPlayer) {
    toPlayer.status = PLAYER_STATUS.BUSY;
    toPlayer.activeChallengeId = challengeId;
  }

  console.log(`⚔️ Challenge created: ${fromId} → ${toId} (${challengeId})`);
  return challengeId;
};

const getChallenge = (challengeId) => {
  const challenge = activeChallenges.get(challengeId);
  if (!challenge || challenge.status !== "pending") return null;
  if (now() >= challenge.expiresAt) {
    expireChallenge(challengeId);
    return null;
  }
  return challenge;
};

const cancelPlayerChallenges = (userId) => {
  const id = normalizeUserId(userId);
  const cancelled = [];

  for (const challenge of Array.from(activeChallenges.values())) {
    if (challenge.fromUserId === id || challenge.toUserId === id) {
      const resolved = resolveChallenge(challenge.challengeId, "cancelled", {
        releasePlayers: true,
      });
      if (resolved) cancelled.push(resolved);
    }
  }
  return cancelled;
};

const getLobbyPlayers = () => {
  pruneExpiredChallenges();
  return Array.from(playerPool.values())
    .filter((player) => player.lobbySocketIds.size > 0)
    .map(serializePlayer);
};

const getPlayerByUserId = (userId) => {
  const player = playerPool.get(normalizeUserId(userId));
  return player ? serializePlayer(player) : null;
};

const getInternalPlayerByUserId = (userId) => playerPool.get(normalizeUserId(userId)) || null;

const getPlayerBySocketId = (socketId) => {
  const userId = socketToUser.get(socketId);
  if (!userId) return null;
  return getPlayerByUserId(userId);
};

const getPlayerCount = () => getLobbyPlayers().length;

const getLobbySocketIds = (userId) => {
  const player = playerPool.get(normalizeUserId(userId));
  return player ? Array.from(player.lobbySocketIds) : [];
};

const clearLobby = () => {
  const count = playerPool.size;
  for (const challenge of activeChallenges.values()) clearChallengeTimer(challenge);
  playerPool.clear();
  socketToUser.clear();
  activeChallenges.clear();
  console.log(`🧹 Lobby cleared. ${count} players removed.`);
};

module.exports = {
  PLAYER_STATUS,
  CHALLENGE_EXPIRY_MS,
  addToLobby,
  removeFromLobby,
  touchPlayer,
  touchSocket,
  getLobbyPlayers,
  getPlayerByUserId,
  getInternalPlayerByUserId,
  getPlayerBySocketId,
  getLobbySocketIds,
  getPlayerCount,
  isInLobby,
  clearLobby,
  setPlayerStatus,
  markPlayersInMatch,
  isPlayerAvailable,
  getPlayerStatus,
  createChallenge,
  getChallenge,
  findChallengeBetween,
  hasActiveChallenge,
  resolveChallenge,
  expireChallenge,
  cancelPlayerChallenges,
};
