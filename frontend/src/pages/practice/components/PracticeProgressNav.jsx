const PracticeProgressNav = ({
  currentIndex,
  onGoNext,
  onGoPrevious,
  onSelectProblem,
  problems,
}) => (
  <div className="pa-sidebar-nav">
    <button
      className="btn btn-secondary btn-sm"
      onClick={onGoPrevious}
      disabled={currentIndex === 0}
    >
      ◀ Previous
    </button>

    <div className="pa-progress-dots" aria-label="Practice problem progress">
      {problems.map((problem, index) => (
        <button
          key={problem.problem_id}
          className={`pa-dot ${index === currentIndex ? "active" : ""} ${
            problem.user_progress?.status === "solved" ? "solved" : ""
          } ${problem.user_progress?.status === "skipped" ? "skipped" : ""}`}
          onClick={() => onSelectProblem(index)}
          title={`Problem ${index + 1}: ${
            problem.user_progress?.status || "not attempted"
          }`}
        >
          {index + 1}
        </button>
      ))}
    </div>

    <button
      className="btn btn-secondary btn-sm"
      onClick={onGoNext}
      disabled={currentIndex >= problems.length - 1}
    >
      Next ▶
    </button>
  </div>
);

export default PracticeProgressNav;
