jest.mock("../../models/scenarioModel",()=>({findSessionForUser:jest.fn(),transitionSession:jest.fn()}));
jest.mock("../../models/scenarioRuntimeModel",()=>({findBySessionId:jest.fn(),readSnapshot:jest.fn()}));
jest.mock("../../services/scenarioEvidenceService",()=>({append:jest.fn()}));
const db=require("../../config/database");
const scenarioModel=require("../../models/scenarioModel");
const runtimeModel=require("../../models/scenarioRuntimeModel");
const service=require("../../services/learnerIncidentService");

describe("learnerIncidentService controlled boundary",()=>{
  const originalQuery=db.query;
  afterAll(()=>{db.query=originalQuery;});
  beforeEach(()=>{jest.clearAllMocks();db.query=jest.fn().mockResolvedValue([{affectedRows:1},[]]);scenarioModel.findSessionForUser.mockResolvedValue({incidentSessionId:9,publicId:"s",sessionStatus:"investigating",scenario:{versionId:7}});runtimeModel.findBySessionId.mockResolvedValue({scenario_runtime_id:14,status:"running"});});
  test("rejects arbitrary shell commands and audits rejection",async()=>{
    await expect(service.action({publicId:"s",userId:42,type:"command",payload:{command:"rm -rf /"}})).rejects.toMatchObject({statusCode:403,errorCode:"COMMAND_NOT_ALLOWED"});
    expect(db.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO incident_actions"),expect.arrayContaining([9,42,"command"]));
  });
  test("rejects arbitrary SQL",async()=>{
    await expect(service.action({publicId:"s",userId:42,type:"query",payload:{query:"SELECT * FROM users"}})).rejects.toMatchObject({errorCode:"QUERY_NOT_ALLOWED"});
  });
  test("rejects configuration outside the scenario boundary",async()=>{
    await expect(service.action({publicId:"s",userId:42,type:"configuration",payload:{key:"DB_PASSWORD",value:"x"}})).rejects.toMatchObject({errorCode:"CONFIGURATION_NOT_ALLOWED"});
  });
  test("rolls the worker back to the known-good Redis port and drains queued jobs",async()=>{
    db.query
      .mockResolvedValueOnce([[{details:JSON.stringify({configuredRedisPort:6380,connected:false})}],[]])
      .mockResolvedValue([{affectedRows:1},[]]);
    const result=await service.action({publicId:"s",userId:42,type:"command",payload:{command:"worker:rollback"}});
    expect(result).toMatchObject({rolledBack:true,configuredRedisPort:6379,healthy:true});
    expect(db.query).toHaveBeenCalledWith(expect.stringContaining("UPDATE scenario_runtime_jobs SET status='completed'"),[14]);
  });
});
