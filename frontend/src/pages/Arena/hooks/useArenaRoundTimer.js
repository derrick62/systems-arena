import { useCallback, useEffect, useRef } from "react";

const getServerOffset = (serverNow) => new Date(serverNow).getTime() - Date.now();

export const calculateRoundTime = (time, serverTimeOffset = 0) => {
  if (!time) return null;

  const now = new Date(Date.now() + serverTimeOffset);
  const readingEnd = new Date(time.readingEnd);
  const end = new Date(time.end);

  return {
    total: Math.max(0, Math.floor((end - now) / 1000)),
    reading: Math.max(0, Math.floor((readingEnd - now) / 1000)),
    isReading: now < readingEnd,
    isCoding: now >= readingEnd && now < end,
  };
};

const resolvePhase = (timeSnapshot, phase) => {
  if (!timeSnapshot) return phase.READING;
  if (timeSnapshot.isReading) return phase.READING;
  if (timeSnapshot.isCoding) return phase.CODING;
  return phase.ENDED;
};

const useArenaRoundTimer = ({
  phase: currentPhase,
  phaseConstants,
  setPhase,
  totalTime,
  setTotalTime,
  setReadingTime,
  roundData,
  showRoundResult,
  showGetReady,
  sounds,
  scheduleArenaTimeout,
  onRoundExpiredRef,
}) => {
  const serverTimeOffsetRef = useRef(0);
  const tickPlayedRef = useRef(false);

  const applyServerNow = useCallback((serverNow) => {
    if (!serverNow) return;
    serverTimeOffsetRef.current = getServerOffset(serverNow);
  }, []);

  const resetTimerTick = useCallback(() => {
    tickPlayedRef.current = false;
  }, []);

  const calculateTimeRemaining = useCallback(
    (time) => {
      const timeSnapshot = calculateRoundTime(time, serverTimeOffsetRef.current);
      if (!timeSnapshot) return;

      setTotalTime(timeSnapshot.total);
      setReadingTime(timeSnapshot.reading);

      const nextPhase = resolvePhase(timeSnapshot, phaseConstants);
      setPhase(nextPhase);

      if (nextPhase === phaseConstants.ENDED) {
        onRoundExpiredRef.current?.();
      }
    },
    [onRoundExpiredRef, phaseConstants, setPhase, setReadingTime, setTotalTime],
  );

  useEffect(() => {
    if (showRoundResult || showGetReady) return undefined;

    const timer = setInterval(() => {
      if (roundData?.time) {
        calculateTimeRemaining(roundData.time);
      }
    }, 250);

    return () => clearInterval(timer);
  }, [calculateTimeRemaining, roundData, showGetReady, showRoundResult]);

  useEffect(() => {
    if (
      currentPhase === phaseConstants.CODING &&
      totalTime <= 5 &&
      totalTime > 0
    ) {
      if (!tickPlayedRef.current) {
        sounds.tick();
        tickPlayedRef.current = true;

        scheduleArenaTimeout(() => {
          tickPlayedRef.current = false;
        }, 1000);
      }
    }
  }, [currentPhase, phaseConstants, scheduleArenaTimeout, sounds, totalTime]);

  useEffect(() => {
    if (
      currentPhase === phaseConstants.CODING &&
      roundData &&
      !showRoundResult
    ) {
      sounds.phaseChange();
    }
  }, [currentPhase, phaseConstants, roundData, showRoundResult, sounds]);

  return {
    applyServerNow,
    calculateTimeRemaining,
    resetTimerTick,
  };
};

export default useArenaRoundTimer;
