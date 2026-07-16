export const ACTIVE_ARENA_KEY = "livecode.activeArena";

export const readStoredArenaContext = () => {
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_ARENA_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
};

export const writeStoredArenaContext = (context) => {
  try {
    if (!context?.sessionId) return;
    window.sessionStorage.setItem(ACTIVE_ARENA_KEY, JSON.stringify(context));
  } catch (error) {
    // sessionStorage can be unavailable in some browser/privacy contexts.
    // Backend active-match recovery still protects the important path.
  }
};

export const clearStoredArenaContext = () => {
  try {
    window.sessionStorage.removeItem(ACTIVE_ARENA_KEY);
  } catch (error) {
    // no-op
  }
};
