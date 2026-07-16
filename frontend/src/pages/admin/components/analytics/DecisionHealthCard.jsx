const DecisionHealthCard = ({ Icon, title, status, metric, label, action, statusClass, formatStatus }) => (
  <article className="decision-health-card">
    <div className="decision-card-topline">
      <Icon size={18} />
      <span className={statusClass(status)}>{formatStatus(status)}</span>
    </div>
    <h3>{title}</h3>
    <div className="decision-metric-row">
      <span>{metric}</span>
      <small>{label}</small>
    </div>
    <p>{action}</p>
  </article>
);

export default DecisionHealthCard;
