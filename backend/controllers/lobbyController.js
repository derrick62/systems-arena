/**
 * lobbyController.js
 * ------------------
 * Handles lobby-related API endpoints.
 */

const lobbyService = require("../services/lobbyService");
const referenceDataCache = require("../services/referenceDataCache");

/**
 * GET /api/lobby/players
 * Get list of players currently in the lobby
 */
exports.getPlayers = (req, res) => {
  try {
    const players = lobbyService.getLobbyPlayers();

    // Filter out the requesting player
    const otherPlayers = players.filter((p) => p.userId !== req.user?.userId);

    return res.json({
      success: true,
      data: {
        players: otherPlayers,
        total: otherPlayers.length,
      },
    });
  } catch (error) {
    console.error("Error getting lobby players:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to get lobby players",
    });
  }
};

/**
 * GET /api/lobby/stats
 * Get lobby statistics
 */
exports.getStats = (req, res) => {
  try {
    const count = lobbyService.getPlayerCount();

    return res.json({
      success: true,
      data: {
        onlinePlayers: count,
      },
    });
  } catch (error) {
    console.error("Error getting lobby stats:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to get lobby stats",
    });
  }
};

/**
 * GET /api/lobby/concepts
 * Get all concepts with problem counts for the challenge modal.
 */
exports.getConcepts = async (req, res) => {
  try {
    const problemModel = require("../models/problemModel");
    const concepts = await referenceDataCache.getOrSet(
      "lobby:conceptsWithCount",
      () => problemModel.getConceptsWithCount(),
    );
    return res.json({ success: true, data: concepts });
  } catch (error) {
    console.error("Get concepts error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load concepts",
    });
  }
};
