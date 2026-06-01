// src/composer/ComposerProjectVersion.js
// v176 — Audio To Score isolated module shell.
// Single user-facing version source for Score Studio so old phase markers do not leak into the UI.

export const SCORE_STUDIO_VERSION = "v178";
export const SCORE_STUDIO_PHASE = "MuseScore Page Staff Engraving Reset";
export const SCORE_STUDIO_LABEL = `Score Studio ${SCORE_STUDIO_VERSION} / ${SCORE_STUDIO_PHASE}`;

export const SCORE_STUDIO_CAPABILITIES = Object.freeze([
  "Internal SMUFL engraving",
  "Layout / spacing / collision",
  "Voice / beam / tuplet",
  "Symbol attachment",
  "True note input",
  "Selection / inspector edit",
  "MusicXML roundtrip",
  "Page / print layout",
  "Playback sync",
  "Golden QA",
  "Advanced palette",
  "SVG / PDF / PNG export",
  "Large score mode",
  "Real QA stabilization",
  "Editor usability guard",
  "Isolated Audio To Score module",
  "Palette staff hit-test cleanup",
  "Stable edit grid",
  "150% larger staff and notation",
  "MuseScore-like palette interaction",
  "Unified preview/drop/direct note entry",
  "Real-world palette bug fix pack",
  "Interaction debug overlay QA",
  "Symbol drag attachment workflow",
  "True caret keyboard workflow",
  "MuseScore-like score interaction pro",
  "Unified score pointer/anchor lifecycle",
  "Preview/drop/apply parity guard",
  "MuseScore-like white page staff layout",
  "Grand staff brace/bracket + Pno. opening",
  "Notation-region hit-test parity",
]);

export function scoreStudioRuntimeBadge() {
  return `${SCORE_STUDIO_LABEL} · ${SCORE_STUDIO_CAPABILITIES.length} modules`;
}
