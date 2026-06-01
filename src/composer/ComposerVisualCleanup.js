// src/composer/ComposerVisualCleanup.js
// v148 — Engraving + Visual Editor Cleanup
// Centralizes clean staff rendering policy so the visual editor does not scatter
// "Click", "over", beat guide and debug decisions across JSX.

export const COMPOSER_VISUAL_CLEANUP_VERSION = "v148-engraving-visual-editor-cleanup";

export const CLEAN_STAFF_POLICY = Object.freeze({
  showEmptyHints: "selected",      // never | selected | hover
  showBeatGuides: "selected",      // never | selected | always
  showOverflowText: false,         // use subtle icon/class, not text "over"
  showUnderfilledText: false,
  showDebugVersionLine: true,
  emptyHintLabel: "Nhập",
  overflowLabel: "!",
  measureChromeOpacity: 0.18
});

export function isMeasureSelected(measureIndex, selected = {}) {
  return Number(selected?.measureIndex) === Number(measureIndex);
}

export function shouldShowBeatGuides(measureIndex, selected = {}, policy = CLEAN_STAFF_POLICY) {
  if (policy.showBeatGuides === "always") return true;
  if (policy.showBeatGuides === "never") return false;
  return isMeasureSelected(measureIndex, selected);
}

export function shouldShowEmptyHint(measureIndex, selected = {}, policy = CLEAN_STAFF_POLICY) {
  if (policy.showEmptyHints === "never") return false;
  if (policy.showEmptyHints === "selected") return isMeasureSelected(measureIndex, selected);
  return false;
}

export function measureOverlayClass(measureCell = {}, selected = {}, policy = CLEAN_STAFF_POLICY) {
  const flags = ["composer-clean-overlay-v148"];
  const health = measureCell.health || {};
  if (health.overflow) flags.push("has-overflow");
  if (health.underfilled) flags.push("is-underfilled");
  if (isMeasureSelected(measureCell.measureIndex, selected)) flags.push("is-selected");
  if (shouldShowBeatGuides(measureCell.measureIndex, selected, policy)) flags.push("show-beat-guides");
  return flags.join(" ");
}

export function cleanMeasureHealthGlyph(health = {}, policy = CLEAN_STAFF_POLICY) {
  if (!health?.overflow) return "";
  return policy.showOverflowText ? "over" : policy.overflowLabel;
}

export function cleanStaffRuntimeLabel({
  moduleVersion = "",
  engravingVersion = "",
  rendererVersion = "",
  durationVersion = ""
} = {}) {
  const parts = [
    moduleVersion ? `Module ${moduleVersion}` : "",
    engravingVersion ? `Engraving ${engravingVersion}` : "",
    rendererVersion ? `Renderer ${rendererVersion}` : "",
    durationVersion ? `Duration ${durationVersion}` : ""
  ].filter(Boolean);
  return parts.join(" · ");
}
