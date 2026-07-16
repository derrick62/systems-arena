import { useEffect } from "react";

const useLobbyMatchCountdown = ({ countdown, matchInfoRef, navigate, setCountdown }) => {
  useEffect(() => {
    if (!countdown || countdown.seconds <= 0) return undefined;

    const timer = setInterval(() => {
      setCountdown((prev) => ({ ...prev, seconds: prev.seconds - 1 }));
    }, 1000);

    return () => clearInterval(timer);
  }, [countdown, setCountdown]);

  useEffect(() => {
    if (!countdown || countdown.seconds > 0 || !matchInfoRef.current) {
      return;
    }

    const info = matchInfoRef.current;
    navigate("/arena", {
      state: {
        sessionId: info.sessionId,
        opponent: info.opponent,
        solo: info.solo || false,
      },
    });
  }, [countdown, matchInfoRef, navigate]);
};

export default useLobbyMatchCountdown;
