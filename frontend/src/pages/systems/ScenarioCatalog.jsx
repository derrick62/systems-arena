import React from "react";
import { ArrowRight, Clock3, Layers3, Radar } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import { scenarioPreviews } from "../../data/scenarioPreview";
import "./SystemsShell.css";
import "./ScenarioCatalog.css";

const ScenarioCatalog = () => (
  <div className="systems-page">
    <Header title="Scenarios" />
    <main className="systems-container">
      <p className="systems-eyebrow">Training catalogue</p>
      <h1 className="systems-heading">Choose a system to investigate.</h1>
      <p className="systems-lead">
        Scenarios are reproducible environments with intentional failures. Phase 1
        exposes the product flow as a preview; provisioning and evaluation arrive in
        the scenario-runtime phase.
      </p>

      <div className="scenario-catalog-grid">
        {scenarioPreviews.map((scenario) => (
          <article className="systems-card scenario-catalog-card" key={scenario.id}>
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
                <span className="systems-chip" key={competency}>{competency}</span>
              ))}
            </div>
            <Link
              className="systems-button systems-button-primary"
              to={`/scenarios/${scenario.id}`}
            >
              View briefing <ArrowRight size={16} />
            </Link>
          </article>
        ))}
      </div>
    </main>
  </div>
);

export default ScenarioCatalog;

