const fs = require("fs");
const path = require("path");

const directory = path.join(__dirname,"../../config/db_versions/working_version");
const evidenceMigration = fs.readFileSync(path.join(directory,"production_v34_runtime_evidence.sql"),"utf8");
const workflowMigration = fs.readFileSync(path.join(directory,"production_v35_learner_incident_workflow.sql"),"utf8");
const stabilityMigration = fs.readFileSync(path.join(directory,"production_v37_recovery_stability.sql"),"utf8");
const baseline = fs.readFileSync(path.join(directory,"systems_arena.sql"),"utf8");

describe("learner MVP database contract",()=>{
  test("retains replayable, filterable runtime evidence",()=>{
    expect(evidenceMigration).toContain("idx_runtime_evidence_replay");
    expect(evidenceMigration).toContain("idx_runtime_evidence_filter");
    expect(evidenceMigration).toContain("correlation_id");
  });
  test.each(["incident_actions","incident_hypotheses","incident_notes","incident_evidence_attachments","incident_hint_usage","incident_verifications","incident_reports","incident_evaluations","competency_evidence"])("creates and clean-installs %s",table=>{
    expect(workflowMigration).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`,"i"));
    expect(baseline).toMatch(new RegExp("CREATE TABLE IF NOT EXISTS `"+table+"`","i"));
  });
  test("keeps one durable evaluation per incident",()=>{
    expect(workflowMigration).toContain("uq_incident_evaluation_session");
    expect(workflowMigration).toContain("uq_competency_session");
  });
  test("persists a recovery observation window",()=>{
    expect(stabilityMigration).toContain("'observing'");
    expect(stabilityMigration).toContain("observation_started_at");
    expect(stabilityMigration).toContain("completed_at");
    expect(baseline).toMatch(/status` enum\('observing','passed','failed'\)/i);
  });
});
