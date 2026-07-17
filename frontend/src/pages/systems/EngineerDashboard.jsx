import React, { useEffect, useState } from "react";
import { ArrowRight, BookOpenCheck, Clock3, Radar, ShieldCheck, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import { getLearnerProgress, listActiveIncidentSessions, listScenarios } from "../../services/scenarioService";
import "./SystemsShell.css";
import "./EngineerDashboard.css";

const EngineerDashboard = () => {
  const [scenario, setScenario] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [progress, setProgress] = useState({ history: [], competencies: [], recommendation: "Complete your first incident." });
  useEffect(() => {
    let active = true;
    listScenarios().then((items) => active && setScenario(items[0] || null)).catch(() => {});
    listActiveIncidentSessions().then((items) => active && setActiveSession(items[0] || null)).catch(() => {});
    getLearnerProgress().then((data) => active && setProgress(data)).catch(() => {});
    return () => { active = false; };
  }, []);
  return (
  <div className="systems-page">
    <Header title="Engineer Dashboard" />
    <main className="systems-container">
      <section className="engineer-hero">
        <div>
          <p className="systems-eyebrow">Systems training environment</p>
          <h1 className="systems-heading">Learn to restore systems, not just write code.</h1>
          <p className="systems-lead">
            Investigate realistic failures using logs, health signals, configuration,
            code, and operational history. Form a hypothesis, recover the system, and
            explain the evidence behind your decision.
          </p>
          <div className="engineer-hero-actions">
            <Link className="systems-button systems-button-primary" to={activeSession ? `/incidents/${activeSession.publicId}` : "/scenarios"}>
              {activeSession ? "Resume active incident" : "Explore scenarios"} <ArrowRight size={16} />
            </Link>
            <span className="systems-preview-badge">Phase 3 lifecycle</span>
          </div>
        </div>
        <div className="engineer-system-pulse" aria-label="Preview system health">
          <span className="pulse-label">Training system pulse</span>
          <strong>{activeSession ? "Active incident ready to resume" : "1 scenario ready for preview"}</strong>
          <div className="pulse-row"><span>API intake</span><b className="healthy">Healthy</b></div>
          <div className="pulse-row"><span>Order worker</span><b className="critical">Critical</b></div>
          <div className="pulse-row"><span>Queue depth</span><b className="warning">Rising</b></div>
        </div>
      </section>

      <section className="engineer-section">
        <div className="engineer-section-heading">
          <div>
            <p className="systems-eyebrow">Recommended next incident</p>
            <h2>{scenario?.title || "Scenario catalogue"}</h2>
          </div>
          <Link to={scenario ? `/scenarios/${scenario.slug}` : "/scenarios"}>View briefing <ArrowRight size={15} /></Link>
        </div>
        <article className="systems-card recommended-scenario">
          <div>
            <span className="systems-preview-badge">Preview scenario</span>
            <p>{scenario?.summary || "Open the catalogue to choose a systems incident."}</p>
            <div className="scenario-meta-row">
              <span><Radar size={15} /> {scenario?.severity || "—"}</span>
              <span><Clock3 size={15} /> {scenario?.estimatedMinutes || "—"} minutes</span>
              <span><Wrench size={15} /> {scenario?.difficulty || "—"}</span>
            </div>
          </div>
          <Link
            className="systems-button systems-button-primary"
            to={scenario ? `/scenarios/${scenario.slug}` : "/scenarios"}
          >
            Open incident briefing
          </Link>
        </article>
      </section>

      <section className="engineer-summary-grid">
        <article className="systems-card engineer-summary-card">
          <BookOpenCheck size={20} />
          <span>Completed incidents</span>
          <strong>{progress.history.filter((item) => item.status === "evaluated").length}</strong>
          <small>{progress.recommendation}</small>
        </article>
        <article className="systems-card engineer-summary-card">
          <ShieldCheck size={20} />
          <span>Recovery verification</span>
          <strong>{progress.history.find((item) => item.verificationScore != null)?.verificationScore ?? "—"}</strong>
          <small>Latest recovery-verification score.</small>
        </article>
        <article className="systems-card engineer-summary-card">
          <Radar size={20} />
          <span>Developing competency</span>
          <strong>{progress.competencies[0]?.name || "Queue diagnosis"}</strong>
          <small>{progress.competencies[0] ? `${progress.competencies[0].proficiency} · ${progress.competencies[0].confidence} confidence` : "Begin Worker Queue Outage."}</small>
        </article>
      </section>
    </main>
  </div>
  );
};

export default EngineerDashboard;

