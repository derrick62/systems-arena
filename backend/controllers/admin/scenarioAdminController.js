const service = require("../../services/adminScenarioService");
const { AppError } = require("../../middleware/errorHandler");
const { recordAudit } = require("./adminControllerUtils");

const respond=(res,data,status=200)=>res.status(status).json({success:true,data});
const run=(handler,fallback)=>(req,res,next)=>Promise.resolve(handler(req,res)).catch((error)=>next(error instanceof AppError?error:new AppError(fallback,500,"SCENARIO_ADMIN_FAILED")));
const audit=async(req,action,entityId,summary,metadata)=>recordAudit(req,{action,entityType:"scenario",entityId,summary,metadata,category:"content"});

exports.list=run(async(_req,res)=>respond(res,await service.list()),"Failed to load scenario administration.");
exports.getVersion=run(async(req,res)=>respond(res,await service.getVersion(req.params.versionId)),"Failed to load scenario version.");
exports.create=run(async(req,res)=>{const item=await service.create({userId:req.user.userId,payload:req.body});await audit(req,"scenario.create",item.scenarioId,`Created scenario ${item.title}`,{versionId:item.versionId});return respond(res,item,201);},"Failed to create scenario.");
exports.createVersion=run(async(req,res)=>{const item=await service.createVersion({scenarioId:req.params.scenarioId,userId:req.user.userId});await audit(req,"scenario.version.create",item.scenarioId,`Created scenario version ${item.version}`,{versionId:item.versionId});return respond(res,item,201);},"Failed to create scenario version.");
exports.update=run(async(req,res)=>{const item=await service.updateDraft({versionId:req.params.versionId,payload:req.body});await audit(req,"scenario.version.update",item.scenarioId,`Updated draft version ${item.version}`,{versionId:item.versionId});return respond(res,item);},"Failed to update scenario version.");
exports.validate=run(async(req,res)=>{const item=await service.getVersion(req.params.versionId);return respond(res,service.validate(item));},"Failed to validate scenario.");
exports.review=run(async(req,res)=>{const item=await service.requestReview(req.params.versionId);await audit(req,"scenario.version.review",item.scenarioId,`Submitted version ${item.version} for review`,{versionId:item.versionId});return respond(res,item);},"Failed to submit scenario review.");
exports.preview=run(async(req,res)=>{const result=await service.preview({versionId:req.params.versionId,userId:req.user.userId});await audit(req,"scenario.version.preview",req.params.versionId,`Ran scenario preview (${result.status})`,{previewRunId:result.previewRunId});return respond(res,result,201);},"Failed to preview scenario.");
exports.publish=run(async(req,res)=>{const item=await service.publish(req.params.versionId);await audit(req,"scenario.version.publish",item.scenarioId,`Published version ${item.version}`,{versionId:item.versionId});return respond(res,item);},"Failed to publish scenario.");
exports.archive=run(async(req,res)=>{const item=await service.archive(req.params.scenarioId);await audit(req,"scenario.archive",item.scenarioId,"Archived scenario");return respond(res,item);},"Failed to archive scenario.");
exports.sessions=run(async(_req,res)=>respond(res,await service.sessions()),"Failed to load incident sessions.");
exports.analytics=run(async(_req,res)=>respond(res,await service.analytics()),"Failed to load Systems Arena analytics.");
