import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import "./ThemeControl.css";

const ThemeControl = ({ compact = false }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const Icon = isDark ? Sun : Moon;
  const nextTheme = isDark ? "light" : "dark";
  return (
    <button className={`theme-control ${compact ? "is-compact" : ""}`} type="button"
      onClick={toggleTheme} aria-label={`Switch to ${nextTheme} theme`} title={`Switch to ${nextTheme} theme`}>
      <Icon size={17} aria-hidden="true" />
      {!compact && <span>{isDark ? "Light theme" : "Dark theme"}</span>}
    </button>
  );
};

export default ThemeControl;
