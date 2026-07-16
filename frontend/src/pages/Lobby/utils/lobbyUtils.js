export const normalizePresenceStatus = (player) => {
  const rawStatus = String(
    player?.presenceStatus ||
      player?.presence_status ||
      player?.availability ||
      player?.status ||
      "",
  ).toLowerCase();

  if (
    player?.in_match ||
    rawStatus === "in_match" ||
    rawStatus === "in-match"
  ) {
    return "in_match";
  }

  if (
    player?.busy ||
    player?.hasPendingChallenge ||
    rawStatus === "busy" ||
    rawStatus === "challenged" ||
    rawStatus === "pending"
  ) {
    return "busy";
  }

  if (rawStatus === "away" || rawStatus === "stale") {
    return "away";
  }

  return "available";
};

export const getPresenceMeta = (status) => {
  switch (status) {
    case "busy":
      return {
        label: "Busy",
        className: "status-busy",
        actionLabel: "Busy",
      };
    case "in_match":
      return {
        label: "In match",
        className: "status-in-match",
        actionLabel: "In Match",
      };
    case "away":
      return {
        label: "Away",
        className: "status-away",
        actionLabel: "Unavailable",
      };
    case "available":
    default:
      return {
        label: "Available",
        className: "status-available",
        actionLabel: "Challenge",
      };
  }
};

export const filterLobbyConcepts = (
  concepts,
  { conceptSearch = "", readyOnly = false } = {},
) => {
  const search = conceptSearch.trim().toLowerCase();

  return concepts.filter((concept) => {
    const problemCount = Number(concept.problem_count || 0);
    const matchesSearch = [concept.name, concept.description]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(search);

    return matchesSearch && (!readyOnly || problemCount > 0);
  });
};

export const getLobbyPlayerStats = (players) => {
  const availablePlayers = players.filter(
    (player) => normalizePresenceStatus(player) === "available",
  ).length;

  return {
    availablePlayers,
    busyPlayers: Math.max(0, players.length - availablePlayers),
  };
};

export const getLobbyStateLabel = ({
  challengedPlayer,
  challenge,
  connected,
  players,
}) => {
  if (!connected) return "Reconnecting";
  if (challenge) return "Challenge received";
  if (challengedPlayer) return "Waiting for response";
  if (players.length > 0) return "Ready to challenge";
  return "Waiting for opponents";
};

export const getChallengeExpiryPercent = ({
  challengeExpirySeconds,
  challengeSecondsLeft,
}) => {
  if (challengeSecondsLeft === null || !challengeExpirySeconds) return 0;

  return Math.max(
    0,
    Math.min(100, (challengeSecondsLeft / challengeExpirySeconds) * 100),
  );
};

export const getPlayerChallengeState = ({
  challengedPlayer,
  connected,
  player,
}) => {
  const presenceStatus = normalizePresenceStatus(player);
  const presenceMeta = getPresenceMeta(presenceStatus);
  const isWaitingOnPlayer = challengedPlayer?.userId === player.userId;
  const canChallenge =
    connected && !challengedPlayer && presenceStatus === "available";
  const challengeLabel = isWaitingOnPlayer
    ? "Waiting..."
    : presenceStatus === "available"
      ? "Challenge"
      : presenceMeta.actionLabel;
  const challengeTitle = isWaitingOnPlayer
    ? `Waiting for ${player.username} to respond`
    : canChallenge
      ? `Challenge ${player.username}`
      : presenceMeta.actionLabel;

  return {
    canChallenge,
    challengeLabel,
    challengeTitle,
    isWaitingOnPlayer,
    presenceMeta,
    presenceStatus,
  };
};
