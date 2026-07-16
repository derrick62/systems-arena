const fs = require("fs");
const path = require("path");

describe("competitive submission attempt contract", () => {
  test("baseline and migration enforce one official attempt per user per round", () => {
    const root = path.resolve(__dirname, "../../config/db_versions/working_version");
    const baseline = fs.readFileSync(path.join(root, "livecode v6.sql"), "utf8");
    const migration = fs.readFileSync(path.join(root, "production_v30_submission_attempt_integrity.sql"), "utf8");
    const expected = /UNIQUE KEY `uq_submissions_user_round` \(`user_id`,\s*`round_id`\)/i;
    expect(baseline).toMatch(expected);
    expect(migration).toMatch(/ADD UNIQUE KEY `uq_submissions_user_round` \(`user_id`, `round_id`\)/i);
    expect(migration).toContain("canonical_submission.submission_id < duplicate_submission.submission_id");
  });
});
