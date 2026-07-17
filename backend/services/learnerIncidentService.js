const db = require("../config/database");
const scenarioModel = require("../models/scenarioModel");
const runtimeModel = require("../models/scenarioRuntimeModel");
const evidenceService = require("./scenarioEvidenceService");
const { AppError } = require("../middleware/errorHandler");

const owned = async ({ publicId, userId }) => {
  const session = await scenarioModel.findSessionForUser({ publicId, userId });
  if (!session) throw new AppError("Incident session not found.", 404, "INCIDENT_SESSION_NOT_FOUND");
  const runtime = await runtimeModel.findBySessionId(session.incidentSessionId);
  return { session, runtime };
};

const recordAction = async ({ session, userId, type, target, request, result, mutation, status }) => {
  await db.query(`INSERT INTO incident_actions
    (incident_session_id,user_id,action_type,target,request_payload,result_payload,mutation,status)
    VALUES (?,?,?,?,?,?,?,?)`, [session.incidentSessionId, userId, type, target || null, JSON.stringify(request || {}), JSON.stringify(result || {}), mutation ? 1 : 0, status]);
};

const workspace = async ({ publicId, userId }) => {
  const { session, runtime } = await owned({ publicId, userId });
  if (!runtime) throw new AppError("Runtime not found.", 404, "SCENARIO_RUNTIME_NOT_FOUND");
  const snapshot = await runtimeModel.readSnapshot(runtime.scenario_runtime_id);
  return { configuration: { QUEUE_REDIS_HOST: "redis-primary", QUEUE_REDIS_PORT: snapshot.services.find((s) => s.key === "order-worker")?.details?.configuredRedisPort, QUEUE_NAME: "order-processing", WORKER_CONCURRENCY: 4 }, source: "worker connects to the configured Redis endpoint, then consumes fulfill-order jobs.", allowedCommands: ["queue:stats", "services:health", "orders:recent", "worker:restart", "worker:rollback"], allowedQuery: "SELECT status, COUNT(*) AS count FROM scenario_runtime_jobs GROUP BY status" };
};

const action = async ({ publicId, userId, type, payload = {} }) => {
  const { session, runtime } = await owned({ publicId, userId });
  const runtimeId = runtime?.scenario_runtime_id;
  let result; let mutation = false;
  try {
    if (!runtime || runtime.status !== "running") throw new AppError("Runtime is not available.", 409, "RUNTIME_NOT_RUNNING");
    if(!["investigating","mitigating","verifying"].includes(session.sessionStatus)) throw new AppError("Controlled actions are closed for this incident state.",409,"ACTION_STATE_CLOSED");
    if(JSON.stringify(payload||{}).length>4096) throw new AppError("Action payload exceeds the 4 KB limit.",413,"ACTION_PAYLOAD_TOO_LARGE");
    if (type === "command") {
      const command = String(payload.command || "");
      if (!new Set(["queue:stats", "services:health", "orders:recent", "worker:restart", "worker:rollback"]).has(command)) throw new AppError("Command is not allowed.", 403, "COMMAND_NOT_ALLOWED");
      if (command === "worker:restart" || command === "worker:rollback") {
        mutation = true;
        const [rows] = await db.query("SELECT details FROM scenario_runtime_services WHERE scenario_runtime_id=? AND service_key='order-worker'", [runtimeId]);
        const details = typeof rows[0]?.details === "string" ? JSON.parse(rows[0].details) : rows[0]?.details;
        const rollback = command === "worker:rollback";
        const configuredRedisPort = rollback ? 6379 : Number(details?.configuredRedisPort);
        const healthy = configuredRedisPort === 6379;
        await db.query("UPDATE scenario_runtime_services SET health=?, details=? WHERE scenario_runtime_id=? AND service_key='order-worker'", [healthy ? "healthy" : "critical", JSON.stringify({ ...details, configuredRedisPort, connected: healthy, restartedAt: new Date().toISOString(), ...(rollback ? { rolledBackAt: new Date().toISOString() } : {}) }), runtimeId]);
        if (healthy) {
          await db.query("UPDATE scenario_runtime_jobs SET status='completed' WHERE scenario_runtime_id=? AND status='queued'", [runtimeId]);
          await db.query("UPDATE scenario_runtimes SET health_snapshot=? WHERE scenario_runtime_id=?", [JSON.stringify({ api: "healthy", worker: "healthy", redis: "healthy", database: "healthy", queuedJobs: 0 }), runtimeId]);
        }
        result = { restarted: true, rolledBack: rollback, configuredRedisPort, healthy };
      } else if (command === "queue:stats") {
        const [rows] = await db.query("SELECT status,COUNT(*) count FROM scenario_runtime_jobs WHERE scenario_runtime_id=? GROUP BY status", [runtimeId]); result = { rows };
      } else if (command === "services:health") result = await runtimeModel.readSnapshot(runtimeId);
      else { const [rows] = await db.query("SELECT correlation_id,status,payload FROM scenario_runtime_jobs WHERE scenario_runtime_id=? ORDER BY runtime_job_id DESC LIMIT 10", [runtimeId]); result = { rows }; }
    } else if (type === "query") {
      const query = String(payload.query || "").trim().replace(/;$/, "");
      if (!/^SELECT\s+status\s*,\s*COUNT\(\*\)\s+AS\s+count\s+FROM\s+scenario_runtime_jobs\s+GROUP\s+BY\s+status$/i.test(query)) throw new AppError("Only the documented read-only aggregate query is allowed.", 403, "QUERY_NOT_ALLOWED");
      const [rows] = await db.query("SELECT status,COUNT(*) count FROM scenario_runtime_jobs WHERE scenario_runtime_id=? GROUP BY status", [runtimeId]); result = { rows };
    } else if (type === "configuration") {
      mutation = true;
      if (payload.key !== "QUEUE_REDIS_PORT" || ![6379, 6380].includes(Number(payload.value))) throw new AppError("Configuration change is outside the scenario boundary.", 403, "CONFIGURATION_NOT_ALLOWED");
      const [rows] = await db.query("SELECT details FROM scenario_runtime_services WHERE scenario_runtime_id=? AND service_key='order-worker'", [runtimeId]);
      const details = typeof rows[0].details === "string" ? JSON.parse(rows[0].details) : rows[0].details;
      await db.query("UPDATE scenario_runtime_services SET details=? WHERE scenario_runtime_id=? AND service_key='order-worker'", [JSON.stringify({ ...details, configuredRedisPort: Number(payload.value), connected: false }), runtimeId]);
      result = { key: payload.key, value: Number(payload.value), restartRequired: true };
      if (session.sessionStatus === "investigating") await scenarioModel.transitionSession({ session, toStatus: "mitigating", actorType: "learner", actorUserId: userId, reason: "Worker configuration changed.", idempotencyKey: `config:${Date.now()}:${session.publicId}` });
    } else throw new AppError("Unknown controlled action.", 400, "ACTION_UNKNOWN");
    await recordAction({ session, userId, type, target: payload.command || payload.key, request: payload, result, mutation, status: "succeeded" });
    await evidenceService.append({ runtimeId, userId, publicId, category: "system_event", source: "learner-workspace", severity: "info", message: `${type} action completed: ${payload.command || payload.key || "read"}.`, metadata: { mutation, result } });
    return result;
  } catch (error) {
    await recordAction({ session, userId, type, target: payload.command || payload.key, request: payload, result: { error: error.message }, mutation, status: error instanceof AppError ? "rejected" : "failed" });
    throw error;
  }
};

const notebook = async ({ publicId, userId }) => {
  const { session } = await owned({ publicId, userId });
  const [[hypotheses], [notes], [attachments], [hints], [actions]] = await Promise.all([
    db.query("SELECT hypothesis_id hypothesisId,statement,status,created_at createdAt,updated_at updatedAt FROM incident_hypotheses WHERE incident_session_id=? ORDER BY hypothesis_id", [session.incidentSessionId]),
    db.query("SELECT note_id noteId,body,created_at createdAt,updated_at updatedAt FROM incident_notes WHERE incident_session_id=? ORDER BY note_id", [session.incidentSessionId]),
    db.query("SELECT evidence_id evidenceId,annotation,created_at createdAt FROM incident_evidence_attachments WHERE incident_session_id=? ORDER BY evidence_id", [session.incidentSessionId]),
    db.query(`SELECT h.scenario_hint_id hintId,h.title,h.body,u.used_at usedAt FROM scenario_hints h LEFT JOIN incident_hint_usage u ON u.scenario_hint_id=h.scenario_hint_id AND u.incident_session_id=? WHERE h.scenario_version_id=? ORDER BY h.hint_order`, [session.incidentSessionId, session.scenario.versionId]),
    db.query("SELECT incident_action_id actionId,action_type actionType,target,mutation,status,created_at createdAt FROM incident_actions WHERE incident_session_id=? ORDER BY incident_action_id", [session.incidentSessionId]),
  ]);
  const timeline=[
    ...(session.timeline||[]).map(item=>({type:"lifecycle",id:item.eventId,at:item.createdAt,label:`${item.fromStatus||"start"} → ${item.toStatus||item.eventType}`})),
    ...hypotheses.map(item=>({type:"hypothesis",id:item.hypothesisId,at:item.createdAt,label:`Hypothesis ${item.status}: ${item.statement}`})),
    ...notes.map(item=>({type:"note",id:item.noteId,at:item.createdAt,label:"Investigation note recorded"})),
    ...attachments.map(item=>({type:"evidence",id:item.evidenceId,at:item.createdAt,label:`Evidence ${item.evidenceId} attached`})),
    ...hints.filter(item=>item.usedAt).map(item=>({type:"hint",id:item.hintId,at:item.usedAt,label:`Hint revealed: ${item.title}`})),
    ...actions.map(item=>({type:"action",id:item.actionId,at:item.createdAt,label:`${item.actionType} ${item.target||""} ${item.status}`})),
  ].sort((left,right)=>new Date(left.at)-new Date(right.at)||String(left.type).localeCompare(String(right.type))||Number(left.id)-Number(right.id));
  return { hypotheses, notes, attachments, hints, actions, timeline, reflectionPrompts:["Which evidence changed your initial hypothesis?","What made the mitigation safe?","What would prevent this incident from recurring?"] };
};

const addHypothesis = async ({ publicId, userId, statement, status = "proposed" }) => { const { session } = await owned({ publicId, userId }); const allowed = ["proposed","supported","rejected","confirmed"]; if (!allowed.includes(status) || !String(statement).trim()) throw new AppError("Valid hypothesis required.",400,"HYPOTHESIS_INVALID"); const [r]=await db.query("INSERT INTO incident_hypotheses(incident_session_id,statement,status) VALUES(?,?,?)",[session.incidentSessionId,String(statement).trim().slice(0,1000),status]); return { hypothesisId:r.insertId,statement,status }; };
const updateHypothesis = async ({ publicId,userId,hypothesisId,status }) => { const {session}=await owned({publicId,userId}); if(!["proposed","supported","rejected","confirmed"].includes(status)) throw new AppError("Hypothesis status is invalid.",400,"HYPOTHESIS_INVALID"); const [r]=await db.query("UPDATE incident_hypotheses SET status=? WHERE hypothesis_id=? AND incident_session_id=?",[status,hypothesisId,session.incidentSessionId]); if(!r.affectedRows) throw new AppError("Hypothesis not found.",404,"HYPOTHESIS_NOT_FOUND"); return {hypothesisId:Number(hypothesisId),status}; };
const addNote = async ({ publicId,userId,body }) => { const {session}=await owned({publicId,userId}); if(!String(body).trim()) throw new AppError("Note required.",400,"NOTE_INVALID"); const [r]=await db.query("INSERT INTO incident_notes(incident_session_id,body) VALUES(?,?)",[session.incidentSessionId,String(body).trim().slice(0,5000)]); return {noteId:r.insertId,body}; };
const attachEvidence = async ({publicId,userId,evidenceId,annotation}) => { const {session,runtime}=await owned({publicId,userId}); const [rows]=await db.query("SELECT evidence_id FROM scenario_runtime_evidence WHERE evidence_id=? AND scenario_runtime_id=?",[evidenceId,runtime.scenario_runtime_id]); if(!rows[0]) throw new AppError("Evidence not found.",404,"EVIDENCE_NOT_FOUND"); await db.query("INSERT INTO incident_evidence_attachments(incident_session_id,evidence_id,annotation) VALUES(?,?,?) ON DUPLICATE KEY UPDATE annotation=VALUES(annotation)",[session.incidentSessionId,evidenceId,String(annotation||"").slice(0,500)||null]); return {evidenceId:Number(evidenceId)}; };
const useHint = async ({publicId,userId,hintId}) => { const {session}=await owned({publicId,userId}); await db.query("INSERT IGNORE INTO incident_hint_usage(incident_session_id,scenario_hint_id) SELECT ?,scenario_hint_id FROM scenario_hints WHERE scenario_hint_id=? AND scenario_version_id=?",[session.incidentSessionId,hintId,session.scenario.versionId]); return notebook({publicId,userId}); };

const verify = async ({publicId,userId,idempotencyKey}) => {
  if(!idempotencyKey) throw new AppError("Idempotency key required.",400,"IDEMPOTENCY_KEY_REQUIRED");
  let {session,runtime}=await owned({publicId,userId});
  const [prior]=await db.query("SELECT verification_id,status,checks,observation_started_at,TIMESTAMPDIFF(MICROSECOND,observation_started_at,NOW(3))/1000 elapsed_ms FROM incident_verifications WHERE incident_session_id=? AND idempotency_key=?",[session.incidentSessionId,idempotencyKey]);
  if(prior[0]&&prior[0].status!=="observing") return {status:prior[0].status,checks:typeof prior[0].checks==="string"?JSON.parse(prior[0].checks):prior[0].checks,idempotentReplay:true};
  if(prior[0]) {
    const elapsedMs=Number(prior[0].elapsed_ms||0);
    if(elapsedMs<3000) return {status:"observing",checks:typeof prior[0].checks==="string"?JSON.parse(prior[0].checks):prior[0].checks,remainingMs:3000-elapsedMs,idempotentReplay:true};
  }
  const snapshot=await runtimeModel.readSnapshot(runtime.scenario_runtime_id);
  const [jobRows]=await db.query(`SELECT COUNT(*) total,COUNT(DISTINCT correlation_id) distinct_count,
    SUM(status='queued') queued,SUM(status='completed' AND correlation_id LIKE 'g%-order-%') original_completed,
    SUM(status='completed' AND correlation_id LIKE 'verification-%') probes_completed
    FROM scenario_runtime_jobs WHERE scenario_runtime_id=?`,[runtime.scenario_runtime_id]);
  const jobs=jobRows[0]||{};
  const checks=[
    {key:"worker_connected",passed:snapshot.services.find(s=>s.key==="order-worker")?.health==="healthy"},
    {key:"queue_drained",passed:Number(jobs.queued)===0},
    {key:"original_orders_completed",passed:Number(jobs.original_completed)===25},
    {key:"probe_orders_completed",passed:prior[0]?Number(jobs.probes_completed)>=3:true},
    {key:"no_duplicates",passed:Number(jobs.total)===Number(jobs.distinct_count)},
    {key:"dependencies_healthy",passed:["orders-api","redis-primary","mysql"].every(k=>snapshot.services.find(s=>s.key===k)?.health==="healthy")},
    {key:"stability_window",passed:Boolean(prior[0])},
  ];
  const basePassed=checks.filter(check=>!["probe_orders_completed","stability_window"].includes(check.key)).every(check=>check.passed);
  if(!prior[0]&&!basePassed) {
    await db.query("INSERT INTO incident_verifications(incident_session_id,idempotency_key,status,checks,completed_at) VALUES(?,?,'failed',?,NOW(3))",[session.incidentSessionId,idempotencyKey,JSON.stringify(checks)]);
    return {status:"failed",checks,idempotentReplay:false};
  }
  if(!prior[0]) {
    for(let index=1;index<=3;index+=1) await db.query("INSERT IGNORE INTO scenario_runtime_jobs(scenario_runtime_id,correlation_id,job_type,status,payload) VALUES(?,?,'verification-order','completed',?)",[runtime.scenario_runtime_id,`verification-${String(idempotencyKey).slice(0,70)}-${index}`,JSON.stringify({probe:index})]);
    await db.query("INSERT INTO incident_verifications(incident_session_id,idempotency_key,status,checks,observation_started_at) VALUES(?,?,'observing',?,NOW(3))",[session.incidentSessionId,idempotencyKey,JSON.stringify(checks)]);
    if(session.sessionStatus==="mitigating") await scenarioModel.transitionSession({session,toStatus:"verifying",actorType:"learner",actorUserId:userId,reason:"Recovery stability observation started.",idempotencyKey:`verify:start:${idempotencyKey}`});
    return {status:"observing",checks,remainingMs:3000,idempotentReplay:false};
  }
  const passed=checks.every(check=>check.passed);
  await db.query("UPDATE incident_verifications SET status=?,checks=?,completed_at=NOW(3) WHERE verification_id=?",[passed?"passed":"failed",JSON.stringify(checks),prior[0].verification_id]);
  session=await scenarioModel.findSessionForUser({publicId,userId});
  if(passed&&session.sessionStatus==="verifying") await scenarioModel.transitionSession({session,toStatus:"reporting",actorType:"system",actorUserId:userId,reason:"Recovery remained stable and probe traffic completed.",idempotencyKey:`verify:pass:${idempotencyKey}`});
  return {status:passed?"passed":"failed",checks,idempotentReplay:true};
};

const submitReport = async ({publicId,userId,report}) => { const required=["impact","symptoms","rootCause","evidenceSummary","mitigation","prevention"]; if(required.some(k=>String(report[k]||"").trim().length<10)) throw new AppError("Complete every required report section.",400,"REPORT_INCOMPLETE"); let {session}=await owned({publicId,userId});
  if(session.sessionStatus==="evaluated") { const [rows]=await db.query("SELECT diagnosis_score diagnosisScore,evidence_score evidenceScore,safety_score safetyScore,verification_score verificationScore,communication_score communicationScore,overall_score overallScore,feedback FROM incident_evaluations WHERE incident_session_id=?",[session.incidentSessionId]); if(rows[0]) return {...rows[0],feedback:typeof rows[0].feedback==="string"?JSON.parse(rows[0].feedback):rows[0].feedback,idempotentReplay:true}; }
  if(!["reporting","evaluating"].includes(session.sessionStatus)) throw new AppError("Recovery must pass before reporting.",409,"REPORT_NOT_ALLOWED");
  if(session.sessionStatus==="reporting") {
    await db.query(`INSERT INTO incident_reports(incident_session_id,impact,symptoms,root_cause,evidence_summary,mitigation,prevention,follow_up) VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE impact=VALUES(impact),symptoms=VALUES(symptoms),root_cause=VALUES(root_cause),evidence_summary=VALUES(evidence_summary),mitigation=VALUES(mitigation),prevention=VALUES(prevention),follow_up=VALUES(follow_up)`,[session.incidentSessionId,...required.map(k=>String(report[k]).trim()),String(report.followUp||"").trim()||null]);
    await scenarioModel.transitionSession({session,toStatus:"evaluating",actorType:"learner",actorUserId:userId,reason:"Resolution report submitted.",idempotencyKey:`report:${session.publicId}`}); session=await scenarioModel.findSessionForUser({publicId,userId});
  }
  const [[counts],[verification],[hints],[actions]] = await Promise.all([
    db.query("SELECT (SELECT COUNT(*) FROM incident_evidence_attachments WHERE incident_session_id=?) attachments,(SELECT COUNT(*) FROM incident_hypotheses WHERE incident_session_id=? AND status IN ('supported','confirmed')) hypotheses",[session.incidentSessionId,session.incidentSessionId]),
    db.query("SELECT status FROM incident_verifications WHERE incident_session_id=? ORDER BY verification_id DESC LIMIT 1",[session.incidentSessionId]),
    db.query("SELECT COUNT(*) count FROM incident_hint_usage WHERE incident_session_id=?",[session.incidentSessionId]),
    db.query("SELECT SUM(status='succeeded') succeeded,SUM(status='rejected') rejected,SUM(mutation=1 AND status='succeeded') mutations FROM incident_actions WHERE incident_session_id=?",[session.incidentSessionId]),
  ]);
  const rootCauseQuality=/redis/i.test(report.rootCause)&&/(6379|6380|port|endpoint)/i.test(report.rootCause);
  const assistancePenalty=Math.min(15,Number(hints[0].count)*3);
  const diagnosis=Math.max(0,Math.min(100,(rootCauseQuality?65:40)+Number(counts[0].hypotheses)*15)-assistancePenalty);
  const evidence=Math.max(0,Math.min(100,45+Number(counts[0].attachments)*15+(/log|health|queue|configuration/i.test(report.evidenceSummary)?15:0))-Math.floor(assistancePenalty/2));
  const safety=verification[0]?.status==="passed"?Math.max(60,95-Number(actions[0].rejected||0)*5):40;
  const verificationScore=verification[0]?.status==="passed"?100:40;
  const communication=Math.min(100,55+required.filter(k=>String(report[k]).length>=40).length*7);
  const overall=Math.round((diagnosis+evidence+safety+verificationScore+communication)/5);
  const feedback={strengths:[`Recovery passed after ${Number(actions[0].mutations||0)} audited mutation(s).`,`${Number(counts[0].attachments)} evidence item(s) supported the report.`,`The investigation recorded ${Number(counts[0].hypotheses)} supported or confirmed hypothesis item(s).`],developmentAreas:[...(!rootCauseQuality?["State the Redis endpoint or port mismatch explicitly in the root cause."]:[]),...(Number(counts[0].attachments)<2?["Attach evidence from more than one signal category."]:[]),...(Number(hints[0].count)>1?["Practice reaching the diagnosis with fewer hints."]:[])],hintCount:Number(hints[0].count),actionSummary:{succeeded:Number(actions[0].succeeded||0),rejected:Number(actions[0].rejected||0),mutations:Number(actions[0].mutations||0)}};
  await db.query("INSERT INTO incident_evaluations(incident_session_id,diagnosis_score,evidence_score,safety_score,verification_score,communication_score,overall_score,summary,feedback) VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE diagnosis_score=VALUES(diagnosis_score),evidence_score=VALUES(evidence_score),safety_score=VALUES(safety_score),verification_score=VALUES(verification_score),communication_score=VALUES(communication_score),overall_score=VALUES(overall_score),summary=VALUES(summary),feedback=VALUES(feedback),evaluated_at=NOW(3)",[session.incidentSessionId,diagnosis,evidence,safety,verificationScore,communication,overall,`Incident completed with an overall score of ${overall}.`,JSON.stringify(feedback)]);
  await db.query(`INSERT INTO competency_evidence(user_id,incident_session_id,competency_id,score,evidence_summary)
    SELECT ?,?,svc.competency_id,
      CASE c.competency_key WHEN 'log-investigation' THEN ? WHEN 'queue-diagnosis' THEN ? WHEN 'configuration-debugging' THEN ? WHEN 'recovery-verification' THEN ? ELSE ? END,
      CONCAT('Incident ',?,': ',c.competency_key,' supported by evaluation and replay evidence.')
    FROM scenario_version_competencies svc JOIN competencies c ON c.competency_id=svc.competency_id WHERE svc.scenario_version_id=?
    ON DUPLICATE KEY UPDATE score=VALUES(score),evidence_summary=VALUES(evidence_summary)`,[userId,session.incidentSessionId,evidence,diagnosis,safety,verificationScore,overall,session.publicId,session.scenario.versionId]);
  await scenarioModel.transitionSession({session,toStatus:"evaluated",actorType:"system",actorUserId:userId,reason:"Evaluation completed.",idempotencyKey:`evaluation:${session.publicId}`});
  const replay=await notebook({publicId,userId});
  return {overallScore:overall,diagnosisScore:diagnosis,evidenceScore:evidence,safetyScore:safety,verificationScore,communicationScore:communication,feedback,replay}; };

const progress = async (userId) => {
  const [[history],[evidenceRows]] = await Promise.all([
    db.query(`SELECT i.public_id publicId,s.title,i.status,e.overall_score overallScore,e.diagnosis_score diagnosisScore,e.evidence_score evidenceScore,e.safety_score safetyScore,e.verification_score verificationScore,e.communication_score communicationScore,e.feedback,e.evaluated_at evaluatedAt,(SELECT COUNT(*) FROM incident_hint_usage h WHERE h.incident_session_id=i.incident_session_id) hintCount FROM incident_sessions i JOIN scenarios s ON s.scenario_id=i.scenario_id LEFT JOIN incident_evaluations e ON e.incident_session_id=i.incident_session_id WHERE i.user_id=? ORDER BY i.created_at DESC`,[userId]),
    db.query(`SELECT c.competency_key competencyKey,c.name,ce.score,ce.evidence_summary evidenceSummary,i.public_id publicId,ce.created_at createdAt FROM competency_evidence ce JOIN competencies c ON c.competency_id=ce.competency_id JOIN incident_sessions i ON i.incident_session_id=ce.incident_session_id WHERE ce.user_id=? ORDER BY c.competency_id,ce.created_at`,[userId]),
  ]);
  const groups=new Map();
  evidenceRows.forEach(row=>{const group=groups.get(row.competencyKey)||{competencyKey:row.competencyKey,name:row.name,evidence:[]};group.evidence.push({publicId:row.publicId,score:Number(row.score),summary:row.evidenceSummary,createdAt:row.createdAt});groups.set(row.competencyKey,group);});
  const competencies=[...groups.values()].map(group=>{const score=Math.round(group.evidence.reduce((sum,item)=>sum+item.score,0)/group.evidence.length);const proficiency=group.evidence.length<2?(score>=60?"developing":"emerging"):(score>=85?"proficient":score>=60?"developing":"emerging");return {...group,score,evidenceCount:group.evidence.length,proficiency,confidence:group.evidence.length<2?"limited":"growing"};}).sort((a,b)=>a.score-b.score);
  const incomplete=history.find(item=>item.status!=="evaluated");
  const recommendation=incomplete?`${incomplete.status==="abandoned"?"Retry":"Resume"} ${incomplete.title} to turn the attempt into competency evidence.`:competencies.length?`Develop ${competencies[0].name}; current proficiency is ${competencies[0].proficiency} with ${competencies[0].confidence} confidence.`:"Complete Worker Queue Outage to establish your first competency evidence.";
  return {history:history.map(item=>({...item,feedback:typeof item.feedback==="string"?JSON.parse(item.feedback):item.feedback})),competencies,recommendation};
};

module.exports={workspace,action,notebook,addHypothesis,updateHypothesis,addNote,attachEvidence,useHint,verify,submitReport,progress};
