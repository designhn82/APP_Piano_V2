// v168 — Page View / Print Layout Pro
// Professional page layout engine for Score Studio.
// Focus: real page boxes, stable system pagination, line/page break hooks,
// print/export metadata, zoom modes, and page-space coordinates.

export const PAGE_VIEW_PRINT_LAYOUT_VERSION = 'v168-page-view-print-layout-pro';

export const PAGE_VIEW_PRESETS = Object.freeze({
  A4: { id: 'A4', label: 'A4', widthMm: 210, heightMm: 297 },
  A3: { id: 'A3', label: 'A3', widthMm: 297, heightMm: 420 },
  Letter: { id: 'Letter', label: 'US Letter', widthMm: 216, heightMm: 279 },
  Legal: { id: 'Legal', label: 'US Legal', widthMm: 216, heightMm: 356 }
});

export const PAGE_VIEW_MODES = Object.freeze(['page', 'continuous', 'fit-width', 'print']);

const PX_PER_MM = 96 / 25.4;

function clamp(value, min, max, fallback = min) {
  const n = Number(value);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : fallback));
}

function bool(value, fallback = true) {
  return value === undefined ? fallback : Boolean(value);
}

export function defaultPageViewPrintSettings() {
  return {
    viewMode: 'page',
    pagePreset: 'A4',
    orientation: 'portrait',
    zoomMode: 'fit-width',
    zoom: 1,
    marginTopMm: 14,
    marginRightMm: 13,
    marginBottomMm: 16,
    marginLeftMm: 13,
    staffSizeMm: 7.0,
    staffDistanceMm: 9.5,
    systemDistanceMm: 18,
    firstSystemTopMm: 26,
    pageGapMm: 8,
    titleBlockHeightMm: 18,
    showTitle: true,
    showSubtitle: true,
    showComposer: true,
    showPageNumbers: true,
    printBackground: false,
    forceLineBreaks: [],
    forcePageBreaks: []
  };
}

export function normalizePageViewPrintSettings(settings = {}) {
  const base = defaultPageViewPrintSettings();
  const source = { ...base, ...(settings || {}) };
  const pagePreset = PAGE_VIEW_PRESETS[source.pagePreset] ? source.pagePreset : base.pagePreset;
  const viewMode = PAGE_VIEW_MODES.includes(source.viewMode) ? source.viewMode : base.viewMode;
  const zoomMode = ['fit-width', 'fit-page', 'custom'].includes(source.zoomMode) ? source.zoomMode : base.zoomMode;
  return {
    ...source,
    viewMode,
    pagePreset,
    orientation: source.orientation === 'landscape' ? 'landscape' : 'portrait',
    zoomMode,
    zoom: clamp(source.zoom, 0.25, 3, 1),
    marginTopMm: clamp(source.marginTopMm, 3, 45, base.marginTopMm),
    marginRightMm: clamp(source.marginRightMm, 3, 45, base.marginRightMm),
    marginBottomMm: clamp(source.marginBottomMm, 3, 45, base.marginBottomMm),
    marginLeftMm: clamp(source.marginLeftMm, 3, 45, base.marginLeftMm),
    staffSizeMm: clamp(source.staffSizeMm, 4.5, 11.5, base.staffSizeMm),
    staffDistanceMm: clamp(source.staffDistanceMm, 5, 26, base.staffDistanceMm),
    systemDistanceMm: clamp(source.systemDistanceMm, 8, 40, base.systemDistanceMm),
    firstSystemTopMm: clamp(source.firstSystemTopMm, 8, 48, base.firstSystemTopMm),
    pageGapMm: clamp(source.pageGapMm, 0, 30, base.pageGapMm),
    titleBlockHeightMm: clamp(source.titleBlockHeightMm, 0, 36, base.titleBlockHeightMm),
    showTitle: bool(source.showTitle, true),
    showSubtitle: bool(source.showSubtitle, true),
    showComposer: bool(source.showComposer, true),
    showPageNumbers: bool(source.showPageNumbers, true),
    printBackground: Boolean(source.printBackground),
    forceLineBreaks: Array.isArray(source.forceLineBreaks) ? source.forceLineBreaks.map(Number).filter(Number.isFinite) : [],
    forcePageBreaks: Array.isArray(source.forcePageBreaks) ? source.forcePageBreaks.map(Number).filter(Number.isFinite) : []
  };
}

export function getPageDimensionsMm(settings = {}) {
  const safe = normalizePageViewPrintSettings(settings);
  const preset = PAGE_VIEW_PRESETS[safe.pagePreset] || PAGE_VIEW_PRESETS.A4;
  const widthMm = safe.orientation === 'landscape' ? preset.heightMm : preset.widthMm;
  const heightMm = safe.orientation === 'landscape' ? preset.widthMm : preset.heightMm;
  return {
    id: preset.id,
    label: `${preset.label} ${safe.orientation === 'landscape' ? 'landscape' : 'portrait'}`,
    widthMm,
    heightMm,
    widthPx: Math.round(widthMm * PX_PER_MM),
    heightPx: Math.round(heightMm * PX_PER_MM),
    contentXmm: safe.marginLeftMm,
    contentYmm: safe.marginTopMm,
    contentWidthMm: Math.max(30, widthMm - safe.marginLeftMm - safe.marginRightMm),
    contentHeightMm: Math.max(30, heightMm - safe.marginTopMm - safe.marginBottomMm)
  };
}

function systemMeasureRange(system = {}) {
  const measures = Array.isArray(system.measures) ? system.measures : [];
  if (measures.length) {
    const indexes = measures.map((m) => Number(m.measureIndex)).filter(Number.isFinite);
    return { start: Math.min(...indexes), end: Math.max(...indexes) };
  }
  const start = Number(system.measureStart ?? system.startMeasure ?? system.index ?? 0);
  const end = Number(system.measureEnd ?? start);
  return { start, end };
}

function estimateSystemHeightMm(system = {}, settings = {}) {
  const safe = normalizePageViewPrintSettings(settings);
  const measures = Array.isArray(system.measures) ? system.measures : [];
  let maxLane = 0;
  let hasTuplets = false;
  let hasSymbols = false;
  for (const measure of measures) {
    const attachments = measure.symbolAttachments || measure.attachments || [];
    maxLane = Math.max(maxLane, ...(Array.isArray(attachments) ? attachments.map((a) => Number(a.lane || 0)) : [0]));
    hasSymbols ||= Array.isArray(attachments) && attachments.length > 0;
    hasTuplets ||= Boolean(measure.tupletGroups?.length || measure.tuplets?.length);
  }
  const staffPairHeight = safe.staffSizeMm * 4.8 + safe.staffDistanceMm;
  const symbolReserve = (hasSymbols ? 5.0 : 2.2) + maxLane * 2.6 + (hasTuplets ? 3.2 : 0);
  return Math.max(24, staffPairHeight + symbolReserve);
}

function hasForcedBreakBefore(system = {}, forceBreaks = []) {
  const { start } = systemMeasureRange(system);
  return forceBreaks.includes(start);
}

export function buildPageViewPrintLayout(state = {}, scoreLayout = {}, settings = {}) {
  const safe = normalizePageViewPrintSettings({ ...(state.pageLayout || state.printLayout || {}), ...(settings || {}) });
  const page = getPageDimensionsMm(safe);
  const systems = Array.isArray(scoreLayout.systems) ? scoreLayout.systems : [];
  const pages = [];
  let current = makePage(0, page, safe, state);
  let cursorY = safe.marginTopMm + (safe.showTitle ? safe.titleBlockHeightMm : 0);

  systems.forEach((system, systemIndex) => {
    const range = systemMeasureRange(system);
    const heightMm = estimateSystemHeightMm(system, safe);
    const forcePage = hasForcedBreakBefore(system, safe.forcePageBreaks);
    const forceLine = hasForcedBreakBefore(system, safe.forceLineBreaks);
    const requiredBottom = cursorY + heightMm;
    const shouldNewPage = forcePage || (current.systems.length > 0 && requiredBottom > page.heightMm - safe.marginBottomMm);
    if (shouldNewPage) {
      pages.push(finalizePage(current, safe));
      current = makePage(pages.length, page, safe, state);
      cursorY = safe.marginTopMm;
    } else if (forceLine && current.systems.length > 0) {
      cursorY += safe.systemDistanceMm * 0.45;
    }
    const xMm = safe.marginLeftMm;
    const widthMm = page.contentWidthMm;
    const yMm = cursorY;
    const measureSlots = buildPageMeasureSlots(system, { xMm, yMm, widthMm, safe });
    const item = {
      ...system,
      systemIndex,
      pageIndex: current.pageIndex,
      pageNumber: current.pageNumber,
      measureStart: range.start,
      measureEnd: range.end,
      xMm,
      yMm,
      widthMm,
      heightMm,
      xPx: mmToPx(xMm),
      yPx: mmToPx(yMm),
      widthPx: mmToPx(widthMm),
      heightPx: mmToPx(heightMm),
      measureSlots,
      printAnchors: {
        staffTopMm: yMm,
        trebleYmm: yMm + safe.staffSizeMm * 1.0,
        bassYmm: yMm + safe.staffSizeMm * 1.0 + safe.staffDistanceMm,
        systemBottomMm: yMm + heightMm
      }
    };
    current.systems.push(item);
    cursorY += heightMm + safe.systemDistanceMm;
  });

  pages.push(finalizePage(current, safe));
  const audit = auditPageLayout(pages, page, safe);
  return {
    version: PAGE_VIEW_PRINT_LAYOUT_VERSION,
    settings: safe,
    page,
    pages,
    systems: pages.flatMap((p) => p.systems),
    pageCount: pages.length,
    systemCount: systems.length,
    audit,
    css: pageViewPrintCss({ page, settings: safe })
  };
}

function makePage(pageIndex, page, safe, state) {
  return {
    pageIndex,
    pageNumber: pageIndex + 1,
    widthMm: page.widthMm,
    heightMm: page.heightMm,
    widthPx: page.widthPx,
    heightPx: page.heightPx,
    label: page.label,
    titleBlock: pageIndex === 0 && safe.showTitle ? {
      title: state.title || 'Untitled',
      subtitle: state.subtitle || '',
      composer: state.composer || '',
      xMm: safe.marginLeftMm,
      yMm: safe.marginTopMm * 0.72,
      widthMm: page.contentWidthMm,
      heightMm: safe.titleBlockHeightMm
    } : null,
    footer: safe.showPageNumbers ? {
      text: String(pageIndex + 1),
      xMm: page.widthMm / 2,
      yMm: page.heightMm - safe.marginBottomMm * 0.45
    } : null,
    systems: []
  };
}

function finalizePage(page, safe) {
  const usedBottom = Math.max(0, ...page.systems.map((s) => s.yMm + s.heightMm));
  return {
    ...page,
    usedHeightMm: usedBottom,
    remainingHeightMm: Math.max(0, page.heightMm - safe.marginBottomMm - usedBottom)
  };
}

function buildPageMeasureSlots(system = {}, ctx = {}) {
  const measures = Array.isArray(system.measures) ? system.measures : [];
  if (!measures.length) return [];
  const xMm = Number(ctx.xMm || 0);
  const widthMm = Number(ctx.widthMm || 1);
  const totalSourceWidth = Math.max(1, Number(system.width || system.svgWidth || 0) || Math.max(...measures.map((m) => Number(m.x || 0) + Number(m.width || 1))) - Math.min(...measures.map((m) => Number(m.x || 0))));
  const sourceLeft = Math.min(...measures.map((m) => Number(m.x || 0)));
  return measures.map((measure) => {
    const sourceX = Number(measure.x || 0) - sourceLeft;
    const sourceW = Number(measure.width || totalSourceWidth / measures.length);
    const slotX = xMm + (sourceX / totalSourceWidth) * widthMm;
    const slotW = Math.max(6, (sourceW / totalSourceWidth) * widthMm);
    return {
      measureIndex: Number(measure.measureIndex || 0),
      xMm: slotX,
      yMm: ctx.yMm,
      widthMm: slotW,
      xPx: mmToPx(slotX),
      widthPx: mmToPx(slotW),
      systemIndex: system.index ?? system.systemIndex ?? 0,
      pageIndex: system.pageIndex ?? 0
    };
  });
}

function auditPageLayout(pages = [], pageBox = {}, settings = {}) {
  const overflowSystems = [];
  const duplicateMeasures = [];
  const seen = new Set();
  for (const page of pages) {
    for (const system of page.systems || []) {
      if (system.yMm + system.heightMm > pageBox.heightMm - settings.marginBottomMm + 0.01) {
        overflowSystems.push({ pageNumber: page.pageNumber, systemIndex: system.systemIndex, bottomMm: system.yMm + system.heightMm });
      }
      for (let i = system.measureStart; i <= system.measureEnd; i += 1) {
        if (seen.has(i)) duplicateMeasures.push(i);
        seen.add(i);
      }
    }
  }
  return {
    ok: overflowSystems.length === 0 && duplicateMeasures.length === 0,
    overflowSystems,
    duplicateMeasures,
    pageCount: pages.length,
    systemCount: pages.reduce((sum, p) => sum + (p.systems?.length || 0), 0),
    measureCount: seen.size
  };
}

export function mmToPx(mm) {
  return Math.round(Number(mm || 0) * PX_PER_MM * 100) / 100;
}

export function pageViewPrintCss({ page = getPageDimensionsMm(), settings = defaultPageViewPrintSettings() } = {}) {
  const safe = normalizePageViewPrintSettings(settings);
  return `@page{size:${page.widthMm}mm ${page.heightMm}mm;margin:0}.score-page{width:${page.widthMm}mm;min-height:${page.heightMm}mm;page-break-after:always}.score-page:last-child{page-break-after:auto}.score-page-inner{padding:${safe.marginTopMm}mm ${safe.marginRightMm}mm ${safe.marginBottomMm}mm ${safe.marginLeftMm}mm}.score-page-number{position:absolute;bottom:${safe.marginBottomMm * 0.35}mm;left:0;right:0;text-align:center}`;
}

export function buildPrintExportPackage(state = {}, scoreLayout = {}, settings = {}) {
  const pageLayout = buildPageViewPrintLayout(state, scoreLayout, settings);
  return {
    version: PAGE_VIEW_PRINT_LAYOUT_VERSION,
    generatedAt: new Date().toISOString(),
    title: state.title || 'Untitled',
    composer: state.composer || '',
    pageLayout,
    targets: ['browser-print', 'pdf', 'svg-pages', 'musicxml-with-layout-defaults'],
    recommendedWorkflow: ['Fit width review', 'Page view proof', 'Browser print / PDF export']
  };
}
