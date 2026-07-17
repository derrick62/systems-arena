import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import { getLearnerProgress } from "../../services/scenarioService";
import "./SystemsShell.css";

const ActivityHistory = () => {
  const [progress,setProgress]=useState({history:[],competencies:[],recommendation:"Loading progress…"});
  useEffect(()=>{getLearnerProgress().then(setProgress).catch(()=>setProgress(value=>({...value,recommendation:"Progress could not be loaded."})));},[]);
  return <div className="systems-page"><Header title="Activity"/><main className="systems-container">
    <p className="systems-eyebrow">Engineering development</p><h1 className="systems-heading">Evidence-backed progress</h1><p className="systems-lead">{progress.recommendation}</p>
    <section className="engineer-summary-grid">{progress.competencies.map(item=><article className="systems-card" key={item.competencyKey}><strong>{item.name}</strong><p>{item.proficiency} · {item.score}% · {item.confidence} confidence</p><small>{item.evidenceCount} supporting incident{item.evidenceCount===1?"":"s"}</small></article>)}</section>
    <h2>Incident history</h2>{progress.history.length?progress.history.map(item=><article className="systems-card" key={item.publicId} style={{marginBottom:12}}><strong>{item.title}</strong><p>{item.status}{item.overallScore!=null?` · Evaluation ${item.overallScore}%`:""}</p></article>):<section className="systems-card systems-empty"><p>No incident activity yet.</p><Link className="systems-button systems-button-primary" to="/scenarios">Browse scenarios</Link></section>}
  </main></div>;
};
export default ActivityHistory;
