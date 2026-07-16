import { useCallback, useEffect, useMemo, useState } from "react";
import { filterLobbyConcepts } from "../utils/lobbyUtils";

const useLobbyChallengeSetup = ({
  api,
  setChallengedPlayer,
  socket,
}) => {
  const [concepts, setConcepts] = useState([]);
  const [showConceptModal, setShowConceptModal] = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const [selectedConcept, setSelectedConcept] = useState(null);
  const [conceptSearch, setConceptSearch] = useState("");
  const [readyOnly, setReadyOnly] = useState(false);

  const fetchConcepts = useCallback(async () => {
    try {
      const response = await api.getDeduped("/api/lobby/concepts");
      setConcepts(response.data.data);
    } catch (err) {
      console.error("Failed to load concepts:", err);
    }
  }, [api]);

  useEffect(() => {
    fetchConcepts();
  }, [fetchConcepts]);

  const openChallengeSetup = useCallback((playerId, playerName) => {
    setPendingChallenge({ userId: playerId, username: playerName });
    setSelectedConcept(null);
    setConceptSearch("");
    setReadyOnly(false);
    setShowConceptModal(true);
  }, []);

  const closeChallengeSetup = useCallback(() => {
    setShowConceptModal(false);
  }, []);

  const confirmChallenge = useCallback(() => {
    if (!pendingChallenge || !socket) return;

    const concept = selectedConcept || { concept_id: null, name: "Random" };

    setChallengedPlayer({
      userId: pendingChallenge.userId,
      username: pendingChallenge.username,
      conceptName: concept.name,
    });
    setShowConceptModal(false);

    socket.emit("lobby:challenge", {
      toUserId: pendingChallenge.userId,
      conceptId: concept.concept_id,
      conceptName: concept.name,
    });

    setPendingChallenge(null);
  }, [pendingChallenge, selectedConcept, setChallengedPlayer, socket]);

  const selectedConceptName = selectedConcept?.name || "Random topic";
  const selectedConceptCount = selectedConcept
    ? Number(selectedConcept.problem_count || 0)
    : null;
  const filteredConcepts = useMemo(
    () =>
      filterLobbyConcepts(concepts, {
        conceptSearch,
        readyOnly,
      }),
    [conceptSearch, concepts, readyOnly],
  );

  return {
    closeChallengeSetup,
    conceptSearch,
    confirmChallenge,
    filteredConcepts,
    openChallengeSetup,
    pendingChallenge,
    readyOnly,
    selectedConcept,
    selectedConceptCount,
    selectedConceptName,
    setConceptSearch,
    setReadyOnly,
    setSelectedConcept,
    showConceptModal,
  };
};

export default useLobbyChallengeSetup;
