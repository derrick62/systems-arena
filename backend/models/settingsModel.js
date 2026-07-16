/**
 * settingsModel.js
 * ----------------
 * Database operations for game settings.
 *
 * @module models/settingsModel
 */

const db = require("../config/database");
const referenceDataCache = require("../services/referenceDataCache");
let ensureDefaultSettingsPromise = null;

const DEFAULT_SETTINGS = [
  ["level_1_base_time", "45", "Base time for Level 1 (Programming Foundations)"],
  ["level_1_reading_pct", "18", "Reading phase percentage for Level 1"],
  ["level_2_base_time", "50", "Base time for Level 2 (Control Flow)"],
  ["level_2_reading_pct", "18", "Reading phase percentage for Level 2"],
  ["level_3_base_time", "55", "Base time for Level 3 (Iteration)"],
  ["level_3_reading_pct", "18", "Reading phase percentage for Level 3"],
  ["level_4_base_time", "60", "Base time for Level 4 (Functions and Decomposition)"],
  ["level_4_reading_pct", "17", "Reading phase percentage for Level 4"],
  ["level_5_base_time", "65", "Base time for Level 5 (Collections and Text)"],
  ["level_5_reading_pct", "16", "Reading phase percentage for Level 5"],
  ["level_6_base_time", "70", "Base time for Level 6 (Object-Oriented Programming)"],
  ["level_6_reading_pct", "15", "Reading phase percentage for Level 6"],
  ["level_7_base_time", "75", "Base time for Level 7 (Recursion)"],
  ["level_7_reading_pct", "15", "Reading phase percentage for Level 7"],
  ["level_8_base_time", "80", "Base time for Level 8 (Linear Data Structures)"],
  ["level_8_reading_pct", "15", "Reading phase percentage for Level 8"],
  ["level_9_base_time", "90", "Base time for Level 9 (Associative and Tree Structures)"],
  ["level_9_reading_pct", "15", "Reading phase percentage for Level 9"],
  ["level_10_base_time", "90", "Base time for Level 10 (Algorithms and Applied Problem Solving)"],
  ["level_10_reading_pct", "15", "Reading phase percentage for Level 10"],
  ["difficulty_easy_mult", "1.0", "Multiplier for Easy problems"],
  ["difficulty_medium_mult", "1.6", "Multiplier for Medium problems"],
  ["difficulty_hard_mult", "2.4", "Multiplier for Hard problems"],
  ["practice_problem_count_per_concept", "8", "Ordered practice problems per concept"],
  ["competitive_problem_count_per_concept", "10", "Arena-ready competitive problem pool per concept"],
  ["practice_selection_mode", "ordered_progression", "Practice loads by concept order and problem order"],
  ["arena_selection_mode", "difficulty_bucket_random", "Arena randomly selects from matching concept and difficulty buckets"],
  ["arena_same_problem_for_players", "true", "Both players receive the same round problem for fairness"],
  ["arena_avoid_recent_repeats", "true", "Avoid selecting recently seen competitive problems when possible"],
  ["arena_difficulty_sequence", "Easy,Easy,Medium,Medium,Hard", "Recommended round difficulty progression"],
  ["lives_per_player", "3", "Number of lives each player starts with"],
  ["rounds_per_match", "5", "Maximum number of rounds in a match"],
];

const ensureDefaultSettings = async () => {
  for (const [key, value, description] of DEFAULT_SETTINGS) {
    await db.query(
      `INSERT IGNORE INTO game_settings (setting_key, setting_value, description)
       VALUES (?, ?, ?)`,
      [key, value, description],
    );
  }
};

const ensureSettingsDefaults = async () => {
  if (!ensureDefaultSettingsPromise) {
    ensureDefaultSettingsPromise = ensureDefaultSettings().catch((error) => {
      ensureDefaultSettingsPromise = null;
      throw error;
    });
  }

  return ensureDefaultSettingsPromise;
};

/**
 * Get all game settings as a key-value object.
 *
 * @returns {Promise<Object>} Settings object e.g. { round_duration: '60', ... }
 */
const getAll = async () => {
  return referenceDataCache.getOrSet("settings:map", async () => {
    await ensureSettingsDefaults();
    const [rows] = await db.query("SELECT setting_key, setting_value FROM game_settings");
    const settings = {};
    rows.forEach((row) => {
        settings[row.setting_key] = row.setting_value;
    });
    return settings;
  });
};

/**
 * Get a single setting value.
 *
 * @param {string} key - The setting key
 * @param {string} [defaultValue] - Default if not found
 * @returns {Promise<string>} Setting value
 */
const get = async (key, defaultValue = null) => {
    await ensureSettingsDefaults();
    const [rows] = await db.query(
        "SELECT setting_value FROM game_settings WHERE setting_key = ?",
        [key]
    );
    return rows.length > 0 ? rows[0].setting_value : defaultValue;
};

/**
 * Get a setting as an integer.
 *
 * @param {string} key - The setting key
 * @param {number} [defaultValue=0] - Default if not found
 * @returns {Promise<number>} Integer value
 */
const getInt = async (key, defaultValue = 0) => {
    const value = await get(key, String(defaultValue));
    return parseInt(value, 10) || defaultValue;
};

/**
 * Update multiple settings at once.
 *
 * @param {Object} settings - Key-value pairs to update
 */
const updateAll = async (settings) => {
    await ensureSettingsDefaults();
    for (const [key, value] of Object.entries(settings)) {
        await db.query(
            `INSERT INTO game_settings (setting_key, setting_value)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
            [key, String(value)]
        );
    }
    referenceDataCache.invalidate("settings:map", "settings:adminRows");
};

/**
 * Get a setting as a float.
 *
 * @param {string} key - The setting key
 * @param {number} [defaultValue=0] - Default if not found
 * @returns {Promise<number>} Float value
 */
const getFloat = async (key, defaultValue = 0) => {
  const value = await get(key, String(defaultValue));
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
};

const getAdminRows = async () => {
  return referenceDataCache.getOrSet("settings:adminRows", async () => {
  await ensureSettingsDefaults();
  const [rows] = await db.query(
    "SELECT setting_key, setting_value, description FROM game_settings ORDER BY setting_key",
  );
  return rows;
  });
};

module.exports = {
  DEFAULT_SETTINGS,
  ensureSettingsDefaults,
  ensureSettingsTable: ensureSettingsDefaults,
  getAll,
  get,
  getInt,
  getFloat,
  getAdminRows,
  updateAll,
};
