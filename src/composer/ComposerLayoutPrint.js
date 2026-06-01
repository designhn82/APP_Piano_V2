// src/composer/ComposerLayoutPrint.js
// v49: Lightweight page/layout/print helpers for Composer.

export const COMPOSER_LAYOUT_VERSION = 65;

export const PAGE_PRESETS = {
  A4: { id: "A4", label: "A4", width: 210, height: 297 },
  Letter: { id: "Letter", label: "US Letter", width: 216, height: 279 }
};

export const MEASURES_PER_LINE_OPTIONS = [2, 3, 4, 5, 6, 8];

export function defaultComposerLayout() {
  return {
    viewMode: "page",
    pagePreset: "A4",
    orientation: "portrait",
    measuresPerLine: 4,
    staffSize: 7.2,
    pageMarginMm: 13,
    systemDistanceMm: 15,
    staffDistanceMm: 8,
    noteSpacing: 1.08,
    showTitle: true,
    showComposer: true,
    printWaterfall: false
  };
}

export function normalizeComposerLayout(layout = {}) {
  const base = defaultComposerLayout();
  const preset = PAGE_PRESETS[layout.pagePreset] ? layout.pagePreset : base.pagePreset;
  const orientation = layout.orientation === "landscape" ? "landscape" : "portrait";
  const measuresPerLine = MEASURES_PER_LINE_OPTIONS.includes(Number(layout.measuresPerLine)) ? Number(layout.measuresPerLine) : base.measuresPerLine;
  return {
    ...base,
    ...layout,
    viewMode: layout.viewMode === "continuous" ? "continuous" : "page",
    pagePreset: preset,
    orientation,
    measuresPerLine,
    staffSize: Math.max(4.5, Math.min(10, Number(layout.staffSize || base.staffSize))),
    pageMarginMm: Math.max(5, Math.min(30, Number(layout.pageMarginMm || base.pageMarginMm))),
    systemDistanceMm: Math.max(6, Math.min(30, Number(layout.systemDistanceMm || base.systemDistanceMm))),
    staffDistanceMm: Math.max(5, Math.min(20, Number(layout.staffDistanceMm || base.staffDistanceMm))),
    noteSpacing: Math.max(0.75, Math.min(1.6, Number(layout.noteSpacing || base.noteSpacing))),
    showTitle: layout.showTitle !== false,
    showComposer: layout.showComposer !== false,
    printWaterfall: Boolean(layout.printWaterfall)
  };
}

export function getPageSizeMm(layout = {}) {
  const safe = normalizeComposerLayout(layout);
  const preset = PAGE_PRESETS[safe.pagePreset] || PAGE_PRESETS.A4;
  const width = safe.orientation === "landscape" ? preset.height : preset.width;
  const height = safe.orientation === "landscape" ? preset.width : preset.height;
  return { width, height, label: `${preset.label} ${safe.orientation === "landscape" ? "ngang" : "dọc"}` };
}

export function layoutToMusicXmlDefaults(layout = {}) {
  const safe = normalizeComposerLayout(layout);
  const page = getPageSizeMm(safe);
  // MusicXML tenths: use 40 tenths ≈ 7mm staff space as a practical OSMD-friendly scale.
  const millimeters = safe.staffSize;
  const tenths = 40;
  const pageWidthTenths = Math.round((page.width / millimeters) * tenths);
  const pageHeightTenths = Math.round((page.height / millimeters) * tenths);
  const marginTenths = Math.round((safe.pageMarginMm / millimeters) * tenths);
  const systemDistanceTenths = Math.round((safe.systemDistanceMm / millimeters) * tenths);
  const staffDistanceTenths = Math.round((safe.staffDistanceMm / millimeters) * tenths);
  const lineWidth = (0.10 * safe.noteSpacing).toFixed(2);
  const stemWidth = (0.11 * safe.noteSpacing).toFixed(2);
  const beamWidth = (0.50 * safe.noteSpacing).toFixed(2);
  const noteSpacing = Math.round(32 * safe.noteSpacing);
  return `
  <defaults>
    <scaling><millimeters>${millimeters}</millimeters><tenths>${tenths}</tenths></scaling>
    <appearance>
      <line-width type="staff">${lineWidth}</line-width>
      <line-width type="stem">${stemWidth}</line-width>
      <line-width type="beam">${beamWidth}</line-width>
      <note-size type="cue">70</note-size>
      <note-size type="grace">60</note-size>
      <distance type="hyphen">60</distance>
      <distance type="beam">8</distance>
      <distance type="note-spacing">${noteSpacing}</distance>
    </appearance>
    <page-layout>
      <page-height>${pageHeightTenths}</page-height>
      <page-width>${pageWidthTenths}</page-width>
      <page-margins type="both"><left-margin>${marginTenths}</left-margin><right-margin>${marginTenths}</right-margin><top-margin>${marginTenths}</top-margin><bottom-margin>${marginTenths}</bottom-margin></page-margins>
    </page-layout>
    <system-layout>
      <system-margins><left-margin>0</left-margin><right-margin>0</right-margin></system-margins>
      <system-distance>${systemDistanceTenths}</system-distance>
      <staff-layout number="2"><staff-distance>${staffDistanceTenths}</staff-distance></staff-layout>
    </system-layout>
    <measure-layout><measure-distance>16</measure-distance></measure-layout>
  </defaults>`;
}

export function shouldStartNewSystem(measureIndex, layout = {}) {
  const safe = normalizeComposerLayout(layout);
  if (safe.viewMode !== "page") return false;
  return measureIndex > 0 && measureIndex % Math.max(1, safe.measuresPerLine) === 0;
}

export function printComposerScore({ openInScore, setStatus } = {}) {
  try {
    openInScore?.();
    setStatus?.("Đang mở chế độ in. Nếu bản nhạc chưa kịp render, bấm In lại sau 1 giây.");
    setTimeout(() => window.print(), 450);
  } catch (err) {
    setStatus?.(`Không mở được chế độ in: ${err?.message || err}`);
  }
}

function htmlEscape(value = "") {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;");
}

export function downloadPrintPackage({ xml = "", title = "composer", layout = {} } = {}) {
  const safe = normalizeComposerLayout(layout);
  const page = getPageSizeMm(safe);
  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${htmlEscape(title)}</title><style>
@page{size:${safe.pagePreset} ${safe.orientation};margin:${safe.pageMarginMm}mm;}
body{font-family:Arial, sans-serif;margin:24px;color:#111;}
pre{white-space:pre-wrap;border:1px solid #ddd;border-radius:12px;padding:16px;background:#fafafa;font-size:12px;line-height:1.45;}
.meta{margin-bottom:12px;color:#555;}
</style></head><body><h1>${htmlEscape(title)}</h1><div class="meta">Print package · ${htmlEscape(page.label)} · ${safe.measuresPerLine} ô/dòng. Mở file MusicXML này trong app/MuseScore/OSMD để in bản nhạc đầy đủ.</div><pre>${htmlEscape(xml)}</pre></body></html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${String(title || "composer").replace(/[^\w\-.\s]+/g, "_")}-print-package.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
