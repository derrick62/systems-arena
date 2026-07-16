import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { appEnv } from "../config/env";

const ROUTE_BUDGETS_MS = [
  { pattern: /^\/dashboard$/, warnMs: 700, name: "dashboard" },
  { pattern: /^\/admin(?:\/|$)/, warnMs: 900, name: "admin" },
  { pattern: /^\/practice(?:\/|$)/, warnMs: 900, name: "practice" },
  { pattern: /^\/lobby$/, warnMs: 700, name: "lobby" },
  { pattern: /^\/arena$/, warnMs: 1200, name: "arena" },
];

const getRouteBudget = (pathname) =>
  ROUTE_BUDGETS_MS.find((budget) => budget.pattern.test(pathname)) || {
    warnMs: 1000,
    name: "route",
  };

export function RoutePerformanceTracker() {
  const location = useLocation();

  useEffect(() => {
    if (!appEnv.isDevelopment || typeof performance === "undefined") return undefined;

    const startedAt = performance.now();
    const budget = getRouteBudget(location.pathname);
    let frameId = 0;

    frameId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const routeMs = Math.round(performance.now() - startedAt);
        const payload = {
          route: location.pathname,
          routeBudget: budget.name,
          routeMs,
          warnMs: budget.warnMs,
        };

        if (routeMs > budget.warnMs) {
          console.warn("Route exceeded performance budget", payload);
        } else {
          console.info("Route timing", payload);
        }
      });
    });

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [location.pathname]);

  return null;
}
