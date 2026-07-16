const logger = require("../../config/logger");
const settingsModel = require("../../models/settingsModel");
const referenceDataCache = require("../../services/referenceDataCache");
const { AppError } = require("../../middleware/errorHandler");
const {
  assertPermission,
  recordAudit,
} = require("./adminControllerUtils");

const getSettings = async (req, res, next) => {
  try {
    const rows = await settingsModel.getAdminRows();
    return res.json({ success: true, data: rows });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch admin settings");
    return next(new AppError("Failed to fetch settings", 500, "SETTINGS_FAILED"));
  }
};

const updateSettings = async (req, res, next) => {
  try {
    assertPermission(req, "manage_settings");
    const settings = req.body;

    if (!settings || Object.keys(settings).length === 0) {
      throw new AppError("No settings provided", 400, "VALIDATION_ERROR");
    }

    const numericKeys = [
      "round_duration",
      "reading_duration",
      "lives_per_player",
      "rounds_per_match",
      "practice_problem_count_per_concept",
    ];
    for (const key of numericKeys) {
      if (settings[key] !== undefined) {
        const val = parseInt(settings[key], 10);
        if (isNaN(val) || val < 1 || val > 600) {
          throw new AppError(`${key} must be between 1 and 600`, 400, "VALIDATION_ERROR");
        }
      }
    }

    for (const [key, value] of Object.entries(settings)) {
      if (/^level_\d+_(base_time|reading_pct)$/.test(key)) {
        const val = parseInt(value, 10);
        const isReadingPct = key.endsWith("_reading_pct");
        const min = isReadingPct ? 5 : 10;
        const max = isReadingPct ? 30 : 600;
        if (isNaN(val) || val < min || val > max) {
          throw new AppError(`${key} must be between ${min} and ${max}`, 400, "VALIDATION_ERROR");
        }
      }
    }

    if (
      settings.practice_selection_mode !== undefined &&
      settings.practice_selection_mode !== "ordered_progression"
    ) {
      throw new AppError("practice_selection_mode is not supported", 400, "VALIDATION_ERROR");
    }

    if (
      settings.arena_selection_mode !== undefined &&
      settings.arena_selection_mode !== "difficulty_bucket_random"
    ) {
      throw new AppError("arena_selection_mode is not supported", 400, "VALIDATION_ERROR");
    }

    for (const key of ["arena_avoid_recent_repeats", "arena_same_problem_for_players"]) {
      if (settings[key] !== undefined && !["true", "false"].includes(String(settings[key]))) {
        throw new AppError(`${key} must be true or false`, 400, "VALIDATION_ERROR");
      }
    }

    if (
      settings.arena_same_problem_for_players !== undefined &&
      String(settings.arena_same_problem_for_players) !== "true"
    ) {
      throw new AppError(
        "arena_same_problem_for_players must remain true for fair matches",
        400,
        "VALIDATION_ERROR",
      );
    }

    if (settings.arena_difficulty_sequence !== undefined) {
      const sequence = String(settings.arena_difficulty_sequence)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      const validDifficulties = new Set(["Easy", "Medium", "Hard"]);
      if (
        sequence.length === 0 ||
        sequence.length > 10 ||
        sequence.some((item) => !validDifficulties.has(item))
      ) {
        throw new AppError(
          "arena_difficulty_sequence must contain Easy, Medium, or Hard values",
          400,
          "VALIDATION_ERROR",
        );
      }
    }

    await settingsModel.updateAll(settings);
    referenceDataCache.invalidate("settings:map", "settings:adminRows");

    console.log("Game settings updated:", settings);
    await recordAudit(req, {
      action: "settings.update",
      entityType: "settings",
      entityId: "game_settings",
      summary: "Updated game settings",
      metadata: { keys: Object.keys(settings) },
    });

    return res.json({
      success: true,
      message: "Settings updated successfully",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to update settings", 500, "SETTINGS_UPDATE_FAILED"));
  }
};

module.exports = {
  getSettings,
  updateSettings,
};
