const PracticeCompletionScreen = ({
  concept,
  onCompete,
  onContinueLearning,
  problemsCount,
}) => (
  <div className="practice-arena-page">
    <div className="completion-overlay">
      <div className="completion-card">
        <h1>Concept Mastered!</h1>
        <h2>{concept?.name}</h2>
        <p className="completion-stats">
          You solved all {problemsCount} problems in this topic.
        </p>

        <div className="completion-skills">
          <h3>What you've learned:</h3>
          <p>
            {concept?.description ||
              "You have demonstrated mastery of this concept through hands-on practice."}
          </p>
        </div>

        <div className="completion-divider">
          <span>What's next?</span>
        </div>

        <div className="completion-options">
          <div className="completion-option">
            <h3>Continue Learning</h3>
            <p>Move on to the next topic in your learning path.</p>
            <button className="btn btn-primary" onClick={onContinueLearning}>
              Back to Learning Path
            </button>
          </div>

          <div className="completion-option option-compete">
            <h3>Ready to Compete?</h3>
            <p>
              Test your {concept?.name} skills against another player in a real
              match!
            </p>
            <button className="btn btn-compete" onClick={onCompete}>
              Compete in {concept?.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default PracticeCompletionScreen;
