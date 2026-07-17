const db=require("../config/database");
const service=require("../services/adminScenarioService");

(async()=>{let versionId;try{
  const [users]=await db.query("SELECT user_id FROM users ORDER BY user_id LIMIT 1");
  const [scenarios]=await db.query("SELECT scenario_id,current_version_id FROM scenarios WHERE slug='worker-queue-outage' LIMIT 1");
  if(!users[0]||!scenarios[0]) throw new Error("Required seed data is missing");
  const originalVersionId=scenarios[0].current_version_id;
  const draft=await service.createVersion({scenarioId:scenarios[0].scenario_id,userId:users[0].user_id}); versionId=draft.versionId;
  const validation=service.validate(draft); if(!validation.ready) throw new Error(`Cloned draft invalid: ${validation.failures.join(",")}`);
  const preview=await service.preview({versionId,userId:users[0].user_id}); if(preview.status!=="passed") throw new Error("Preview failed");
  const review=await service.requestReview(versionId); if(review.lifecycleStatus!=="review") throw new Error("Review transition failed");
  const published=await service.publish(versionId); if(published.lifecycleStatus!=="published") throw new Error("Publish failed");
  let immutable=false;try{await service.updateDraft({versionId,payload:{severity:"SEV-1"}});}catch(error){immutable=error.errorCode==="SCENARIO_VERSION_IMMUTABLE";}if(!immutable) throw new Error("Published version was mutable");
  console.log(JSON.stringify({success:true,preview:preview.status,publishedVersion:published.version,immutable}));
  await db.query("UPDATE scenarios SET current_version_id=?,status='published' WHERE scenario_id=?",[originalVersionId,scenarios[0].scenario_id]);
  await db.query("UPDATE scenario_versions SET lifecycle_status='published' WHERE scenario_version_id=?",[originalVersionId]);
  await db.query("DELETE FROM scenario_versions WHERE scenario_version_id=?",[versionId]); versionId=null;
}catch(error){console.error(error);process.exitCode=1;}finally{if(versionId){try{await db.query("UPDATE scenarios s JOIN scenario_versions sv ON sv.scenario_id=s.scenario_id SET s.current_version_id=(SELECT MIN(x.scenario_version_id) FROM scenario_versions x WHERE x.scenario_id=s.scenario_id),s.status='published' WHERE sv.scenario_version_id=?",[versionId]);await db.query("DELETE FROM scenario_versions WHERE scenario_version_id=?",[versionId]);}catch(_error){}}await db.gracefulShutdown();}})();
