export const hasValue = (value) =>
  value !== undefined && value !== null && value !== "";

export const pickFirstValue = (...values) => values.find(hasValue);

export const idsEqual = (a, b) => {
  if (!hasValue(a) || !hasValue(b)) return false;
  return String(a) === String(b);
};

export const resolveMatchWinnerId = (data = {}, session = {}, isSolo = false) => {
  const explicitWinner = pickFirstValue(
    data.matchWinner,
    data.matchWinnerId,
    data.match_winner,
    data.match_winner_id,
    data.winner_id,
    data.session?.winner_id,
    data.session?.winnerId,
    session.winner_id,
    session.winnerId,
  );

  if (hasValue(explicitWinner)) {
    return explicitWinner;
  }

  const roundWinner = pickFirstValue(data.winnerId, data.roundWinnerId);

  if (hasValue(roundWinner)) {
    return roundWinner;
  }

  const player1Lives = pickFirstValue(data.player1Lives, data.player1_lives);
  const player2Lives = pickFirstValue(data.player2Lives, data.player2_lives);

  const player1Id = pickFirstValue(session.player1_id, session.player1Id);
  const player2Id = pickFirstValue(session.player2_id, session.player2Id);

  if (hasValue(player1Lives) && hasValue(player2Lives)) {
    const p1 = Number(player1Lives);
    const p2 = Number(player2Lives);

    if (!Number.isNaN(p1) && !Number.isNaN(p2)) {
      if (isSolo) {
        return p1 > 0 ? player1Id : null;
      }

      if (p1 > p2) return player1Id;
      if (p2 > p1) return player2Id;
    }
  }

  return null;
};

export const buildFinalMatchCopy = ({ winnerId, userId, isSolo }) => {
  if (isSolo) {
    if (idsEqual(winnerId, userId)) {
      return {
        result: "Won",
        message: "Congratulations! You completed the practice match!",
      };
    }

    return {
      result: "Lost",
      message: "You ran out of lives. Better luck next practice!",
    };
  }

  if (!hasValue(winnerId)) {
    return {
      result: "Draw",
      message: "It's a draw! Well played.",
    };
  }

  if (idsEqual(winnerId, userId)) {
    return {
      result: "Won",
      message: "Congratulations! You won the match!",
    };
  }

  return {
    result: "Lost",
    message: "Better luck next time!",
  };
};

export const normalizeRoundOutcome = (outcome) => {
  if (!outcome) return "ended";
  return String(outcome).replace(/_/g, " ");
};

export const buildRoundReflection = ({ data, problem, roundData, userId }) => {
  const winnerId = pickFirstValue(data.winnerId, data.roundWinnerId);
  const roundNumber = pickFirstValue(
    data.roundNumber,
    roundData?.roundNumber,
    roundData?.round_number,
  );
  const userWonRound = idsEqual(winnerId, userId);
  const noWinner =
    data.outcome === "timeout" ||
    data.outcome === "timeout_solo" ||
    data.outcome === "both_failed" ||
    data.outcome === "failed_solo" ||
    !hasValue(winnerId);

  return {
    roundNumber: roundNumber || null,
    problemTitle: problem?.title || roundData?.title || "Arena problem",
    concept: problem?.concept || problem?.concept_name || roundData?.concept || "Arena",
    outcome: normalizeRoundOutcome(data.outcome),
    result: noWinner ? "missed" : userWonRound ? "won" : "lost",
    note: noWinner
      ? "No clean solve before the round ended."
      : userWonRound
        ? "You found the accepted solution first."
        : "Opponent found the accepted solution first.",
  };
};

export const buildMatchReflection = ({
  result,
  message,
  rewards,
  rounds,
  problem,
  session,
  isSolo,
}) => {
  const concept =
    problem?.concept ||
    problem?.concept_name ||
    rounds.find((round) => round.concept)?.concept ||
    "Arena";
  const wins = rounds.filter((round) => round.result === "won").length;
  const losses = rounds.filter((round) => round.result === "lost").length;
  const missed = rounds.filter((round) => round.result === "missed").length;
  const cleanSolves = wins;
  const totalRoundsPlayed = rounds.length;

  let focus = "Review the concept, then run one focused practice problem before another match.";
  if (result === "Won") {
    focus = "Review what worked, then pressure test the same concept again or move to a harder topic.";
  } else if (missed > 0) {
    focus = "Start with practice recovery: trace one missed round and solve a slower version before returning to arena.";
  } else if (losses > wins) {
    focus = "Train accuracy first. Solve a few practice problems in this concept before chasing speed.";
  }

  return {
    result,
    message,
    rewards,
    concept,
    isSolo,
    sessionId: pickFirstValue(session?.sessionId, session?.session_id),
    totals: {
      rounds: totalRoundsPlayed,
      cleanSolves,
      wins,
      losses,
      missed,
    },
    rounds,
    focus,
  };
};

export const getRoundCopy = (data, userId) => {
  const outcome = data.outcome || (data.winnerId ? "correct" : "timeout");

  if (outcome === "both_failed") {
    return {
      title: "Both Failed",
      label: "No accepted solution",
      reason:
        "Both players submitted incorrect solutions, so the round ended immediately.",
      isPositive: false,
    };
  }

  if (outcome === "failed_solo") {
    return {
      title: "Round Failed",
      label: "No accepted solution",
      reason: "Your submission did not pass, so the solo round ended.",
      isPositive: false,
    };
  }

  if (outcome === "timeout" || outcome === "timeout_solo") {
    return {
      title: "Time Expired",
      label: "No accepted solution",
      reason: "No accepted solution was submitted before the timer ended.",
      isPositive: false,
    };
  }

  if (idsEqual(data.winnerId, userId)) {
    return {
      title: "Round Won",
      label: "You solved first",
      reason: "Your accepted solution ended the round before your opponent.",
      isPositive: true,
    };
  }

  return {
    title: "Round Lost",
    label: "Opponent solved first",
    reason: "Your opponent submitted an accepted solution first.",
    isPositive: false,
  };
};
