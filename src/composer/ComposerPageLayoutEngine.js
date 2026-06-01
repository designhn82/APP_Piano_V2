// src/composer/ComposerPageLayoutEngine.js
// v168 — Layout / Print / Page Engine facade

import { exportComposerToMusicXml } from "./ComposerEngine.js";

export const COMPOSER_PAGE_LAYOUT_ENGINE_VERSION = 168;

export const PAGE_PRESETS_PRO = {
  A4: { id: "A4", label: "A4", widthMm: 210, heightMm: 297 },
  A3: { id: "A3", label: "A3", widthMm: 297, heightMm: 420 },
  Letter: { id: "Letter", label: "Letter", widthMm: 216, heightMm: 279 }
};

export function defaultPageLayoutPro() {
  return {
    pagePreset: "A4",
    orientation: "portrait",
    marginTopMm: 14,
    marginRightMm: 13,
    marginBottomMm: 14,
    marginLeftMm: 13,
    staffSizeMm: 7.2,
    systemSpacingMm: 15,
    staffSpacingMm: 8,
    measuresPerLine: 4,
    title: true,
    subtitle: true,
    composer: true,
    pageNumbers: true
  };
}

export function normalizePageLayoutPro(layout = {}) {
  const base = defaultPageLayoutPro();
  const safe = { ...base, ...(layout || {}) };
  const preset = PAGE_PRESETS_PRO[safe.pagePreset] ? safe.pagePreset : "A4";
  return {
    ...safe,
    pagePreset: preset,
    orientation: safe.orientation === "landscape" ? "landscape" : "portrait",
    marginTopMm: clamp(safe.marginTopMm, 3, 40),
    marginRightMm: clamp(safe.marginRightMm, 3, 40),
    marginBottomMm: clamp(safe.marginBottomMm, 3, 40),
    marginLeftMm: clamp(safe.marginLeftMm, 3, 40),
    staffSizeMm: clamp(safe.staffSizeMm, 4.5, 11),
    systemSpacingMm: clamp(safe.systemSpacingMm, 6, 35),
    staffSpacingMm: clamp(safe.staffSpacingMm, 5, 24),
    measuresPerLine: Math.max(1, Math.min(12, Math.round(Number(safe.measuresPerLine || 4))))
  };
}

function clamp(v, min, max) {
  const n = Number(v);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
}

export function getPageBox(layout = {}) {
  const safe = normalizePageLayoutPro(layout);
  const preset = PAGE_PRESETS_PRO[safe.pagePreset];
  const widthMm = safe.orientation === "landscape" ? preset.heightMm : preset.widthMm;
  const heightMm = safe.orientation === "landscape" ? preset.widthMm : preset.heightMm;
  return {
    widthMm,
    heightMm,
    contentWidthMm: Math.max(20, widthMm - safe.marginLeftMm - safe.marginRightMm),
    contentHeightMm: Math.max(20, heightMm - safe.marginTopMm - safe.marginBottomMm),
    label: `${preset.label} ${safe.orientation === "landscape" ? "ngang" : "dọc"}`
  };
}

export function buildComposerPageLayout(state = {}, layout = {}) {
  const safe = normalizePageLayoutPro({ ...(state.layout || {}), ...(layout || {}) });
  const page = getPageBox(safe);
  const measures = state.measures || [];
  const systems = [];
  for (let i = 0; i < measures.length; i += safe.measuresPerLine) {
    const systemIndex = systems.length;
    const yMm = safe.marginTopMm + (systemIndex === 0 ? 20 : 0) + systemIndex * (safe.staffSizeMm * 8 + safe.systemSpacingMm);
    const pageIndex = Math.floor(yMm / page.contentHeightMm);
    systems.push({
      index: systemIndex,
      pageIndex,
      measureStart: i,
      measureEnd: Math.min(measures.length - 1, i + safe.measuresPerLine - 1),
      xMm: safe.marginLeftMm,
      yMm: yMm - pageIndex * page.contentHeightMm,
      widthMm: page.contentWidthMm,
      staffSizeMm: safe.staffSizeMm,
      staffSpacingMm: safe.staffSpacingMm,
      measureSlots: measures.slice(i, i + safe.measuresPerLine).map((m, j) => ({
        measureIndex: i + j,
        xMm: safe.marginLeftMm + j * (page.contentWidthMm / safe.measuresPerLine),
        widthMm: page.contentWidthMm / safe.measuresPerLine,
        systemIndex
      }))
    });
  }
  const pages = Array.from({ length: Math.max(1, (systems.at(-1)?.pageIndex || 0) + 1) }, (_, pageIndex) => ({
    pageIndex,
    number: pageIndex + 1,
    widthMm: page.widthMm,
    heightMm: page.heightMm,
    label: page.label,
    systems: systems.filter((s) => s.pageIndex === pageIndex)
  }));
  return { version: COMPOSER_PAGE_LAYOUT_ENGINE_VERSION, layout: safe, page, pages, systems, measureCount: measures.length };
}

export function buildPrintPreviewPackage(state = {}, layout = {}) {
  const pageLayout = buildComposerPageLayout(state, layout);
  const xml = exportComposerToMusicXml(state);
  return {
    version: COMPOSER_PAGE_LAYOUT_ENGINE_VERSION,
    generatedAt: new Date().toISOString(),
    title: state.title || "Untitled",
    composer: state.composer || "",
    pageLayout,
    exports: {
      musicXmlBytes: xml.length,
      recommended: ["PDF via browser print", "SVG/PNG via OSMD preview snapshot"]
    }
  };
}

export function pageLayoutToCss(pageLayout) {
  const box = pageLayout?.page || getPageBox();
  return `@page{size:${box.widthMm}mm ${box.heightMm}mm;margin:0}.composer-print-page{width:${box.widthMm}mm;min-height:${box.heightMm}mm}`;
}
