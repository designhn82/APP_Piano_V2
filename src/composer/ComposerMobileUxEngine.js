// src/composer/ComposerMobileUxEngine.js
// v128 — Tablet / Mobile Composer UX

export const COMPOSER_MOBILE_UX_VERSION = 128;

export function detectComposerDeviceProfile({ width = 1024, height = 768, pointer = "fine" } = {}) {
  const min = Math.min(width, height);
  const coarse = pointer === "coarse";
  if (min < 640) return { profile: "phone", coarse, toolbarSize: 48, paletteMode: "drawer", splitView: "score-over-piano", zoom: 0.82 };
  if (min < 950 || coarse) return { profile: "tablet", coarse, toolbarSize: 44, paletteMode: "side-drawer", splitView: "score-over-piano", zoom: 0.92 };
  return { profile: "desktop", coarse, toolbarSize: 34, paletteMode: "sidebar", splitView: "full", zoom: 1 };
}

export function buildMobileComposerUxState(viewport = {}) {
  const profile = detectComposerDeviceProfile(viewport);
  return {
    version: COMPOSER_MOBILE_UX_VERSION,
    ...profile,
    gestures: {
      pinchZoom: true,
      panPage: true,
      longPressContextMenu: true,
      floatingDurationPicker: profile.profile !== "desktop"
    },
    actions: {
      undoRedoLarge: profile.profile !== "desktop",
      noteInputMode: profile.profile !== "desktop" ? "touch-step-entry" : "keyboard-step-entry",
      paletteDrawer: profile.paletteMode.includes("drawer")
    }
  };
}
