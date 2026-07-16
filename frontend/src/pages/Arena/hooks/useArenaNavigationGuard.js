import { useCallback, useEffect, useRef } from "react";

const useArenaNavigationGuard = ({
  sessionId,
  sessionDataRef,
  navigating,
  forfeiting,
  showRoundResult,
  showGetReady,
  setShowLeaveArenaModal,
}) => {
  const historyGuardArmedRef = useRef(false);

  const shouldBlockActiveMatchExit = useCallback(() => {
    const status = sessionDataRef.current?.status;
    return Boolean(
      sessionId &&
        status !== "completed" &&
        !navigating &&
        !forfeiting &&
        !showRoundResult &&
        !showGetReady,
    );
  }, [sessionId, sessionDataRef, navigating, forfeiting, showRoundResult, showGetReady]);

  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (!shouldBlockActiveMatchExit()) return;

      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [shouldBlockActiveMatchExit]);

  useEffect(() => {
    if (!shouldBlockActiveMatchExit()) {
      historyGuardArmedRef.current = false;
      return undefined;
    }

    if (!historyGuardArmedRef.current) {
      window.history.pushState(
        { liveCodeArenaGuard: true },
        "",
        window.location.href,
      );
      historyGuardArmedRef.current = true;
    }

    const handlePopState = () => {
      if (!shouldBlockActiveMatchExit()) return;

      window.history.pushState(
        { liveCodeArenaGuard: true },
        "",
        window.location.href,
      );
      setShowLeaveArenaModal(true);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [shouldBlockActiveMatchExit, setShowLeaveArenaModal]);
};

export default useArenaNavigationGuard;
