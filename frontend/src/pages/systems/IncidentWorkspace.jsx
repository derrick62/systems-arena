import React, { useEffect, useState } from "react";
import { Activity, CheckCircle2, FileCode2, ScrollText, Server, TerminalSquare } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../../components/Header/Header";
import { useSocket } from "../../context/SocketContext";
import { abandonIncidentSession, attachIncidentEvidence, getIncidentSession, getScenarioRuntime, listScenarioEvidence, resetScenarioRuntime } from "../../services/scenarioService";
import "./SystemsShell.css";
import "./IncidentWorkspace.css";
import LearnerWorkflowPanel from "./LearnerWorkflowPanel";

const IncidentWorkspace = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const [runtime, setRuntime] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [evidence, setEvidence] = useState([]);
  const [evidenceFilters, setEvidenceFilters] = useState({ search: "", category: "", severity: "" });
  const { socket, connected } = useSocket();

  useEffect(() => {
    let active = true;
    Promise.all([getIncidentSession(sessionId), getScenarioRuntime(sessionId), listScenarioEvidence(sessionId)])
      .then(([sessionData, runtimeData, evidenceData]) => { if (active) { setSession(sessionData); setRuntime(runtimeData); setEvidence(evidenceData); } })
      .catch((requestError) => active && setError(requestError.userMessage || "Incident runtime could not be loaded."));
    return () => { active = false; };
  }, [sessionId]);

  useEffect(() => {
    if (!socket) return undefined;
    const receive = (payload) => {
      if (payload?.publicId !== sessionId || !payload.evidence) return;
      setEvidence((items) => items.some((item) => item.evidenceId === payload.evidence.evidenceId) ? items : [...items, payload.evidence]);
    };
    socket.on("scenario:evidence", receive);
    return () => socket.off("scenario:evidence", receive);
  }, [socket, sessionId]);

  useEffect(() => {
    const timer = setInterval(() => {
      const afterId = evidence.length ? evidence[evidence.length - 1].evidenceId : 0;
      listScenarioEvidence(sessionId, { afterId }).then((items) => {
        if (items.length) setEvidence((current) => [...current, ...items.filter((item) => !current.some((known) => known.evidenceId === item.evidenceId))]);
      }).catch(() => {});
    }, 10000);
    return () => clearInterval(timer);
  }, [sessionId, evidence]);

  const visibleEvidence = evidence.filter((item) => {
    const search = evidenceFilters.search.toLowerCase();
    return (!evidenceFilters.category || item.category === evidenceFilters.category)
      && (!evidenceFilters.severity || item.severity === evidenceFilters.severity)
      && (!search || `${item.message} ${item.source} ${item.correlationId || ""}`.toLowerCase().includes(search));
  });

  const scenario = session?.scenario;
  const workerPort=runtime?.services?.find(service=>service.key==="order-worker")?.details?.configuredRedisPort??"—";
  const recentChange=[...evidence].reverse().find(item=>item.category==="configuration");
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
  const refreshRuntime = () => getScenarioRuntime(sessionId).then(setRuntime).catch(() => {});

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
QUEUE_REDIS_PORT=${workerPort}
QUEUE_NAME=order-processing
WORKER_CONCURRENCY=4`}</code></pre>
          <div className="incident-preview-lock">
            All commands, queries, and mutations are allowlisted and audited by the backend.
          </div>
          <LearnerWorkflowPanel sessionId={sessionId} sessionStatus={session?.sessionStatus} onMessage={setError} onRuntimeChanged={refreshRuntime} />
        </section>

        <aside className="incident-panel incident-evidence-panel">
          <div className="incident-panel-heading"><ScrollText size={16} /> Evidence · {connected ? "live" : "replay"}</div>
          <div className="incident-evidence-filters">
            <input aria-label="Search evidence" placeholder="Search evidence…" value={evidenceFilters.search} onChange={(event) => setEvidenceFilters((value) => ({ ...value, search: event.target.value }))} />
            <select aria-label="Evidence category" value={evidenceFilters.category} onChange={(event) => setEvidenceFilters((value) => ({ ...value, category: event.target.value }))}>
              <option value="">All types</option><option value="log">Logs</option><option value="health">Health</option><option value="metric">Metrics</option><option value="configuration">Configuration</option><option value="deployment">Deployments</option><option value="system_event">Events</option>
            </select>
            <select aria-label="Evidence severity" value={evidenceFilters.severity} onChange={(event) => setEvidenceFilters((value) => ({ ...value, severity: event.target.value }))}>
              <option value="">All levels</option><option value="info">Info</option><option value="warning">Warning</option><option value="error">Error</option><option value="critical">Critical</option>
            </select>
          </div>
          <div className="incident-log-viewer">
            {visibleEvidence.map((item) => <div key={item.evidenceId}><code className={`evidence-${item.severity}`}><time>{new Date(item.occurredAt).toLocaleTimeString()}</time> {item.source} {item.severity.toUpperCase()} {item.message}{item.correlationId ? ` [${item.correlationId}]` : ""}</code><button type="button" onClick={()=>attachIncidentEvidence(sessionId,item.evidenceId).then(()=>setError("Evidence attached to notebook.")).catch(e=>setError(e.userMessage||"Could not attach evidence."))}>Attach</button></div>)}
            {!visibleEvidence.length && <code>No evidence matches the current filters.</code>}
          </div>
          <div className="incident-evidence-summary">
            <strong>Recent change</strong>
            <p>{recentChange?.message||"No configuration change recorded."}</p>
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
        </div>
      </footer>
    </div>
  );
};

export default IncidentWorkspace;

