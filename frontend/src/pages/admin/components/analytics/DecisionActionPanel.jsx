const DecisionActionPanel = ({
  countLabel,
  emptyText,
  hideWhenEmpty = false,
  items,
  renderItem,
  title,
}) => {
  if (hideWhenEmpty && items.length === 0) return null;

  return (
    <section className="decision-panel decision-action-panel">
      <div className="decision-panel-heading">
        <h3>{title}</h3>
        <span>{countLabel}</span>
      </div>
      {items.length === 0 ? (
        <p className="muted-section-text">{emptyText}</p>
      ) : (
        <div className="decision-list">{items.map(renderItem)}</div>
      )}
    </section>
  );
};

export default DecisionActionPanel;
