import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "lca-theme";
const THEMES = ["light", "dark", "system"];
const ThemeContext = createContext(null);
const readPreference = () => {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
};
const writePreference = (value) => {
  try { localStorage.setItem(STORAGE_KEY, value); } catch { /* Storage can be blocked. */ }
};

const getSystemTheme = () =>
  window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";

export const ThemeProvider = ({ children }) => {
  const [preference, setPreferenceState] = useState(() => {
    const saved = readPreference();
    return THEMES.includes(saved) ? saved : "system";
  });
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const resolvedTheme = preference === "system" ? systemTheme : preference;

  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    const update = (event) => setSystemTheme(event.matches ? "dark" : "light");
    query?.addEventListener?.("change", update);
    return () => query?.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
    writePreference(preference);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor?.setAttribute("content", resolvedTheme === "dark" ? "#090e1a" : "#f5f7fb");
  }, [preference, resolvedTheme]);

  const setPreference = (value) => {
    if (THEMES.includes(value)) setPreferenceState(value);
  };

  const toggleTheme = () => setPreferenceState(resolvedTheme === "dark" ? "light" : "dark");

  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference, toggleTheme }),
    [preference, resolvedTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
};
