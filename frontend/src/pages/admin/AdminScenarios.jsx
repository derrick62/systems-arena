import React, { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "./AdminScenarios.css";

const blank={slug:"",title:"",summary:"",difficulty:"foundational",severity:"SEV-2",estimatedMinutes:30,impact:"",initialAlert:"",runtimeKey:"",objectives:[],stack:[],faultConfig:{},runtimeConfig:{},evidenceConfig:[],recoveryAssertions:[],services:[],hints:[],competencyKeys:[]};
const jsonFields=["objectives","stack","faultConfig","runtimeConfig","evidenceConfig","recoveryAssertions","services","hints","competencyKeys"];
const pretty=(value)=>JSON.stringify(value??(Array.isArray(value)?[]:{}),null,2);

const AdminScenarios=()=>{
  const [items,setItems]=useState([]); const [selected,setSelected]=useState(null); const [form,setForm]=useState(blank); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [creating,setCreating]=useState(false); const [analytics,setAnalytics]=useState(null); const [sessions,setSessions]=useState([]);
  const load=useCallback(async()=>{const [catalog,metrics,incidents]=await Promise.all([api.get("/api/admin/scenarios"),api.get("/api/admin/scenarios/analytics"),api.get("/api/admin/scenarios/incidents")]);setItems(catalog.data.data||[]);setAnalytics(metrics.data.data||null);setSessions(incidents.data.data||[]);},[]);
  useEffect(()=>{load().catch(()=>setError("Unable to load scenarios."));},[load]);
  const edit=async(version)=>{setMessage("");setError("");try{const response=await api.get(`/api/admin/scenario-versions/${version.versionId}`);const detail=response.data.data;setSelected(detail);setCreating(false);setForm({...blank,...detail,...Object.fromEntries(jsonFields.map(key=>[key,pretty(detail[key])]))});}catch(_error){setError("Unable to load the scenario version.");}};
  const parseForm=()=>({...form,estimatedMinutes:Number(form.estimatedMinutes),...Object.fromEntries(jsonFields.map(key=>[key,JSON.parse(form[key]||"[]")]))});
  const execute=async(action)=>{setError("");setMessage("");try{const data=parseForm();let response;
    if(action==="save") response=creating?await api.post("/api/admin/scenarios",data):await api.put(`/api/admin/scenario-versions/${selected.versionId}`,data);
    if(action==="validate") response=await api.get(`/api/admin/scenario-versions/${selected.versionId}/validate`);
    if(action==="preview") response=await api.post(`/api/admin/scenario-versions/${selected.versionId}/preview`);
    if(action==="review") response=await api.post(`/api/admin/scenario-versions/${selected.versionId}/review`);
    if(action==="publish") response=await api.post(`/api/admin/scenario-versions/${selected.versionId}/publish`);
    setMessage(action==="validate"?`Validation: ${response.data.data.ready?"ready":"missing "+response.data.data.failures.join(", ")}`:`${action} completed.`);await load(); if(response?.data?.data?.versionId) await edit(response.data.data);
  }catch(err){setError(err.response?.data?.message||err.message||"Action failed.");}};
  const newVersion=async()=>{try{const response=await api.post(`/api/admin/scenarios/${selected.scenarioId}/versions`);await load();await edit(response.data.data);}catch(err){setError(err.response?.data?.message||"Could not create version.");}};
  return <div className="scenario-admin"><header><div><span className="admin-kicker">Scenario administration</span><h1>Incident scenarios</h1><p>Create, validate, review, preview, and publish immutable scenario versions.</p></div><button className="btn btn-primary" onClick={()=>{setCreating(true);setSelected(null);setForm({...blank,...Object.fromEntries(jsonFields.map(key=>[key,pretty(blank[key])]))});}}>New scenario</button></header>
    {analytics&&<section className="scenario-admin-metrics"><article><strong>{analytics.totals?.attempts||0}</strong><span>Attempts</span></article><article><strong>{analytics.totals?.completed||0}</strong><span>Completed</span></article><article><strong>{analytics.totals?.learners||0}</strong><span>Learners</span></article><article><strong>{analytics.scores?.averageScore||0}</strong><span>Average score</span></article></section>}
    <div className="scenario-admin-layout"><aside>{items.map(item=><div key={item.scenarioId} className="scenario-admin-card"><strong>{item.title}</strong><small>{item.status} · {item.versions.length} version(s)</small>{item.versions.map(version=><button key={version.versionId} onClick={()=>edit(version)}>v{version.version} · {version.lifecycleStatus}</button>)}</div>)}</aside>
      <main>{!selected&&!creating?<div className="scenario-admin-empty">Choose a version or create a scenario.</div>:<div className="scenario-admin-form"><div className="scenario-admin-heading"><h2>{creating?"New scenario":`${form.title} · v${form.version}`}</h2>{selected&&<button className="btn" onClick={newVersion}>Create next version</button>}</div>
        <div className="scenario-admin-grid">{["slug","title","summary","difficulty","severity","estimatedMinutes","impact","initialAlert","runtimeKey"].map(key=><label key={key}>{key}<input disabled={!creating&&key==="slug"||selected?.lifecycleStatus!=="draft"} value={form[key]??""} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}</div>
        {jsonFields.map(key=><label key={key}>{key}<textarea disabled={selected?.lifecycleStatus!=="draft"} rows={key==="services"||key==="hints"?7:4} value={form[key]??""} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
        {error&&<p className="scenario-admin-error">{error}</p>}{message&&<p className="scenario-admin-message">{message}</p>}
        <div className="scenario-admin-actions">{(creating||selected?.lifecycleStatus==="draft")&&<button className="btn btn-primary" onClick={()=>execute("save")}>Save draft</button>}{selected&&<button className="btn" onClick={()=>execute("validate")}>Validate</button>}{selected?.lifecycleStatus==="draft"&&<><button className="btn" onClick={()=>execute("preview")}>Run preview</button><button className="btn" onClick={()=>execute("review")}>Submit review</button></>}{selected?.lifecycleStatus==="review"&&<button className="btn btn-primary" onClick={()=>execute("publish")}>Publish</button>}</div>
      </div>}</main></div>
    <section className="scenario-admin-incidents"><h2>Recent incident sessions</h2><div className="scenario-admin-table"><div className="head"><span>Learner</span><span>Scenario</span><span>Status</span><span>Score</span></div>{sessions.slice(0,20).map(item=><div key={item.publicId}><span>{item.username}</span><span>{item.scenarioTitle} · v{item.version}</span><span>{item.status}</span><span>{item.score||"—"}</span></div>)}</div></section>
  </div>;
};
export default AdminScenarios;
