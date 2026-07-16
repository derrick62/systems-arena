const AdminSystemPerformancePanel = ({ systemPerformance }) => {
  const slowestProblems = systemPerformance?.slowestProblems || [];
  const hasSamples = Number(systemPerformance?.sampleSize || 0) > 0;

  if (!hasSamples && slowestProblems.length === 0) return null;

  return (
    <section className="decision-panel system-performance-panel">
      <div className="decision-panel-heading">
        <h3>Judge Performance</h3>
        <span>{systemPerformance?.sampleSize || 0} samples</span>
      </div>
      {hasSamples && (
        <div className="performance-grid">
          <span><b>{systemPerformance?.queueMs?.p95 || 0}ms</b> Queue p95</span>
          <span><b>{systemPerformance?.executionMs?.p95 || 0}ms</b> Execution p95</span>
          <span><b>{systemPerformance?.compileMs?.p95 || 0}ms</b> Compile p95</span>
          <span><b>{systemPerformance?.runMs?.p95 || 0}ms</b> Run p95</span>
        </div>
      )}
      {slowestProblems.length > 0 && (
        <div className="slow-problem-list">
          {slowestProblems.slice(0, 4).map((item) => (
            <span key={item.problemId}>
              <strong>{item.title}</strong>
              {item.avgExecutionMs}ms avg
            </span>
          ))}
        </div>
      )}
    </section>
  );
};

export default AdminSystemPerformancePanel;
