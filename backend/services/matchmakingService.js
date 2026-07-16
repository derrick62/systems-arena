/**
 * matchmakingService.js
 * ---------------------
 * Handles match creation for competitive and solo modes.
 *
 * Match integrity is enforced by sessionService.createSession, which performs
 * DB-backed active-session checks inside a transaction. The lobby service only
 * reflects realtime presence and should not be the final source of truth.
 */

const sessionService = require("./sessionService");
const lobbyService = require("./lobbyService");

const createMatchError = (message, status, errorCode) =>
  Object.assign(new Error(message), { status, errorCode });

// ==============================
// Match Creation
// ==============================

const createCompetitiveMatch = async (player1Id, player2Id, conceptId = null) => {
  const p1 = Number(player1Id);
  const p2 = Number(player2Id);

  if (!p1 || !p2) {
    throw createMatchError("Both players are required to create a match.", 400, "MISSING_PLAYERS");
  }

  if (p1 === p2) {
    throw createMatchError("Competitive matches require two different players.", 400, "SELF_MATCH_NOT_ALLOWED");
  }

  const session = await sessionService.createSession(p1, p2, conceptId);

  // Only remove players from the lobby after the session exists. If session
  // creation fails, socketHandler can release the pending challenge cleanly.
  lobbyService.markPlayersInMatch([p1, p2], session.session_id);
  lobbyService.removeFromLobby(p1);
  lobbyService.removeFromLobby(p2);

  console.log(`⚔️ Competitive match created: Player ${p1} vs Player ${p2}`);

  return { matched: true, session, mode: "competitive" };
};

const createSoloMatch = async (playerId, conceptId = null) => {
  const id = Number(playerId);
  if (!id) {
    throw createMatchError("Player is required to create a solo match.", 400, "MISSING_PLAYER");
  }

  const session = await sessionService.createSession(id, id, conceptId);

  lobbyService.markPlayersInMatch([id], session.session_id);
  lobbyService.removeFromLobby(id);

  console.log(`🧘 Solo match created for Player ${id}`);

  return { matched: true, session, mode: "solo", solo: true };
};

// ==============================
// Exports
// ==============================
module.exports = {
  createCompetitiveMatch,
  createSoloMatch,
};
