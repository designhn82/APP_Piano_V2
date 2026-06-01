// src/composer/ComposerInteractionDebugOverlayCore.js
// v176.6 — Interaction Debug Overlay core helpers.
export const INTERACTION_DEBUG_OVERLAY_VERSION = "v176.6-interaction-debug-overlay-qa-pro";

export function buildInteractionDebugSnapshot({ state = {}, activeTool = null, palettePreview = null, selection = {}, caret = null, lastDrop = null } = {}) {
  const tool = activeTool || palettePreview?.tool || lastDrop?.tool || null;
  return {
    version: INTERACTION_DEBUG_OVERLAY_VERSION,
    title: state.title || "Score",
    measures: state.measures?.length || 0,
    tool: tool ? { id: tool.id, type: tool.type, label: tool.label || tool.value || tool.symbol } : null,
    preview: palettePreview ? {
      measureIndex: palettePreview.measureIndex,
      staff: palettePreview.staff,
      tick: palettePreview.tick,
      beatRatio: palettePreview.beatRatio,
      pitch: palettePreview.pitch,
      action: palettePreview.action || palettePreview.staffAction
    } : null,
    selection,
    caret: caret ? { measureIndex: caret.measureIndex, staff: caret.staff, tick: caret.tick, durationId: caret.durationId, pitch: caret.pitch } : null,
    lastDrop: lastDrop ? { measureIndex: lastDrop.measureIndex, staff: lastDrop.staff, tick: lastDrop.tick, pitch: lastDrop.pitch, action: lastDrop.staffAction } : null
  };
}

export function auditInteractionDebugSnapshot(snapshot = {}) {
  const issues = [];
  if (snapshot.preview && snapshot.lastDrop) {
    if (snapshot.preview.measureIndex !== snapshot.lastDrop.measureIndex) issues.push("preview/drop measure mismatch");
    if (snapshot.preview.staff !== snapshot.lastDrop.staff) issues.push("preview/drop staff mismatch");
    if (Math.abs(Number(snapshot.preview.tick || 0) - Number(snapshot.lastDrop.tick || 0)) > 1) issues.push("preview/drop tick mismatch");
  }
  return { ok: issues.length === 0, version: INTERACTION_DEBUG_OVERLAY_VERSION, issues, snapshot };
}
