import React from "react";
import { Swords } from "lucide-react";

const ArenaReadyTopics = ({ topics, onStartArena }) => {
  if (!topics.length) {
    return null;
  }

  return (
    <section className="lp-arena-compact" aria-label="Arena-ready practice topics">
      <div>
        <span className="learning-kicker">Arena readiness</span>
        <strong>
          {topics.length} topic{topics.length === 1 ? "" : "s"} ready to pressure test
        </strong>
      </div>
      <div className="lp-arena-compact-actions">
        {topics.map((topic) => (
          <button
            key={topic.concept_id}
            type="button"
            className="lp-arena-ready-item"
            onClick={() => onStartArena(topic)}
          >
            <span>
              <strong>{topic.name}</strong>
              <small>{topic.progress.solved}/{topic.practice_count} solved</small>
            </span>
            <Swords size={14} />
          </button>
        ))}
      </div>
    </section>
  );
};

export default ArenaReadyTopics;
