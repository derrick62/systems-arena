/**
 * AdminSettings.jsx - Game Configuration Page
 * -------------------------------------------
 * Allows admins to configure game parameters including
 * level-based progressive timing for competitive matches.
 */

import React, { useState, useEffect } from "react";
import api from "../../services/api";
import { withAdminStepUp, adminStepUpConfig } from "../../services/adminStepUp";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminSettings.css";

const FALLBACK_LEVELS = [
  { level_id: 1, name: "Programming Foundations" },
  { level_id: 2, name: "Decision Making" },
  { level_id: 3, name: "Repetition and Accumulation" },
  { level_id: 4, name: "Functions and Modular Design" },
  { level_id: 5, name: "Linear Data Structures" },
  { level_id: 6, name: "Object-Oriented Programming" },
  { level_id: 7, name: "Recursive Problem Solving" },
  { level_id: 8, name: "Abstract Data Types" },
  { level_id: 9, name: "Associative Structures and Trees" },
  { level_id: 10, name: "Algorithmic Strategies" },
];

const DIFFICULTY_SETTINGS = [
  {
    key: "difficulty_easy_mult",
    label: "Easy",
    fallback: "1.0",
    description: "Baseline round length.",
  },
  {
    key: "difficulty_medium_mult",
    label: "Medium",
    fallback: "1.6",
    description: "Moderate extension for deeper prompts.",
  },
  {
    key: "difficulty_hard_mult",
    label: "Hard",
    fallback: "2.4",
    description: "Longest competitive time window.",
  },
];

const MATCH_RULE_SETTINGS = [
  {
    key: "lives_per_player",
    label: "Lives Per Player",
    fallback: "3",
    min: "1",
    max: "10",
    description: "Starting lives for each competitor.",
  },
  {
    key: "rounds_per_match",
    label: "Rounds Per Match",
    fallback: "5",
    min: "1",
    max: "10",
    description: "Maximum rounds in one match.",
  },
];

const CURRICULUM_FLOW_SETTINGS = [
  {
    key: "practice_selection_mode",
    label: "Practice Selection",
    fallback: "ordered_progression",
    options: [
      ["ordered_progression", "Ordered progression"],
    ],
    description: "Practice should introduce guided work before independent checks.",
  },
  {
    key: "practice_problem_count_per_concept",
    label: "Practice Problems",
    fallback: "8",
    type: "number",
    min: "1",
    max: "30",
    description: "Expected number of practice problems per concept.",
  },
];

const ARENA_SELECTION_SETTINGS = [
  {
    key: "arena_selection_mode",
    label: "Arena Selection",
    fallback: "difficulty_bucket_random",
    options: [
      ["difficulty_bucket_random", "Random by difficulty bucket"],
    ],
    description: "Arena stays unpredictable while preserving the difficulty sequence.",
  },
  {
    key: "arena_difficulty_sequence",
    label: "Difficulty Sequence",
    fallback: "Easy,Easy,Medium,Medium,Hard",
    description: "Comma-separated round plan used when a match is created.",
  },
  {
    key: "arena_avoid_recent_repeats",
    label: "Avoid Recent Repeats",
    fallback: "true",
    options: [
      ["true", "Enabled"],
      ["false", "Disabled"],
    ],
    description: "Prefer arena problems players have not recently seen.",
  },
];

const AdminSettings = () => {
  const { user } = useAuth();
  const canManageSettings = hasAdminPermission(user, "manage_settings");
  const [settings, setSettings] = useState({});
  const [levels, setLevels] = useState(FALLBACK_LEVELS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (canManageSettings) fetchSettings();
  }, [canManageSettings]);

  const fetchSettings = async () => {
    setLoading(true);
    setError("");
    try {
      const [settingsResponse, levelsResponse] = await Promise.all([
        api.getDeduped("/api/admin/settings"),
        api.getDeduped("/api/admin/levels"),
      ]);
      const data = settingsResponse.data.data;
      const keyed = {};
      data.forEach((s) => {
        keyed[s.setting_key] = s.setting_value;
      });
      setSettings(keyed);
      if (Array.isArray(levelsResponse.data.data) && levelsResponse.data.data.length > 0) {
        setLevels(levelsResponse.data.data);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load settings."));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSuccess("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canManageSettings) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await withAdminStepUp(
        (token) => api.put("/api/admin/settings", settings, adminStepUpConfig(token)),
        "Save game timing, match rules, and arena selection settings.",
      );
      setSuccess("Settings saved. Changes apply to new matches only.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save settings."));
    } finally {
      setSaving(false);
    }
  };

  const getSetting = (key, fallback = "") => settings[key] ?? fallback;

  // Calculate display times for a level
  const calculateTimes = (levelId) => {
    const baseTime = parseFloat(settings[`level_${levelId}_base_time`]) || 60;
    const readingPct =
      parseFloat(settings[`level_${levelId}_reading_pct`]) || 18;
    const easyMult = parseFloat(settings["difficulty_easy_mult"]) || 1.0;
    const mediumMult = parseFloat(settings["difficulty_medium_mult"]) || 1.6;
    const hardMult = parseFloat(settings["difficulty_hard_mult"]) || 2.4;

    const easyTotal = Math.round(baseTime * easyMult);
    const mediumTotal = Math.round(baseTime * mediumMult);
    const hardTotal = Math.round(baseTime * hardMult);
    const easyReading = Math.round((easyTotal * readingPct) / 100);
    const mediumReading = Math.round((mediumTotal * readingPct) / 100);
    const hardReading = Math.round((hardTotal * readingPct) / 100);

    return {
      baseTime,
      readingPct,
      easyTotal,
      mediumTotal,
      hardTotal,
      easyReading,
      mediumReading,
      hardReading,
    };
  };

  const sortedLevels = [...levels].sort(
    (a, b) =>
      Number(a.order_num ?? a.level_id) - Number(b.order_num ?? b.level_id),
  );
  const firstLevel = sortedLevels[0] || FALLBACK_LEVELS[0];
  const finalLevel = sortedLevels[sortedLevels.length - 1] || FALLBACK_LEVELS[FALLBACK_LEVELS.length - 1];
  const firstLevelTimes = calculateTimes(firstLevel.level_id);
  const finalLevelTimes = calculateTimes(finalLevel.level_id);
  const easyMult = getSetting("difficulty_easy_mult", "1.0");
  const mediumMult = getSetting("difficulty_medium_mult", "1.6");
  const hardMult = getSetting("difficulty_hard_mult", "2.4");

  if (!canManageSettings) {
    return (
      <AdminAccessDenied message="Your role does not include system settings access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-settings admin-page-loading">
        <div className="settings-page-head page-header">
          <div>
            <span className="admin-settings-kicker admin-kicker">Configuration</span>
            <h1>Game Settings</h1>
            <p>Loading match timing, difficulty scaling, and rule settings.</p>
          </div>
        </div>
        <LoadingSkeleton variant="page" rows={4} />
      </div>
    );
  }

  return (
    <div className="admin-settings">
      <div className="settings-page-head page-header">
        <div>
          <span className="admin-settings-kicker admin-kicker">Configuration</span>
          <h1>Game Settings</h1>
          <p>
            Configure timing, difficulty scaling, and match rules. Changes apply
            to new matches only.
          </p>
        </div>
        <button
          type="submit"
          form="admin-settings-form"
          className="btn btn-primary settings-save-top"
          disabled={saving}
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}
      {success && (
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess("")} />
      )}

      <form
        id="admin-settings-form"
        className="settings-form admin-form-grid"
        onSubmit={handleSave}
      >
        <div className="settings-summary-grid admin-summary-grid">
          <div className="settings-summary-card admin-summary-card">
            <span>Lives</span>
            <strong>{getSetting("lives_per_player", "3")}</strong>
            <small>Per player</small>
          </div>
          <div className="settings-summary-card admin-summary-card">
            <span>Rounds</span>
            <strong>{getSetting("rounds_per_match", "5")}</strong>
            <small>Maximum per match</small>
          </div>
          <div className="settings-summary-card admin-summary-card">
            <span>Difficulty Scale</span>
            <strong>{easyMult} / {mediumMult} / {hardMult}</strong>
            <small>Easy, medium, hard multipliers</small>
          </div>
          <div className="settings-summary-card admin-summary-card">
            <span>Timing Range</span>
            <strong>
              {firstLevelTimes.easyTotal}s - {finalLevelTimes.hardTotal}s
            </strong>
            <small>Current easy-to-hard span</small>
          </div>
        </div>

        <section className="settings-section settings-section-primary admin-panel">
          <div className="settings-section-header">
            <div>
              <span className="admin-settings-kicker admin-kicker">Progressive Timing</span>
              <h2>Round Timing by Curriculum Level</h2>
              <p>
                Base time and reading percentage are editable. Difficulty columns
                preview the total round time generated from the current multipliers.
              </p>
            </div>
          </div>

          <div className="settings-formula-strip">
            <span>
              <b>Total Time</b> = Base Time × Difficulty Multiplier
            </span>
            <span>
              <b>Reading Time</b> = Total Time × Reading %
            </span>
          </div>

          <div className="timing-table-wrapper">
            <table className="timing-table admin-data-table">
              <thead>
                <tr>
                  <th>Level</th>
                  <th>Base Time</th>
                  <th>Reading</th>
                  <th>Easy</th>
                  <th>Medium</th>
                  <th>Hard</th>
                </tr>
              </thead>
              <tbody>
                {sortedLevels.map((level) => {
                  const levelId = level.level_id;
                  const times = calculateTimes(levelId);
                  return (
                    <tr key={levelId}>
                      <td className="level-name" data-label="Level">
                        <span>L{levelId}</span>
                        <strong>{level.name}</strong>
                      </td>
                      <td data-label="Base Time">
                        <input
                          type="number"
                          value={settings[`level_${levelId}_base_time`] || ""}
                          onChange={(e) =>
                            handleChange(
                              `level_${levelId}_base_time`,
                              e.target.value,
                            )
                          }
                          min="10"
                          max="300"
                          className="form-input timing-input"
                          aria-label={`Level ${levelId} base time in seconds`}
                        />
                        <small className="input-unit">seconds</small>
                      </td>
                      <td data-label="Reading">
                        <input
                          type="number"
                          value={settings[`level_${levelId}_reading_pct`] || ""}
                          onChange={(e) =>
                            handleChange(
                              `level_${levelId}_reading_pct`,
                              e.target.value,
                            )
                          }
                          min="5"
                          max="30"
                          className="form-input timing-input"
                          aria-label={`Level ${levelId} reading percentage`}
                        />
                        <small className="input-unit">percent</small>
                      </td>
                      <td className="calc-time" data-label="Easy">
                        <strong>{times.easyTotal}s</strong>
                        <span>{times.easyReading}s read</span>
                      </td>
                      <td className="calc-time" data-label="Medium">
                        <strong>{times.mediumTotal}s</strong>
                        <span>{times.mediumReading}s read</span>
                      </td>
                      <td className="calc-time" data-label="Hard">
                        <strong>{times.hardTotal}s</strong>
                        <span>{times.hardReading}s read</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className="settings-secondary-grid">
          <section className="settings-section admin-panel">
            <div className="settings-section-header compact">
              <div>
                <span className="admin-settings-kicker admin-kicker">Difficulty Scale</span>
                <h2>Difficulty Multipliers</h2>
                <p>These values multiply each level's base time.</p>
              </div>
            </div>

            <div className="multiplier-grid">
              {DIFFICULTY_SETTINGS.map((item) => (
                <label className="setting-card-control" key={item.key}>
                  <span className="setting-label">{item.label}</span>
                  <input
                    type="number"
                    step="0.1"
                    value={getSetting(item.key, item.fallback)}
                    onChange={(e) => handleChange(item.key, e.target.value)}
                    min="0.5"
                    max="3.0"
                    className="form-input setting-input"
                  />
                  <small>{item.description}</small>
                </label>
              ))}
            </div>
          </section>

          <section className="settings-section admin-panel">
            <div className="settings-section-header compact">
              <div>
                <span className="admin-settings-kicker admin-kicker">Match Rules</span>
                <h2>Game Rules</h2>
                <p>These values define the standard match structure.</p>
              </div>
            </div>

            <div className="rule-grid">
              {MATCH_RULE_SETTINGS.map((item) => (
                <label className="setting-card-control setting-card-control-wide" key={item.key}>
                  <span className="setting-label">{item.label}</span>
                  <input
                    type="number"
                    value={getSetting(item.key, item.fallback)}
                    onChange={(e) => handleChange(item.key, e.target.value)}
                    min={item.min}
                    max={item.max}
                    className="form-input setting-input"
                  />
                  <small>{item.description}</small>
                </label>
              ))}
            </div>
          </section>
        </div>

        <div className="settings-secondary-grid">
          <section className="settings-section admin-panel">
            <div className="settings-section-header compact">
              <div>
                <span className="admin-settings-kicker admin-kicker">Curriculum Flow</span>
                <h2>Practice Progression</h2>
                <p>These values keep practice ordered around guided learning.</p>
              </div>
            </div>

            <div className="rule-grid">
              {CURRICULUM_FLOW_SETTINGS.map((item) => (
                <label className="setting-card-control setting-card-control-wide" key={item.key}>
                  <span className="setting-label">{item.label}</span>
                  {item.options ? (
                    <select
                      className="form-input setting-input"
                      value={getSetting(item.key, item.fallback)}
                      onChange={(e) => handleChange(item.key, e.target.value)}
                    >
                      {item.options.map(([value, label]) => (
                        <option value={value} key={value}>{label}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={item.type || "text"}
                      value={getSetting(item.key, item.fallback)}
                      onChange={(e) => handleChange(item.key, e.target.value)}
                      min={item.min}
                      max={item.max}
                      className="form-input setting-input"
                    />
                  )}
                  <small>{item.description}</small>
                </label>
              ))}
            </div>
          </section>

          <section className="settings-section admin-panel">
            <div className="settings-section-header compact">
              <div>
                <span className="admin-settings-kicker admin-kicker">Arena Selection</span>
                <h2>Problem Randomization</h2>
                <p>These values control how arena rounds pick from the competitive pool.</p>
              </div>
            </div>

            <div className="rule-grid">
              {ARENA_SELECTION_SETTINGS.map((item) => (
                <label className="setting-card-control setting-card-control-wide" key={item.key}>
                  <span className="setting-label">{item.label}</span>
                  {item.options ? (
                    <select
                      className="form-input setting-input"
                      value={getSetting(item.key, item.fallback)}
                      onChange={(e) => handleChange(item.key, e.target.value)}
                    >
                      {item.options.map(([value, label]) => (
                        <option value={value} key={value}>{label}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={getSetting(item.key, item.fallback)}
                      onChange={(e) => handleChange(item.key, e.target.value)}
                      className="form-input setting-input"
                    />
                  )}
                  <small>{item.description}</small>
                </label>
              ))}
            </div>
          </section>
        </div>

        <div className="form-actions settings-form-actions admin-panel">
          <div>
            <strong>Save changes</strong>
            <span>Updated values are used when new matches are created.</span>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminSettings;
