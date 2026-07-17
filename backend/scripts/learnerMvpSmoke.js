const crypto = require("crypto");
const db = require("../config/database");
const scenarioService = require("../services/scenarioService");
const evidenceService = require("../services/scenarioEvidenceService");
const learnerService = require("../services/learnerIncidentService");

const run = async () => {
  const suffix = crypto.randomUUID().slice(0,8);
  const username = `mvp_smoke_${suffix}`;
  let userId;
  try {
    const [created] = await db.query("INSERT INTO users(username,email,password,terms_accepted_at) VALUES(?,?,?,NOW())",[username,`${username}@example.test`,`smoke-not-a-login-hash`]);
    userId=created.insertId;
    const session=await scenarioService.startSession({slug:"worker-queue-outage",userId});
    if(session.sessionStatus!=="investigating"||session.runtime?.queue?.queued!==25) throw new Error("Provisioning contract failed.");
    const evidence=await evidenceService.list({publicId:session.publicId,userId,query:{}});
    if(evidence.length<6) throw new Error("Initial evidence was not retained.");
    await learnerService.addHypothesis({publicId:session.publicId,userId,statement:"The worker Redis port differs from the healthy Redis endpoint.",status:"supported"});
    await learnerService.addNote({publicId:session.publicId,userId,body:"API intake is healthy while the asynchronous worker cannot connect."});
    await learnerService.attachEvidence({publicId:session.publicId,userId,evidenceId:evidence.find(item=>item.category==="configuration").evidenceId,annotation:"Port mismatch evidence"});
    await learnerService.action({publicId:session.publicId,userId,type:"configuration",payload:{key:"QUEUE_REDIS_PORT",value:6379}});
    await learnerService.action({publicId:session.publicId,userId,type:"command",payload:{command:"worker:restart"}});
    const verificationKey=`smoke:${suffix}`;
    const observing=await learnerService.verify({publicId:session.publicId,userId,idempotencyKey:verificationKey});
    if(observing.status!=="observing") throw new Error("Recovery stability observation did not start.");
    await new Promise(resolve=>setTimeout(resolve,3100));
    const verification=await learnerService.verify({publicId:session.publicId,userId,idempotencyKey:verificationKey});
    if(verification.status!=="passed"||!verification.checks.every(check=>check.passed)||!verification.checks.some(check=>check.key==="stability_window")||!verification.checks.some(check=>check.key==="probe_orders_completed")) throw new Error(`Recovery verification did not pass: ${JSON.stringify(verification)}`);
    const text="Detailed smoke-test explanation with sufficient operational context.";
    const evaluation=await learnerService.submitReport({publicId:session.publicId,userId,report:{impact:text,symptoms:text,rootCause:text,evidenceSummary:text,mitigation:text,prevention:text,followUp:text}});
    const replayedEvaluation=await learnerService.submitReport({publicId:session.publicId,userId,report:{impact:text,symptoms:text,rootCause:text,evidenceSummary:text,mitigation:text,prevention:text,followUp:text}});
    const progress=await learnerService.progress(userId);
    if(!evaluation.overallScore||!evaluation.replay?.timeline?.length||!replayedEvaluation.idempotentReplay||progress.competencies.length!==4||progress.competencies.some(item=>item.proficiency==="proficient"||item.confidence!=="limited"||!item.evidence[0]?.publicId)||progress.history[0]?.status!=="evaluated") throw new Error(`Evaluation, replay, or progression contract failed: ${JSON.stringify({evaluation,replayedEvaluation,progress})}`);
    console.log(JSON.stringify({success:true,evidence:evidence.length,verification:verification.status,overallScore:evaluation.overallScore,competencies:progress.competencies.length}));
  } finally {
    if(userId){await db.query("DELETE FROM incident_sessions WHERE user_id=?",[userId]);await db.query("DELETE FROM users WHERE user_id=?",[userId]);}
    await db.gracefulShutdown();
  }
};
run().catch(error=>{console.error(error);process.exitCode=1;});
