import { memo, useMemo } from "react";
import ConfirmModal from "../../../components/ConfirmModal";

const ArenaModals = ({
  showForfeitModal,
  showLeaveArenaModal,
  showLanguageChangeModal,
  showStarterSubmitModal,
  forfeiting,
  roundNumber,
  totalRounds,
  solo,
  opponent,
  onConfirmForfeit,
  onCancelForfeit,
  onCancelLeaveArena,
  onConfirmLanguageChange,
  onCancelLanguageChange,
  onConfirmStarterSubmit,
  onCancelStarterSubmit,
}) => {
  const matchDetails = useMemo(
    () => [
      { label: "Round", value: `${roundNumber || 1}/${totalRounds}` },
      {
        label: "Opponent",
        value: solo ? "System" : opponent || "Opponent",
      },
    ],
    [opponent, roundNumber, solo, totalRounds],
  );

  return (
    <>
      <ConfirmModal
        open={showForfeitModal}
        title="Forfeit Match"
        message="This will leave the arena and count as a loss."
        details={matchDetails}
        confirmLabel={forfeiting ? "Forfeiting..." : "Forfeit Match"}
        variant="danger"
        onConfirm={onConfirmForfeit}
        onCancel={onCancelForfeit}
      />

      <ConfirmModal
        open={showLeaveArenaModal}
        title="Leave Active Match?"
        message="You are still in a live arena match. Leaving now should be treated as a forfeit so the match can end cleanly."
        details={matchDetails}
        confirmLabel={forfeiting ? "Forfeiting..." : "Forfeit and Leave"}
        cancelLabel="Stay in Arena"
        variant="danger"
        onConfirm={onConfirmForfeit}
        onCancel={onCancelLeaveArena}
      />

      <ConfirmModal
        open={showLanguageChangeModal}
        title="Replace Current Code?"
        message="Changing language will replace the code in your editor with the starter template."
        confirmLabel="Replace Code"
        cancelLabel="Keep Current Code"
        variant="danger"
        onConfirm={onConfirmLanguageChange}
        onCancel={onCancelLanguageChange}
      />

      <ConfirmModal
        open={showStarterSubmitModal}
        title="Submit Starter Code?"
        message="This looks like unchanged starter code. You only get one official submission for this round."
        confirmLabel="Submit Anyway"
        cancelLabel="Keep Editing"
        variant="danger"
        onConfirm={onConfirmStarterSubmit}
        onCancel={onCancelStarterSubmit}
      />
    </>
  );
};

export default memo(ArenaModals);
