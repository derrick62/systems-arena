import React, { useEffect, useState } from "react";
import { ArrowRight, Clock3, Layers3, Radar } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import { listScenarios } from "../../services/scenarioService";
import "./SystemsShell.css";
import "./ScenarioCatalog.css";

const ScenarioCatalog = () => {
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listScenarios()
      .then((data) => active && setScenarios(data))
      .catch((requestError) => active && setError(requestError.userMessage || "Scenarios could not be loaded."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  return (
  <div className="systems-page">
    <Header title="Scenarios" />
    <main className="systems-container">
      <p className="systems-eyebrow">Training catalogue</p>
      <h1 className="systems-heading">Choose a system to investigate.</h1>
      <p className="systems-lead">
        Scenarios are versioned training definitions with intentional failures.
        Runtime provisioning and evaluation arrive in later phases.
      </p>

      {loading && <div className="systems-card systems-empty" style={{ marginTop: 32 }}>Loading scenarios…</div>}
      {error && <div className="systems-card systems-empty" style={{ marginTop: 32 }}><h2>Scenario catalogue unavailable</h2><p>{error}</p></div>}

      <div className="scenario-catalog-grid">
        {scenarios.map((scenario) => (
          <article className="systems-card scenario-catalog-card" key={scenario.slug}>
            <div className="scenario-card-topline">
              <span className="systems-preview-badge">Preview</span>
              <span className="scenario-severity">{scenario.severity}</span>
            </div>
            <h2>{scenario.title}</h2>
            <p>{scenario.summary}</p>
            <div className="scenario-card-details">
              <span><Clock3 size={15} /> {scenario.estimatedMinutes} min</span>
              <span><Radar size={15} /> {scenario.difficulty}</span>
              <span><Layers3 size={15} /> {scenario.stack.join(" · ")}</span>
            </div>
            <div className="scenario-competencies">
              {scenario.competencies.map((competency) => (
                <span className="systems-chip" key={competency.key}>{competency.name}</span>
              ))}
            </div>
            <Link
              className="systems-button systems-button-primary"
              to={`/scenarios/${scenario.slug}`}
            >
              View briefing <ArrowRight size={16} />
            </Link>
          </article>
        ))}
      </div>
    </main>
  </div>
  );
};

export default ScenarioCatalog;

