"use client";

import { useEffect } from "react";

const FLAG = "sdh-css-recover";

/**
 * Production-only: if the compiled stylesheet never arrived (stale HTML after
 * redeploy), hard-reload once. Disabled in development — forced reloads during
 * HMR corrupt webpack module maps and surface
 * `__webpack_modules__[moduleId] is not a function`.
 */
export function StyleRecovery() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;

    let cancelled = false;

    function stylesMissing(): boolean {
      const bundle = getComputedStyle(document.documentElement).getPropertyValue("--sdh-bundle").trim();
      if (bundle !== "1") return true;

      const probe = document.createElement("div");
      probe.className = "bg-paper";
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:absolute;left:-9999px;top:0;width:1px;height:1px;pointer-events:none;";
      document.body.appendChild(probe);
      const bg = getComputedStyle(probe).backgroundColor.replace(/\s+/g, "");
      probe.remove();
      return bg !== "rgb(239,231,217)";
    }

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        if (!stylesMissing()) {
          sessionStorage.removeItem(FLAG);
          return;
        }
        if (sessionStorage.getItem(FLAG) === "1") return;
        sessionStorage.setItem(FLAG, "1");
        window.location.reload();
      } catch {
        // Ignore private-mode / storage failures.
      }
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}
