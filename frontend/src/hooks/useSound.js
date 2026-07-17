/**
 * useSound.js - Sound Effects Hook
 * --------------------------------
 * Generates simple sounds using Web Audio API.
 * Mute state is managed via a ref checked on every play.
 */

import { useCallback, useRef, useState } from 'react';

const SOUND_MUTED_KEY = "systemsArena.soundMuted";

const useSound = () => {
  const audioContext = useRef(null);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(SOUND_MUTED_KEY) === "true";
    } catch (error) {
      return false;
    }
  });
  const isMuted = useRef(muted);

  const getContext = () => {
    if (!audioContext.current) {
      audioContext.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.current.state === 'suspended') {
      audioContext.current.resume();
    }
    return audioContext.current;
  };

  const playTone = useCallback((frequency, duration, type = 'sine', volume = 0.035) => {
    // ✅ Check mute ref EVERY time
    if (isMuted.current) return;

    try {
      const ctx = getContext();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);

      gainNode.gain.setValueAtTime(volume, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + duration);
    } catch (e) {
      // Silently fail
    }
  }, []);

  const sounds = {
    matchFound: () => {
      playTone(523, 0.08, 'sine', 0.03);
      setTimeout(() => playTone(659, 0.12, 'sine', 0.032), 90);
    },
    phaseChange: () => {
      playTone(740, 0.1, 'triangle', 0.025);
    },
    correct: () => {
      playTone(523, 0.07, 'sine', 0.032);
      setTimeout(() => playTone(784, 0.11, 'sine', 0.035), 75);
    },
    wrong: () => {
      playTone(220, 0.12, 'triangle', 0.025);
    },
    tick: () => {
      // playTone(800, 0.04, 'square', 0.02);
    },
    opponentSubmitted: () => {
      playTone(600, 0.07, 'triangle', 0.025);
    },
    roundEnd: () => {
      playTone(440, 0.09, 'sine', 0.028);
      setTimeout(() => playTone(554, 0.12, 'sine', 0.03), 110);
    },
  };

  /**
   * Toggle mute state
   * @returns {boolean} New mute state
   */
  const toggleMute = useCallback(() => {
    const next = !isMuted.current;
    isMuted.current = next;
    setMuted(next);
    try {
      localStorage.setItem(SOUND_MUTED_KEY, String(next));
    } catch (error) {
      // Ignore storage failures; mute still works for this session.
    }
    return next;
  }, []);

  return { sounds, toggleMute, muted };
};

export default useSound;
