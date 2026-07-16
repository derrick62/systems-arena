import React from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Clock3, Server } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import Header from "../../components/Header/Header";
import { workerQueueScenario } from "../../data/scenarioPreview";
import "./SystemsShell.css";
import "./ScenarioBriefing.css";

const ScenarioBriefing = () => {
  const { scenarioId } = useParams();

  if (scenarioId !== workerQueueScenario.id) {
    return <Navigate to="/scenarios" replace />;
  }

  return (
    <div className="systems-page">
      <Header title="Incident Briefing" />
      <main className="systems-container">
        <Link className="briefing-back" to="/scenarios"><ArrowLeft size={15} /> All scenarios</Link>
        <div className="briefing-layout">
          <section>
            <div className="briefing-title-row">
              <span className="systems-preview-badge">Preview incident</span>
              <span className="briefing-severity">{workerQueueScenario.severity}</span>
            </div>
            <h1 className="systems-heading">{workerQueueScenario.title}</h1>
            <p className="systems-lead">{workerQueueScenario.summary}</p>

            <article className="briefing-alert">
              <AlertTriangle size={22} />
              <div>
                <strong>Initial alert</strong>
                <p>{workerQueueScenario.alert}</p>
              </div>
            </article>

            <div className="briefing-section">
              <h2>Reported impact</h2>
              <p>{workerQueueScenario.impact}</p>
            </div>

            <div className="briefing-section">
              <h2>Learning objectives</h2>
              <ul>
                {workerQueueScenario.objectives.map((objective) => (
                  <li key={objective}><CheckCircle2 size={17} /> {objective}</li>
                ))}
              </ul>
            </div>
          </section>

          <aside className="systems-card briefing-sidebar">
            <h2>Scenario profile</h2>
            <dl>
              <div><dt><Clock3 size={16} /> Estimated time</dt><dd>{workerQueueScenario.estimatedMinutes} minutes</dd></div>
              <div><dt><Server size={16} /> Stack</dt><dd>{workerQueueScenario.stack.join(", ")}</dd></div>
              <div><dt>Difficulty</dt><dd>{workerQueueScenario.difficulty}</dd></div>
            </dl>
            <p className="briefing-preview-note">
              This opens a representative workspace. It does not provision services or
              evaluate actions yet.
            </p>
            <Link
              className="systems-button systems-button-primary"
              to={`/incidents/preview-${workerQueueScenario.id}`}
            >
              Enter preview workspace <ArrowRight size={16} />
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default ScenarioBriefing;

