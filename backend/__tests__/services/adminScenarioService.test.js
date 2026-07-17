const service=require("../../services/adminScenarioService");

const complete={title:"Queue outage",slug:"queue-outage",summary:"summary",impact:"impact",initialAlert:"alert",objectives:["diagnose"],stack:["Node.js"],runtimeKey:"worker-queue-outage-v1",runtimeConfig:{provider:"embedded-worker-queue-v1"},faultConfig:{type:"configuration_mismatch"},evidenceConfig:["runtime_log"],recoveryAssertions:["stable"],serviceCount:1,competencyCount:1,hintCount:1};

describe("adminScenarioService validation",()=>{
  test("fails closed when recovery configuration is missing",()=>{
    const result=service.validate({...complete,recoveryAssertions:[]});
    expect(result.ready).toBe(false); expect(result.failures).toContain("recovery");
  });
  test("requires a runtime provider supported by the learner runtime",()=>{
    const result=service.validate({...complete,runtimeConfig:{provider:"unknown"}});
    expect(result.ready).toBe(false); expect(result.failures).toContain("runtime");
  });
  test("accepts the complete supported scenario contract",()=>{
    expect(service.validate(complete)).toMatchObject({ready:true,failures:[]});
  });
});
