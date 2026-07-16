import { AlertTriangle, Activity, Radio, TimerReset } from "lucide-react";

const formatMs = (value) => `${Number(value || 0)}ms`;

const TimingCard = ({ title, metric, label }) => (
  <article className="telemetry-card">
    <div>
      <strong>{title}</strong>
      <small>{metric?.sampleSize || 0} samples</small>
    </div>
    <span>{formatMs(metric?.p95)}</span>
    <small>{label}</small>
  </article>
);

const AdminTelemetryPanel = ({ systemPerformance }) => {
  const telemetry = systemPerformance?.telemetry || {};
  const disconnectReasons = telemetry.disconnectReasons || [];
  const slowPracticeByProblem = telemetry.slowPracticeByProblem || [];
  const slowPracticeByConcept = telemetry.slowPracticeByConcept || [];
  const instrumentationGaps = systemPerformance?.instrumentationGaps || [];
  const hasMatchCreation = Number(telemetry.matchCreation?.sampleSize || 0) > 0;
  const hasSocketDelivery = Number(telemetry.socketDelivery?.sampleSize || 0) > 0;
  const hasTelemetry =
    hasMatchCreation ||
    hasSocketDelivery ||
    disconnectReasons.length > 0 ||
    slowPracticeByProblem.length > 0 ||
    slowPracticeByConcept.length > 0 ||
    instrumentationGaps.length > 0;

  if (!hasTelemetry) return null;

  return (
    <section className="decision-panel telemetry-panel">
      <div className="decision-panel-heading">
        <h3>Realtime Telemetry</h3>
        <span>{instrumentationGaps.length} gaps</span>
      </div>

      <div className="telemetry-card-grid">
        {hasMatchCreation && (
          <TimingCard
            title="Match creation"
            metric={telemetry.matchCreation}
            label="p95 startup"
          />
        )}
        {hasSocketDelivery && (
          <TimingCard
            title="Socket delivery"
            metric={telemetry.socketDelivery}
            label="p95 browser ack"
          />
        )}
      </div>

      <div className="telemetry-section-grid">
        {disconnectReasons.length > 0 && (
          <div className="telemetry-section">
            <div className="telemetry-section-title">
              <Radio size={15} />
              <strong>Disconnect reasons</strong>
            </div>
            <div className="telemetry-list">
              {disconnectReasons.map((item) => (
                <span key={item.reason}>
                  <b>{item.reason}</b>
                  {item.count} events
                </span>
              ))}
            </div>
          </div>
        )}

        {slowPracticeByProblem.length > 0 && (
          <div className="telemetry-section">
            <div className="telemetry-section-title">
              <TimerReset size={15} />
              <strong>Slow practice problems</strong>
            </div>
            <div className="telemetry-list">
              {slowPracticeByProblem.slice(0, 4).map((item) => (
                <span key={item.problemId}>
                  <b>{item.title || `Problem ${item.problemId}`}</b>
                  {formatMs(item.p95)} p95 · {item.count} submits
                </span>
              ))}
            </div>
          </div>
        )}

        {slowPracticeByConcept.length > 0 && (
          <div className="telemetry-section">
            <div className="telemetry-section-title">
              <Activity size={15} />
              <strong>Slow practice concepts</strong>
            </div>
            <div className="telemetry-list">
              {slowPracticeByConcept.slice(0, 4).map((item) => (
                <span key={item.conceptId}>
                  <b>Concept {item.conceptId}</b>
                  {formatMs(item.p95)} p95 · {item.count} submits
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {instrumentationGaps.length > 0 && (
        <div className="instrumentation-gaps">
          <div>
            <AlertTriangle size={15} />
            <strong>Instrumentation gaps</strong>
          </div>
          {instrumentationGaps.map((gap) => <span key={gap}>{gap}</span>)}
        </div>
      )}
    </section>
  );
};

export default AdminTelemetryPanel;
