const db = require("../config/database");
const { AppError } = require("../middleware/errorHandler");

const parse = (value, fallback) => {
  if (value == null) return fallback;
  if (typeof value === "object") return value;
  try { return JSON.parse(value); } catch (_error) { return fallback; }
};

const versionSelect = `SELECT sv.*,s.slug,s.title,s.summary,s.status scenario_status,
  (SELECT COUNT(*) FROM scenario_services x WHERE x.scenario_version_id=sv.scenario_version_id) service_count,
  (SELECT COUNT(*) FROM scenario_hints x WHERE x.scenario_version_id=sv.scenario_version_id) hint_count,
  (SELECT COUNT(*) FROM scenario_version_competencies x WHERE x.scenario_version_id=sv.scenario_version_id) competency_count
 FROM scenario_versions sv JOIN scenarios s ON s.scenario_id=sv.scenario_id`;

const mapVersion = (row) => row && ({
  scenarioId: row.scenario_id, versionId: row.scenario_version_id, version: row.version_number,
  slug: row.slug, title: row.title, summary: row.summary, scenarioStatus: row.scenario_status,
  lifecycleStatus: row.lifecycle_status, difficulty: row.difficulty, severity: row.severity,
  estimatedMinutes: Number(row.estimated_minutes), impact: row.impact, initialAlert: row.initial_alert,
  objectives: parse(row.objectives, []), stack: parse(row.stack, []), runtimeKey: row.runtime_key,
  faultConfig: parse(row.fault_config, null), runtimeConfig: parse(row.runtime_config, null),
  evidenceConfig: parse(row.evidence_config, []), recoveryAssertions: parse(row.recovery_assertions, []),
  serviceCount: Number(row.service_count), hintCount: Number(row.hint_count), competencyCount: Number(row.competency_count),
  reviewedAt: row.reviewed_at, publishedAt: row.published_at, createdAt: row.created_at,
});

const getVersion = async (versionId) => {
  const [rows] = await db.query(`${versionSelect} WHERE sv.scenario_version_id=? LIMIT 1`, [versionId]);
  if (!rows[0]) throw new AppError("Scenario version not found.", 404, "SCENARIO_VERSION_NOT_FOUND");
  const item=mapVersion(rows[0]);
  const [[services],[hints],[competencies]]=await Promise.all([
    db.query("SELECT service_key `key`,display_name name,service_type type FROM scenario_services WHERE scenario_version_id=? ORDER BY display_order,scenario_service_id",[versionId]),
    db.query("SELECT title,body FROM scenario_hints WHERE scenario_version_id=? ORDER BY hint_order,scenario_hint_id",[versionId]),
    db.query("SELECT c.competency_key `key` FROM scenario_version_competencies svc JOIN competencies c ON c.competency_id=svc.competency_id WHERE svc.scenario_version_id=? ORDER BY svc.display_order,c.competency_id",[versionId]),
  ]);
  return {...item,services,hints,competencyKeys:competencies.map(row=>row.key)};
};

const list = async () => {
  const [rows] = await db.query(`${versionSelect} ORDER BY s.title,sv.version_number DESC`);
  const grouped = new Map();
  rows.forEach((row) => {
    const item = mapVersion(row); const current = grouped.get(item.scenarioId) || { scenarioId:item.scenarioId,slug:item.slug,title:item.title,summary:item.summary,status:item.scenarioStatus,versions:[] };
    current.versions.push(item); grouped.set(item.scenarioId,current);
  });
  return [...grouped.values()];
};

const validate = (version) => {
  const checks = [
    ["identity", Boolean(version.title && version.slug && version.summary)],
    ["briefing", Boolean(version.impact && version.initialAlert && version.objectives.length && version.stack.length)],
    ["runtime", version.runtimeKey === "worker-queue-outage-v1" && version.runtimeConfig?.provider === "embedded-worker-queue-v1"],
    ["fault", Boolean(version.faultConfig && Object.keys(version.faultConfig).length)],
    ["evidence", version.evidenceConfig.length > 0], ["recovery", version.recoveryAssertions.length > 0],
    ["services", version.serviceCount > 0], ["competencies", version.competencyCount > 0], ["hints", version.hintCount > 0],
  ].map(([key,passed])=>({key,passed}));
  return { ready: checks.every((check)=>check.passed), checks, failures: checks.filter((check)=>!check.passed).map((check)=>check.key) };
};

const payloadValues = (payload) => [
  payload.difficulty || "foundational", payload.severity || "SEV-2", Math.max(5,Number(payload.estimatedMinutes)||30),
  String(payload.impact||""), String(payload.initialAlert||""), JSON.stringify(payload.objectives||[]), JSON.stringify(payload.stack||[]),
  String(payload.runtimeKey||""), JSON.stringify(payload.faultConfig||null), JSON.stringify(payload.runtimeConfig||null),
  JSON.stringify(payload.evidenceConfig||[]), JSON.stringify(payload.recoveryAssertions||[]),
];

const replaceRelated = async (connection, versionId, payload) => {
  if (Array.isArray(payload.services)) {
    await connection.query("DELETE FROM scenario_services WHERE scenario_version_id=?",[versionId]);
    for (const [index,item] of payload.services.entries()) await connection.query("INSERT INTO scenario_services(scenario_version_id,service_key,display_name,service_type,display_order) VALUES(?,?,?,?,?)",[versionId,item.key,item.name,item.type,index+1]);
  }
  if (Array.isArray(payload.hints)) {
    await connection.query("DELETE FROM scenario_hints WHERE scenario_version_id=?",[versionId]);
    for (const [index,item] of payload.hints.entries()) await connection.query("INSERT INTO scenario_hints(scenario_version_id,hint_order,title,body) VALUES(?,?,?,?)",[versionId,index+1,item.title,item.body]);
  }
  if (Array.isArray(payload.competencyKeys)) {
    await connection.query("DELETE FROM scenario_version_competencies WHERE scenario_version_id=?",[versionId]);
    for (const [index,key] of payload.competencyKeys.entries()) await connection.query("INSERT INTO scenario_version_competencies(scenario_version_id,competency_id,display_order) SELECT ?,competency_id,? FROM competencies WHERE competency_key=?",[versionId,index+1,key]);
  }
};

const create = async ({userId,payload}) => {
  const connection=await db.getConnection(); try { await connection.beginTransaction();
    const slug=String(payload.slug||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    if(!slug||!String(payload.title||"").trim()||!String(payload.summary||"").trim()) throw new AppError("Slug, title, and summary are required.",400,"SCENARIO_INVALID");
    const [scenario]=await connection.query("INSERT INTO scenarios(slug,title,summary,status,created_by) VALUES(?,?,?,'draft',?)",[slug,payload.title.trim(),payload.summary.trim(),userId]);
    const [version]=await connection.query(`INSERT INTO scenario_versions(scenario_id,version_number,lifecycle_status,difficulty,severity,estimated_minutes,impact,initial_alert,objectives,stack,runtime_key,fault_config,runtime_config,evidence_config,recovery_assertions,created_by) VALUES(?,1,'draft',?,?,?,?,?,?,?,?,?,?,?,?,?)`,[scenario.insertId,...payloadValues(payload),userId]);
    await replaceRelated(connection,version.insertId,payload); await connection.commit(); return getVersion(version.insertId);
  } catch(error){await connection.rollback(); if(error.code==="ER_DUP_ENTRY") throw new AppError("Scenario slug already exists.",409,"SCENARIO_DUPLICATE"); throw error;} finally{connection.release();}
};

const createVersion = async ({scenarioId,userId}) => {
  const connection=await db.getConnection(); try { await connection.beginTransaction();
    const [rows]=await connection.query(`${versionSelect} WHERE sv.scenario_id=? ORDER BY sv.version_number DESC LIMIT 1 FOR UPDATE`,[scenarioId]);
    if(!rows[0]) throw new AppError("Scenario not found.",404,"SCENARIO_NOT_FOUND"); const source=mapVersion(rows[0]);
    const [result]=await connection.query(`INSERT INTO scenario_versions(scenario_id,version_number,lifecycle_status,difficulty,severity,estimated_minutes,impact,initial_alert,objectives,stack,runtime_key,fault_config,runtime_config,evidence_config,recovery_assertions,created_by) VALUES(?,?,'draft',?,?,?,?,?,?,?,?,?,?,?,?,?)`,[scenarioId,source.version+1,...payloadValues(source),userId]);
    await connection.query("INSERT INTO scenario_services(scenario_version_id,service_key,display_name,service_type,display_order) SELECT ?,service_key,display_name,service_type,display_order FROM scenario_services WHERE scenario_version_id=?",[result.insertId,source.versionId]);
    await connection.query("INSERT INTO scenario_hints(scenario_version_id,hint_order,title,body) SELECT ?,hint_order,title,body FROM scenario_hints WHERE scenario_version_id=?",[result.insertId,source.versionId]);
    await connection.query("INSERT INTO scenario_version_competencies(scenario_version_id,competency_id,display_order) SELECT ?,competency_id,display_order FROM scenario_version_competencies WHERE scenario_version_id=?",[result.insertId,source.versionId]);
    await connection.commit(); return getVersion(result.insertId);
  } catch(error){await connection.rollback(); throw error;} finally{connection.release();}
};

const updateDraft = async ({versionId,payload}) => {
  const current=await getVersion(versionId); if(current.lifecycleStatus!=="draft") throw new AppError("Only draft versions can be edited.",409,"SCENARIO_VERSION_IMMUTABLE");
  const merged={...current,...payload}; const connection=await db.getConnection(); try{await connection.beginTransaction();
    await connection.query(`UPDATE scenario_versions SET difficulty=?,severity=?,estimated_minutes=?,impact=?,initial_alert=?,objectives=?,stack=?,runtime_key=?,fault_config=?,runtime_config=?,evidence_config=?,recovery_assertions=? WHERE scenario_version_id=? AND lifecycle_status='draft'`,[...payloadValues(merged),versionId]);
    if(payload.title||payload.summary) await connection.query("UPDATE scenarios SET title=COALESCE(?,title),summary=COALESCE(?,summary) WHERE scenario_id=?",[payload.title||null,payload.summary||null,current.scenarioId]);
    await replaceRelated(connection,versionId,payload); await connection.commit(); return getVersion(versionId);
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
};

const requestReview = async (versionId) => { const version=await getVersion(versionId); const result=validate(version); if(!result.ready) throw new AppError("Scenario is not ready for review.",422,"SCENARIO_VALIDATION_FAILED",result); await db.query("UPDATE scenario_versions SET lifecycle_status='review',reviewed_at=NOW() WHERE scenario_version_id=? AND lifecycle_status='draft'",[versionId]); return getVersion(versionId); };
const preview = async ({versionId,userId}) => { const version=await getVersion(versionId); const result=validate(version); const [created]=await db.query("INSERT INTO scenario_preview_runs(scenario_version_id,requested_by,status,validation_result) VALUES(?,?,?,?)",[versionId,userId,result.ready?"passed":"failed",JSON.stringify(result)]); return {previewRunId:created.insertId,status:result.ready?"passed":"failed",validation:result}; };
const publish = async (versionId) => { const version=await getVersion(versionId); if(version.lifecycleStatus!=="review") throw new AppError("Only reviewed versions can be published.",409,"SCENARIO_REVIEW_REQUIRED"); const result=validate(version); if(!result.ready) throw new AppError("Publishing readiness checks failed.",422,"SCENARIO_VALIDATION_FAILED",result); const connection=await db.getConnection(); try{await connection.beginTransaction(); await connection.query("UPDATE scenario_versions SET lifecycle_status='archived' WHERE scenario_id=? AND lifecycle_status='published'",[version.scenarioId]); await connection.query("UPDATE scenario_versions SET lifecycle_status='published',published_at=NOW() WHERE scenario_version_id=? AND lifecycle_status='review'",[versionId]); await connection.query("UPDATE scenarios SET current_version_id=?,status='published' WHERE scenario_id=?",[versionId,version.scenarioId]); await connection.commit(); return getVersion(versionId);}catch(error){await connection.rollback();throw error;}finally{connection.release();} };
const archive = async (scenarioId) => { await db.query("UPDATE scenarios SET status='archived' WHERE scenario_id=?",[scenarioId]); return {scenarioId:Number(scenarioId),status:"archived"}; };

const sessions = async () => { const [rows]=await db.query(`SELECT i.public_id publicId,i.status,i.created_at createdAt,i.updated_at updatedAt,u.username,s.title scenarioTitle,sv.version_number version,COALESCE(e.overall_score,0) score FROM incident_sessions i JOIN users u ON u.user_id=i.user_id JOIN scenarios s ON s.scenario_id=i.scenario_id JOIN scenario_versions sv ON sv.scenario_version_id=i.scenario_version_id LEFT JOIN incident_evaluations e ON e.incident_session_id=i.incident_session_id ORDER BY i.updated_at DESC LIMIT 200`); return rows; };
const analytics = async () => { const [[totals],[byStatus],[scores]]=await Promise.all([db.query("SELECT COUNT(*) attempts,SUM(status='evaluated') completed,COUNT(DISTINCT user_id) learners FROM incident_sessions"),db.query("SELECT status,COUNT(*) count FROM incident_sessions GROUP BY status ORDER BY count DESC"),db.query("SELECT ROUND(AVG(overall_score),1) averageScore,MIN(overall_score) minimumScore,MAX(overall_score) maximumScore FROM incident_evaluations")]); return {totals:totals[0],byStatus,scores:scores[0]}; };

module.exports={list,getVersion,validate,create,createVersion,updateDraft,requestReview,preview,publish,archive,sessions,analytics};
