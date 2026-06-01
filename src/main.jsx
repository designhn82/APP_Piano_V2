import React from "react";
import { createRoot } from "react-dom/client";
import PlaybackLab from "./ui/PlaybackLab.jsx";
import "./styles.css";

const BUILD_VERSION = "v102-clean-import-waterfall-console-fix";
window.__PIANO_ENGINE_BUILD_VERSION__ = BUILD_VERSION;

const QUIET_CONSOLE_PATTERNS = [
  /SkyBottomLineBatchCalculator(?:Back)? ended: width not > 0 in measure/i
];

function installConsoleNoiseFilter() {
  const wrap = (level) => {
    const original = console[level]?.bind(console);
    if (!original || console[`__pianoWrapped_${level}`]) return;
    console[`__pianoWrapped_${level}`] = true;
    console[level] = (...args) => {
      const joined = args.map((item) => {
        if (typeof item === "string") return item;
        try { return JSON.stringify(item); } catch { return String(item); }
      }).join(" ");
      if (QUIET_CONSOLE_PATTERNS.some((pattern) => pattern.test(joined))) return;
      original(...args);
    };
  };
  wrap("warn");
}

installConsoleNoiseFilter();


async function clearOldDevCaches() {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.includes("piano-engine") || key.includes("vite") || key.includes("workbox")).map((key) => caches.delete(key)));
    }
  } catch (err) {
    console.warn("Cache cleanup skipped", err);
  }
}

async function setupPwaServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const isLocalDev = ["localhost", "127.0.0.1", "0.0.0.0"].includes(window.location.hostname) || window.location.port === "5173";

  // Dev server must never be controlled by a stale PWA service worker. Stale SW
  // was the reason the browser kept loading the old PixiWaterfall module and
  // still reported Invalid Hook Call after the source had been replaced.
  if (isLocalDev) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((reg) => reg.unregister()));
    await clearOldDevCaches();
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`/sw.js?build=${encodeURIComponent(BUILD_VERSION)}`).catch((err) => {
      console.warn("PWA service worker registration failed", err);
    });
  });
}

createRoot(document.getElementById("root")).render(<PlaybackLab />);
setupPwaServiceWorker();
