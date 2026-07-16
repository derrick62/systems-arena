import React from "react";
import { ArrowLeft, Play } from "lucide-react";
import Header from "../../../../components/Header/Header";
import { getBriefingThreshold, splitObjectives } from "../../utils/learningPathUtils";

const TopicBriefingScreen = ({
  topic,
  onBack,
  onStartPractice,
  onRefresh,
}) => {
  const threshold = getBriefingThreshold(topic);
  const objectives = splitObjectives(topic.learning_objectives);

  return (
    <div className="practice-learning-page product-page-shell">
      <Header title="Practice Mode" onRefresh={onRefresh} />
      <div className="practice-container practice-container-briefing product-container">
        <div className="explanation-card">
          <div className="explanation-topbar">
            <button className="explanation-back" onClick={onBack}>
              <ArrowLeft size={15} />
              Back
            </button>
            <span>{topic.practice_count} problems</span>
          </div>

          <div className="explanation-content">
            <div className="explanation-heading">
              <span className="explanation-kicker">Topic Mission Briefing</span>
              <h1>{topic.name}</h1>
              <p>
                {topic.description ||
                  "This topic builds a focused programming skill that you will practice here before applying it under arena pressure."}
              </p>
            </div>

            <div className="briefing-grid">
              <section className="briefing-panel briefing-panel-primary">
                <span className="briefing-panel-kicker">What this trains</span>
                <h3>Core skills for this topic</h3>
                {objectives.length > 0 ? (
                  <ul className="briefing-objectives">
                    {objectives.map((objective) => (
                      <li key={objective}>{objective}</li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    You will work through focused problems that build the exact thinking needed for this topic.
                  </p>
                )}
              </section>

              <section className="briefing-panel briefing-panel-stat">
                <span className="briefing-panel-kicker">Arena readiness</span>
                <h3>
                  {topic.readiness?.isReady
                    ? "Ready for Arena"
                    : `${threshold}% readiness target`}
                </h3>
                <div className="briefing-facts">
                  <span>{topic.practice_count} ordered practice problems</span>
                  <span>
                    {topic.readiness?.isReady
                      ? "You have enough practice signal to test this concept under pressure."
                      : `${topic.readiness?.remaining || 0} more solved to readiness`}
                  </span>
                </div>
              </section>

              <section className="briefing-panel briefing-panel-stat">
                <span className="briefing-panel-kicker">Arena transfer</span>
                <h3>Same concept, different problems</h3>
                <div className="briefing-facts">
                  <span>{topic.competitive_count || 10} competitive variants</span>
                  <span>Practice prepares the idea, not the exact answer</span>
                </div>
              </section>

              <section className="briefing-panel briefing-panel-wide">
                <span className="briefing-panel-kicker">Recommended approach</span>
                <h3>How to work through this topic</h3>
                <p>
                  Read the prompt, name the pattern, run against visible cases,
                  then submit for the official check. If a solution passes by
                  luck, slow down and explain why it works before moving on.
                </p>
              </section>
            </div>

            {topic.readiness_summary && (
              <div className="briefing-note">{topic.readiness_summary}</div>
            )}

            <div className="explanation-actions">
              <button className="btn btn-secondary" onClick={onBack}>
                <ArrowLeft size={16} />
                Back to Learning Path
              </button>
              <button className="btn btn-primary" onClick={onStartPractice}>
                <Play size={16} />
                Start Practice
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopicBriefingScreen;
