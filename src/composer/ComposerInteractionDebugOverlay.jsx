// src/composer/ComposerInteractionDebugOverlay.jsx
// v176.6 — Interaction Debug Overlay + QA
import React from "react";
import {
  INTERACTION_DEBUG_OVERLAY_VERSION,
  buildInteractionDebugSnapshot,
  auditInteractionDebugSnapshot
} from "./ComposerInteractionDebugOverlayCore.js";

export { INTERACTION_DEBUG_OVERLAY_VERSION, buildInteractionDebugSnapshot, auditInteractionDebugSnapshot };

export default function ComposerInteractionDebugOverlay({ enabled = false, snapshot = null }) {
  if (!enabled || !snapshot) return null;
  return (
    <div className="composer-interaction-debug-overlay-v1766" data-version={INTERACTION_DEBUG_OVERLAY_VERSION}>
      <b>Interaction QA</b>
      <span>Tool: {snapshot.tool?.label || snapshot.tool?.type || "none"}</span>
      <span>Preview: {snapshot.preview ? `ô ${Number(snapshot.preview.measureIndex || 0) + 1} · staff ${snapshot.preview.staff} · tick ${Math.round(snapshot.preview.tick || 0)}` : "none"}</span>
      <span>Caret: {snapshot.caret ? `ô ${Number(snapshot.caret.measureIndex || 0) + 1} · ${snapshot.caret.durationId} · tick ${Math.round(snapshot.caret.tick || 0)}` : "none"}</span>
    </div>
  );
}
