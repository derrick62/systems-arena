import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Clock3, Server } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Header from "../../components/Header/Header";
import { getScenario, startScenarioSession } from "../../services/scenarioService";
import "./SystemsShell.css";
import "./ScenarioBriefing.css";

const ScenarioBriefing = () => {
  const { scenarioId } = useParams();
  const navigate = useNavigate();
  const [scenario, setScenario] = useState(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let active = true;
    getScenario(scenarioId)
      .then((data) => active && setScenario(data))
      .catch((requestError) => active && setError(requestError.userMessage || "Scenario could not be loaded."));
    return () => { active = false; };
  }, [scenarioId]);

  const startSession = async () => {
    setStarting(true);
    setError("");
    try {
      const session = await startScenarioSession(scenarioId);
      navigate(`/incidents/${session.publicId}`);
    } catch (requestError) {
      setError(requestError.userMessage || "Incident session could not be started.");
      setStarting(false);
    }
  };

  if (error && !scenario) return <div className="systems-page"><Header title="Incident Briefing" /><main className="systems-container"><div className="systems-card systems-empty"><h2>Scenario unavailable</h2><p>{error}</p><Link className="systems-button systems-button-secondary" to="/scenarios">Return to scenarios</Link></div></main></div>;
  if (!scenario) return <div className="systems-page"><Header title="Incident Briefing" /><main className="systems-container">Loading scenario…</main></div>;

  return (
    <div className="systems-page">
      <Header title="Incident Briefing" />
      <main className="systems-container">
        <Link className="briefing-back" to="/scenarios"><ArrowLeft size={15} /> All scenarios</Link>
        <div className="briefing-layout">
          <section>
            <div className="briefing-title-row">
              <span className="systems-preview-badge">Preview incident</span>
              <span className="briefing-severity">{scenario.severity}</span>
            </div>
            <h1 className="systems-heading">{scenario.title}</h1>
            <p className="systems-lead">{scenario.summary}</p>

            <article className="briefing-alert">
              <AlertTriangle size={22} />
              <div>
                <strong>Initial alert</strong>
                <p>{scenario.alert}</p>
              </div>
            </article>

            <div className="briefing-section">
              <h2>Reported impact</h2>
              <p>{scenario.impact}</p>
            </div>

            <div className="briefing-section">
              <h2>Learning objectives</h2>
              <ul>
                {scenario.objectives.map((objective) => (
                  <li key={objective}><CheckCircle2 size={17} /> {objective}</li>
                ))}
              </ul>
            </div>
          </section>

          <aside className="systems-card briefing-sidebar">
            <h2>Scenario profile</h2>
            <dl>
              <div><dt><Clock3 size={16} /> Estimated time</dt><dd>{scenario.estimatedMinutes} minutes</dd></div>
              <div><dt><Server size={16} /> Stack</dt><dd>{scenario.stack.join(", ")}</dd></div>
              <div><dt>Difficulty</dt><dd>{scenario.difficulty}</dd></div>
            </dl>
            <p className="briefing-preview-note">
              This opens a representative workspace. It does not provision services or
              evaluate actions yet.
            </p>
            {error && <p className="briefing-preview-note">{error}</p>}
            <button className="systems-button systems-button-primary" type="button" onClick={startSession} disabled={starting}>
              {starting ? "Finding active session…" : "Start or resume incident"} <ArrowRight size={16} />
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default ScenarioBriefing;

