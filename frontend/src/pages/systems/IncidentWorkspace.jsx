import React, { useEffect, useState } from "react";
import { Activity, CheckCircle2, FileCode2, Lightbulb, ScrollText, Server, TerminalSquare } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../../components/Header/Header";
import { abandonIncidentSession, getIncidentSession, getScenarioRuntime, resetScenarioRuntime } from "../../services/scenarioService";
import "./SystemsShell.css";
import "./IncidentWorkspace.css";

const mockLogs = [
  "21:14:02 api     INFO  POST /orders 201 order_id=1842",
  "21:14:04 worker  ERROR Redis connection refused host=redis-primary port=6380",
  "21:14:09 worker  WARN  retrying connection attempt=6 delay_ms=5000",
  "21:14:12 queue   WARN  pending_jobs=247 oldest_job_seconds=731",
];

const IncidentWorkspace = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [hypothesis, setHypothesis] = useState("");
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const [runtime, setRuntime] = useState(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getIncidentSession(sessionId), getScenarioRuntime(sessionId)])
      .then(([sessionData, runtimeData]) => { if (active) { setSession(sessionData); setRuntime(runtimeData); } })
      .catch((requestError) => active && setError(requestError.userMessage || "Incident runtime could not be loaded."));
    return () => { active = false; };
  }, [sessionId]);

  const scenario = session?.scenario;
  const abandon = async () => {
    if (!window.confirm("Abandon this incident session? This attempt cannot be resumed.")) return;
    try {
      await abandonIncidentSession(sessionId, "Learner abandoned the session.");
      navigate("/scenarios");
    } catch (requestError) {
      setError(requestError.userMessage || "Session could not be abandoned.");
    }
  };
  const reset = async () => {
    setResetting(true);
    try {
      setRuntime(await resetScenarioRuntime(sessionId));
      setError("");
    } catch (requestError) {
      setError(requestError.userMessage || "Runtime could not be reset.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="systems-page incident-page">
      <Header title="Incident Workspace" />
      <div className="incident-statusbar">
        <span>{scenario?.severity || "Incident"}</span>
        <strong>{scenario?.title || "Loading incident session…"}</strong>
        <span className="incident-state">{session?.sessionStatus || "Loading"} · {runtime?.provider || "Loading"} runtime</span>
      </div>
      <main className="incident-grid">
        <aside className="incident-panel incident-system-panel">
          <div className="incident-panel-heading"><Server size={16} /> System</div>
          {(runtime?.services || []).map((service) => (
            <div className="service-row" key={service.key}><span>{service.key}</span><b className={`service-${service.health}`}>{service.health}</b></div>
          ))}
          <div className="incident-callout">
            <Activity size={16} />
            <span>Queue depth: {runtime?.queue?.queued ?? "—"} jobs · generation {runtime?.generation ?? "—"}</span>
          </div>
        </aside>

        <section className="incident-panel incident-main-panel">
          <div className="incident-tabs">
            <button className="active"><FileCode2 size={15} /> Configuration</button>
            <button disabled><TerminalSquare size={15} /> Terminal</button>
          </div>
          <pre className="incident-code"><code>{`# order-worker.env
QUEUE_REDIS_HOST=redis-primary
QUEUE_REDIS_PORT=6380
QUEUE_NAME=order-processing
WORKER_CONCURRENCY=4`}</code></pre>
          <div className="incident-preview-lock">
            Controlled editing and terminal actions will be enabled by the scenario runtime.
          </div>
          <div className="incident-notebook">
            <label htmlFor="incident-hypothesis"><Lightbulb size={16} /> Working hypothesis</label>
            <textarea
              id="incident-hypothesis"
              value={hypothesis}
              onChange={(event) => setHypothesis(event.target.value)}
              placeholder="Record what you think is failing and which evidence supports it..."
            />
          </div>
        </section>

        <aside className="incident-panel incident-evidence-panel">
          <div className="incident-panel-heading"><ScrollText size={16} /> Evidence</div>
          <div className="incident-log-viewer">
            {mockLogs.map((line) => <code key={line}>{line}</code>)}
          </div>
          <div className="incident-evidence-summary">
            <strong>Recent change</strong>
            <p>Worker Redis configuration updated 18 minutes ago.</p>
          </div>
        </aside>
      </main>
      <footer className="incident-actionbar">
        <span><CheckCircle2 size={16} /> {error || `Runtime ${runtime?.runtimeIdentity || "loading"} is isolated to this session`}</span>
        <div>
          {session && !["evaluated", "abandoned", "expired", "provision_failed"].includes(session.sessionStatus) && (
            <button type="button" onClick={abandon}>Abandon session</button>
          )}
          <button type="button" onClick={reset} disabled={!runtime || resetting}>{resetting ? "Resetting…" : "Reset runtime"}</button>
          <button disabled>Apply mitigation</button>
          <button disabled>Run verification</button>
          <button disabled>Submit report</button>
        </div>
      </footer>
    </div>
  );
};

export default IncidentWorkspace;

