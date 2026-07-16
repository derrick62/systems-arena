import { Search, Send } from "lucide-react";

const ChallengeSetupModal = ({
  conceptSearch,
  filteredConcepts,
  onClose,
  onConceptSearchChange,
  onConfirm,
  onReadyOnlyChange,
  onSelectConcept,
  pendingChallenge,
  readyOnly,
  selectedConcept,
  selectedConceptCount,
  selectedConceptName,
}) => (
  <div className="modal-overlay" onClick={onClose}>
    <div
      className="concept-modal challenge-setup-modal"
      onClick={(event) => event.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-setup-title"
    >
      <div className="concept-modal-header">
        <div className="concept-modal-title">
          <span className="concept-modal-avatar">
            {String(pendingChallenge?.username || "P")
              .slice(0, 1)
              .toUpperCase()}
          </span>
          <div>
            <span className="concept-modal-kicker">Challenge Setup</span>
            <h3 id="challenge-setup-title">
              Challenge {pendingChallenge?.username || "Player"}
            </h3>
            <p>Choose the topic for this match invitation.</p>
          </div>
        </div>

        <button
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close challenge setup"
        >
          Close
        </button>
      </div>

      <div className="challenge-setup-layout">
        <section className="concept-browser-panel">
          <div className="concept-browser-heading">
            <div>
              <span className="concept-modal-kicker">Choose Topic</span>
              <h4>Match topic</h4>
            </div>
            <span className="concept-count-pill">
              {filteredConcepts.length} topic
              {filteredConcepts.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="concept-modal-controls">
            <label className="concept-search-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={conceptSearch}
                onChange={(event) => onConceptSearchChange(event.target.value)}
                placeholder="Search topics"
                aria-label="Search challenge topics"
              />
            </label>

            <label className="concept-filter-toggle">
              <input
                type="checkbox"
                checked={readyOnly}
                onChange={(event) => onReadyOnlyChange(event.target.checked)}
              />
              <span>Playable only</span>
            </label>
          </div>

          <div className="concept-picker">
            <button
              type="button"
              className={`concept-option concept-option-random ${
                !selectedConcept ? "selected" : ""
              }`}
              onClick={() => onSelectConcept(null)}
            >
              <span className="concept-option-check" aria-hidden="true" />
              <span className="concept-option-copy">
                <strong>Random topic</strong>
                <small>
                  Let the arena choose a fair available problem for quick
                  matchmaking.
                </small>
              </span>
              <span className="concept-option-count">Auto</span>
            </button>

            {filteredConcepts.length === 0 && (
              <div className="concept-picker-empty">
                No topics match those filters.
              </div>
            )}

            {filteredConcepts.map((concept) => {
              const problemCount = Number(concept.problem_count || 0);
              const unavailable = problemCount <= 0;

              return (
                <button
                  type="button"
                  key={concept.concept_id}
                  className={`concept-option ${
                    selectedConcept?.concept_id === concept.concept_id
                      ? "selected"
                      : ""
                  } ${unavailable ? "is-disabled" : ""}`}
                  onClick={() => !unavailable && onSelectConcept(concept)}
                  disabled={unavailable}
                >
                  <span className="concept-option-check" aria-hidden="true" />
                  <span className="concept-option-copy">
                    <strong>{concept.name}</strong>
                    {concept.description && <small>{concept.description}</small>}
                  </span>
                  <span className="concept-option-count">
                    {unavailable
                      ? "No problems"
                      : `${problemCount} problem${problemCount === 1 ? "" : "s"}`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="match-summary-panel">
          <div className="match-summary-card">
            <span className="concept-modal-kicker">Match Summary</span>

            <div className="summary-opponent">
              <span className="summary-avatar">
                {String(pendingChallenge?.username || "P")
                  .slice(0, 1)
                  .toUpperCase()}
              </span>
              <div>
                <span>Opponent</span>
                <strong>{pendingChallenge?.username || "Player"}</strong>
              </div>
            </div>

            <div className="summary-divider" />

            <div className="summary-block">
              <span>Selected topic</span>
              <strong>{selectedConceptName}</strong>
              <small>
                {selectedConcept
                  ? `${selectedConceptCount} available problem${
                      selectedConceptCount === 1 ? "" : "s"
                    }`
                  : "The arena will choose from available competitive problems."}
              </small>
            </div>

            <div className="summary-note">
              <strong>What happens next</strong>
              <span>
                The player receives a challenge invite and has a short window to
                respond before it expires.
              </span>
            </div>

            <div className="concept-modal-actions">
              <button className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={onConfirm}
                disabled={!pendingChallenge}
              >
                <Send size={16} />
                Send Challenge
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>
);

export default ChallengeSetupModal;
