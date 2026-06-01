// v172 — Real PDF / SVG / PNG Export Pipeline
// Browser-friendly export pipeline for Score Studio.
// - SVG: deterministic vector snapshot of page layout + engraving anchors.
// - PNG: rasterizes the SVG through Canvas in the browser.
// - PDF: emits a compact vector PDF with page boxes, staff lines, barlines and note/rest markers.
// This module avoids native dependencies so it works in Vite/browser and Node regression tests.

import { buildScoreLayout, ENGRAVING_DEFAULTS } from '../ComposerEngravingEngine.js';
import { buildPageViewPrintLayout, defaultPageViewPrintSettings } from './PageViewPrintLayoutEngine.js';
import { exportComposerToMusicXml } from '../ComposerEngine.js';

export const REAL_EXPORT_PIPELINE_VERSION = 'v172-real-pdf-svg-png-export-pipeline-pro';

const PX_PER_MM = 96 / 25.4;
const PT_PER_MM = 72 / 25.4;
const SVG_NS = 'http://www.w3.org/2000/svg';

export const EXPORT_FORMATS_V172 = Object.freeze(['svg', 'png', 'pdf', 'musicxml', 'html-print-package']);

export function defaultExportSettings() {
  return {
    format: 'svg',
    filename: 'score',
    pagePreset: 'A4',
    orientation: 'portrait',
    transparentBackground: false,
    background: '#ffffff',
    foreground: '#111111',
    scale: 2,
    dpi: 300,
    includeMetadata: true,
    includeMusicXml: true,
    cropToPage: true,
    pageGapPx: 40,
    title: true,
    composer: true
  };
}

export function normalizeExportSettings(settings = {}) {
  const base = defaultExportSettings();
  const merged = { ...base, ...(settings || {}) };
  const format = EXPORT_FORMATS_V172.includes(String(merged.format || '').toLowerCase())
    ? String(merged.format).toLowerCase()
    : base.format;
  return {
    ...merged,
    format,
    filename: sanitizeExportFilename(merged.filename || merged.title || 'score'),
    scale: clamp(Number(merged.scale), 0.5, 4, 2),
    dpi: Math.round(clamp(Number(merged.dpi), 72, 600, 300)),
    pageGapPx: Math.round(clamp(Number(merged.pageGapPx), 0, 160, 40)),
    background: cssColor(merged.background, '#ffffff'),
    foreground: cssColor(merged.foreground, '#111111'),
    transparentBackground: Boolean(merged.transparentBackground),
    includeMetadata: merged.includeMetadata !== false,
    includeMusicXml: merged.includeMusicXml !== false,
    cropToPage: merged.cropToPage !== false
  };
}

function clamp(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function cssColor(value, fallback) {
  const s = String(value || '').trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s) || /^[a-z]+$/i.test(s) ? s : fallback;
}

export function sanitizeExportFilename(name = 'score') {
  const clean = String(name || 'score')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return clean || 'score';
}

function escapeXml(value = '') {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function flattenMeasures(scoreLayout = {}) {
  return (scoreLayout.systems || []).flatMap((system) => (system.measures || []).map((measure) => ({ system, measure })));
}

function pageSystemFor(pageLayout = {}, systemIndex = 0) {
  return (pageLayout.systems || []).find((s) => Number(s.systemIndex) === Number(systemIndex)) || null;
}

function scoreToPagePoint(item = {}, measure = {}, system = {}, pageSystem = {}, staff = 1, scoreConfig = ENGRAVING_DEFAULTS) {
  const sourceLeft = Number(scoreConfig.staffLeft || 104);
  const sourceRight = Number(scoreConfig.staffRight || 1068);
  const sourceWidth = Math.max(1, sourceRight - sourceLeft);
  const xRatio = (Number(item.x || measure.x0 || sourceLeft) - sourceLeft) / sourceWidth;
  const x = Number(pageSystem.xPx || 0) + xRatio * Number(pageSystem.widthPx || 800);
  const staffBase = Number(staff) === 2 ? Number(scoreConfig.bassY || 130) : Number(scoreConfig.trebleY || 52);
  const pageStaffTop = Number(pageSystem.yPx || 0) + (Number(staff) === 2 ? Number(pageSystem.heightPx || 90) * 0.52 : Number(pageSystem.heightPx || 90) * 0.14);
  const y = pageStaffTop + (Number(item.y || staffBase) - staffBase) * 0.86;
  return { x, y };
}

function collectExportGlyphs(scoreLayout = {}, pageLayout = {}) {
  const glyphs = [];
  const scoreConfig = scoreLayout.config || ENGRAVING_DEFAULTS;
  for (const { system, measure } of flattenMeasures(scoreLayout)) {
    const ps = pageSystemFor(pageLayout, system.index);
    if (!ps) continue;
    for (const staff of [1, 2]) {
      const events = measure.layout?.[staff] || [];
      for (const item of events) {
        const p = scoreToPagePoint(item, measure, system, ps, staff, scoreConfig);
        glyphs.push({
          type: item.ev?.rest ? 'rest' : 'note',
          durationId: item.ev?.durationId || 'quarter',
          measureIndex: measure.measureIndex,
          systemIndex: system.index,
          pageIndex: ps.pageIndex,
          staff,
          x: round(p.x),
          y: round(p.y),
          bbox: { x: round(p.x - 6), y: round(p.y - 6), width: 12, height: 12 }
        });
      }
    }
  }
  return glyphs;
}

function round(n, d = 2) {
  const m = Math.pow(10, d);
  return Math.round(Number(n || 0) * m) / m;
}

export function buildExportContext(state = {}, options = {}) {
  const settings = normalizeExportSettings({ filename: state.title || 'score', ...(options || {}) });
  const scoreLayout = options.scoreLayout || buildScoreLayout(state, ENGRAVING_DEFAULTS);
  const pageLayout = options.pageLayout || buildPageViewPrintLayout(state, scoreLayout, {
    ...defaultPageViewPrintSettings(),
    pagePreset: options.pagePreset || state.pageLayout?.pagePreset || 'A4',
    orientation: options.orientation || state.pageLayout?.orientation || 'portrait'
  });
  const musicXml = settings.includeMusicXml ? exportComposerToMusicXml(state) : '';
  const glyphs = collectExportGlyphs(scoreLayout, pageLayout);
  return {
    version: REAL_EXPORT_PIPELINE_VERSION,
    generatedAt: new Date().toISOString(),
    settings,
    stateTitle: state.title || 'Untitled',
    composer: state.composer || '',
    scoreLayout,
    pageLayout,
    musicXml,
    glyphs,
    audit: auditExportPipeline({ settings, scoreLayout, pageLayout, glyphs, musicXml })
  };
}

export function auditExportPipeline(ctx = {}) {
  const pageCount = Number(ctx.pageLayout?.pageCount || ctx.pageLayout?.pages?.length || 0);
  const systemCount = Number(ctx.scoreLayout?.systems?.length || 0);
  const glyphCount = Number(ctx.glyphs?.length || 0);
  const musicXmlBytes = String(ctx.musicXml || '').length;
  const formats = EXPORT_FORMATS_V172.filter((f) => f !== 'html-print-package');
  const problems = [];
  if (pageCount < 1) problems.push('missing-page-layout');
  if (systemCount < 1) problems.push('missing-score-layout');
  if (glyphCount < 1) problems.push('missing-export-glyphs');
  if (ctx.settings?.includeMusicXml && musicXmlBytes < 64) problems.push('musicxml-too-small');
  return { ok: problems.length === 0, problems, pageCount, systemCount, glyphCount, musicXmlBytes, formats };
}

export function buildScoreSvgDocument(state = {}, options = {}) {
  const ctx = options.context || buildExportContext(state, options);
  const { settings, pageLayout, glyphs } = ctx;
  const pages = pageLayout.pages || [];
  const width = Math.max(...pages.map((p) => Number(p.widthPx || pageLayout.page?.widthPx || 794)), 1);
  const height = pages.reduce((sum, p, idx) => sum + Number(p.heightPx || pageLayout.page?.heightPx || 1123) + (idx ? settings.pageGapPx : 0), 0);
  const pageOffsets = new Map();
  let cursorY = 0;
  pages.forEach((p, idx) => {
    if (idx) cursorY += settings.pageGapPx;
    pageOffsets.set(p.pageIndex, cursorY);
    cursorY += Number(p.heightPx || pageLayout.page?.heightPx || 1123);
  });

  const parts = [];
  parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  parts.push(`<svg xmlns="${SVG_NS}" width="${round(width)}" height="${round(height)}" viewBox="0 0 ${round(width)} ${round(height)}" role="img" aria-label="${escapeXml(ctx.stateTitle)}">`);
  parts.push(`<metadata>${escapeXml(JSON.stringify({ version: REAL_EXPORT_PIPELINE_VERSION, title: ctx.stateTitle, pages: pages.length, generatedAt: ctx.generatedAt }))}</metadata>`);
  parts.push(`<style><![CDATA[
    .page{fill:${settings.transparentBackground ? 'none' : settings.background};stroke:#d8d8d8;stroke-width:1}
    .staff{stroke:${settings.foreground};stroke-width:1.05;vector-effect:non-scaling-stroke}
    .bar{stroke:${settings.foreground};stroke-width:1.2;vector-effect:non-scaling-stroke}
    .note{fill:${settings.foreground};stroke:${settings.foreground};stroke-width:.6}
    .rest{fill:none;stroke:${settings.foreground};stroke-width:1.15;stroke-linecap:round;stroke-linejoin:round}
    .title{font:600 24px system-ui, -apple-system, Segoe UI, sans-serif;fill:${settings.foreground}}
    .composer{font:14px system-ui, -apple-system, Segoe UI, sans-serif;fill:${settings.foreground}}
  ]]></style>`);

  for (const page of pages) {
    const oy = pageOffsets.get(page.pageIndex) || 0;
    const pageW = Number(page.widthPx || pageLayout.page?.widthPx || width);
    const pageH = Number(page.heightPx || pageLayout.page?.heightPx || 1123);
    parts.push(`<g class="export-page" data-page="${page.pageNumber}">`);
    parts.push(`<rect class="page" x="0" y="${round(oy)}" width="${round(pageW)}" height="${round(pageH)}"/>`);
    if (page.titleBlock) {
      parts.push(`<text class="title" x="${round(pageW / 2)}" y="${round(oy + 42)}" text-anchor="middle">${escapeXml(page.titleBlock.title || ctx.stateTitle)}</text>`);
      if (page.titleBlock.composer) parts.push(`<text class="composer" x="${round(pageW - 72)}" y="${round(oy + 70)}" text-anchor="end">${escapeXml(page.titleBlock.composer)}</text>`);
    }
    for (const system of page.systems || []) {
      drawStaffSystem(parts, system, oy, settings.foreground);
    }
    if (page.footer?.pageNumber) parts.push(`<text class="composer" x="${round(pageW / 2)}" y="${round(oy + pageH - 18)}" text-anchor="middle">${escapeXml(String(page.footer.pageNumber))}</text>`);
    parts.push(`</g>`);
  }
  for (const g of glyphs) {
    const oy = pageOffsets.get(g.pageIndex) || 0;
    if (g.type === 'rest') parts.push(renderRestSvg(g, oy));
    else parts.push(renderNoteSvg(g, oy));
  }
  parts.push(`</svg>`);
  return { context: ctx, mimeType: 'image/svg+xml;charset=utf-8', filename: `${settings.filename}.svg`, text: parts.join('\n'), bytes: parts.join('\n').length };
}

function drawStaffSystem(parts, system = {}, oy = 0) {
  const x = Number(system.xPx || 80);
  const w = Number(system.widthPx || 700);
  const h = Number(system.heightPx || 96);
  const top1 = Number(system.yPx || 90) + oy + h * 0.14;
  const top2 = Number(system.yPx || 90) + oy + h * 0.52;
  const gap = Math.max(6, Math.min(12, h * 0.038));
  for (const top of [top1, top2]) {
    for (let i = 0; i < 5; i += 1) parts.push(`<line class="staff" x1="${round(x)}" y1="${round(top + i * gap)}" x2="${round(x + w)}" y2="${round(top + i * gap)}"/>`);
  }
  const slots = system.measureSlots || [];
  for (const slot of slots) {
    const sx = mmToPx(slot.xMm ?? 0);
    parts.push(`<line class="bar" x1="${round(sx)}" y1="${round(top1)}" x2="${round(sx)}" y2="${round(top2 + 4 * gap)}"/>`);
  }
  parts.push(`<line class="bar" x1="${round(x + w)}" y1="${round(top1)}" x2="${round(x + w)}" y2="${round(top2 + 4 * gap)}"/>`);
}

function renderNoteSvg(g, oy = 0) {
  const y = g.y + oy;
  const x = g.x;
  const stem = !['whole', 'breve'].includes(g.durationId);
  const flagCount = g.durationId?.includes('sixty') ? 4 : g.durationId?.includes('thirty') ? 3 : g.durationId?.includes('sixteenth') ? 2 : g.durationId?.includes('eighth') ? 1 : 0;
  const stemPart = stem ? `<line class="note" x1="${round(x + 4.2)}" y1="${round(y)}" x2="${round(x + 4.2)}" y2="${round(y - 25)}"/>` : '';
  const flags = Array.from({ length: flagCount }, (_, i) => `<path class="note" d="M ${round(x + 4.2)} ${round(y - 25 + i * 5)} C ${round(x + 15)} ${round(y - 21 + i * 5)} ${round(x + 14)} ${round(y - 13 + i * 5)} ${round(x + 5)} ${round(y - 10 + i * 5)}" fill="none"/>`).join('');
  return `<g class="export-note" data-measure="${g.measureIndex}" data-staff="${g.staff}"><ellipse class="note" cx="${round(x)}" cy="${round(y)}" rx="5.5" ry="3.4" transform="rotate(-18 ${round(x)} ${round(y)})"/>${stemPart}${flags}</g>`;
}

function renderRestSvg(g, oy = 0) {
  const x = g.x;
  const y = g.y + oy;
  const hooks = g.durationId?.includes('sixty') ? 4 : g.durationId?.includes('thirty') ? 3 : g.durationId?.includes('sixteenth') ? 2 : g.durationId?.includes('eighth') ? 1 : 0;
  if (hooks === 0) return `<rect class="rest export-rest" data-measure="${g.measureIndex}" data-staff="${g.staff}" x="${round(x - 7)}" y="${round(y - 3)}" width="14" height="5"/>`;
  const circles = Array.from({ length: hooks }, (_, i) => `<circle class="rest" cx="${round(x + 3)}" cy="${round(y - 11 + i * 6)}" r="2.1"/>`).join('');
  return `<g class="export-rest" data-measure="${g.measureIndex}" data-staff="${g.staff}"><path class="rest" d="M ${round(x)} ${round(y - 18)} C ${round(x - 7)} ${round(y - 4)} ${round(x - 4)} ${round(y + 10)} ${round(x - 9)} ${round(y + 18)}"/>${circles}</g>`;
}

function mmToPx(mm) { return Number(mm || 0) * PX_PER_MM; }

export function buildPngExportPlan(state = {}, options = {}) {
  const svg = buildScoreSvgDocument(state, options);
  const settings = svg.context.settings;
  return {
    version: REAL_EXPORT_PIPELINE_VERSION,
    format: 'png',
    filename: `${settings.filename}.png`,
    mimeType: 'image/png',
    scale: settings.scale,
    dpi: settings.dpi,
    sourceSvgBytes: svg.bytes,
    svgText: svg.text,
    instructions: 'Browser runtime: create Image from SVG Blob, draw to Canvas at scale, then canvas.toBlob("image/png").'
  };
}

export async function downloadPngFromSvgInBrowser(svgText, filename = 'score.png', scale = 2) {
  if (typeof window === 'undefined' || typeof document === 'undefined') throw new Error('PNG export requires a browser canvas environment.');
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    downloadBlob(pngBlob, filename);
    return { ok: true, width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function buildScorePdfDocument(state = {}, options = {}) {
  const ctx = options.context || buildExportContext(state, options);
  const { pageLayout, glyphs, settings } = ctx;
  const pages = pageLayout.pages || [];
  const objects = [];
  const pageRefs = [];
  const fontObj = addObject(objects, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  for (const page of pages) {
    const content = buildPdfPageContent(page, glyphs.filter((g) => g.pageIndex === page.pageIndex), ctx);
    const contentObj = addObject(objects, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const widthPt = round(Number(page.widthMm || pageLayout.page?.widthMm || 210) * PT_PER_MM, 3);
    const heightPt = round(Number(page.heightMm || pageLayout.page?.heightMm || 297) * PT_PER_MM, 3);
    const pageObjIndex = objects.length + 1;
    pageRefs.push(`${pageObjIndex} 0 R`);
    addObject(objects, `<< /Type /Page /Parent __PAGES__ /MediaBox [0 0 ${widthPt} ${heightPt}] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentObj} 0 R >>`);
  }
  const pagesObj = objects.length + 1;
  for (let i = 0; i < objects.length; i += 1) objects[i] = objects[i].replace(/__PAGES__/g, `${pagesObj} 0 R`);
  addObject(objects, `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageRefs.length} >>`);
  const catalogObj = addObject(objects, `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`);
  const infoObj = addObject(objects, `<< /Producer (Score Studio ${REAL_EXPORT_PIPELINE_VERSION}) /Title (${pdfEscape(ctx.stateTitle)}) >>`);
  const pdf = assemblePdf(objects, catalogObj, infoObj);
  return { context: ctx, filename: `${settings.filename}.pdf`, mimeType: 'application/pdf', text: pdf, bytes: pdf.length };
}

function addObject(objects, body) { objects.push(body); return objects.length; }

function pdfEscape(s = '') { return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').slice(0, 180); }

function buildPdfPageContent(page = {}, pageGlyphs = [], ctx = {}) {
  const heightPt = Number(page.heightMm || ctx.pageLayout?.page?.heightMm || 297) * PT_PER_MM;
  const lines = ['q', '1 1 1 rg', `0 0 ${round(Number(page.widthMm || 210) * PT_PER_MM)} ${round(heightPt)} re f`, '0 0 0 RG 0 0 0 rg'];
  if (page.titleBlock?.title) lines.push(`BT /F1 18 Tf ${round(Number(page.widthMm || 210) * PT_PER_MM / 2 - 60)} ${round(heightPt - 42)} Td (${pdfEscape(page.titleBlock.title)}) Tj ET`);
  for (const system of page.systems || []) {
    const x = Number(system.xMm || 16) * PT_PER_MM;
    const w = Number(system.widthMm || 180) * PT_PER_MM;
    const yTop = heightPt - Number(system.yMm || 30) * PT_PER_MM;
    const gap = 4.5;
    for (const staffOffset of [0, 38]) {
      for (let i = 0; i < 5; i += 1) lines.push(`${round(x)} ${round(yTop - staffOffset - i * gap)} m ${round(x + w)} ${round(yTop - staffOffset - i * gap)} l S`);
    }
  }
  for (const g of pageGlyphs) {
    const x = Number(g.x || 0) / PX_PER_MM * PT_PER_MM;
    const y = heightPt - Number(g.y || 0) / PX_PER_MM * PT_PER_MM;
    if (g.type === 'rest') lines.push(`${round(x - 3)} ${round(y)} m ${round(x + 3)} ${round(y)} l S`);
    else lines.push(`${round(x)} ${round(y)} 3 0 360 arc f`);
  }
  lines.push('Q');
  return lines.join('\n');
}

function assemblePdf(objects = [], catalogObj = 1, infoObj = null) {
  let out = '%PDF-1.4\n% Score Studio Export Pipeline\n';
  const offsets = [0];
  objects.forEach((body, idx) => {
    offsets[idx + 1] = out.length;
    out += `${idx + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObj} 0 R${infoObj ? ` /Info ${infoObj} 0 R` : ''} >>\nstartxref\n${xref}\n%%EOF`;
  return out;
}

export function buildHtmlPrintPackage(state = {}, options = {}) {
  const svg = buildScoreSvgDocument(state, options);
  const pdf = buildScorePdfDocument(state, { ...options, context: svg.context });
  const xml = svg.context.musicXml || exportComposerToMusicXml(state);
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeXml(svg.context.stateTitle)} export</title><style>body{font-family:system-ui;margin:24px;background:#f6f6f6}.card{background:white;border-radius:16px;padding:18px;margin:0 auto 18px;max-width:960px;box-shadow:0 10px 30px #0001}pre{white-space:pre-wrap;max-height:260px;overflow:auto;background:#111;color:#eee;padding:12px;border-radius:10px}</style></head><body><div class="card"><h1>${escapeXml(svg.context.stateTitle)}</h1><p>Score Studio export package · SVG ${svg.bytes} bytes · PDF ${pdf.bytes} bytes · MusicXML ${xml.length} bytes.</p></div><div class="card">${svg.text}</div><div class="card"><h2>MusicXML</h2><pre>${escapeXml(xml)}</pre></div></body></html>`;
  return { context: svg.context, filename: `${svg.context.settings.filename}_export.html`, mimeType: 'text/html;charset=utf-8', text: html, bytes: html.length };
}

export function buildExportArtifact(state = {}, options = {}) {
  const settings = normalizeExportSettings({ filename: state.title || 'score', ...(options || {}) });
  const context = buildExportContext(state, settings);
  if (settings.format === 'svg') return buildScoreSvgDocument(state, { ...settings, context });
  if (settings.format === 'png') return buildPngExportPlan(state, { ...settings, context });
  if (settings.format === 'pdf') return buildScorePdfDocument(state, { ...settings, context });
  if (settings.format === 'musicxml') {
    const text = context.musicXml || exportComposerToMusicXml(state);
    return { context, filename: `${settings.filename}.musicxml`, mimeType: 'application/vnd.recordare.musicxml+xml;charset=utf-8', text, bytes: text.length };
  }
  return buildHtmlPrintPackage(state, { ...settings, context });
}

export function downloadBlob(blob, filename = 'score') {
  if (typeof document === 'undefined') return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export function downloadTextArtifact(artifact) {
  if (!artifact?.text) return false;
  const blob = new Blob([artifact.text], { type: artifact.mimeType || 'text/plain;charset=utf-8' });
  return downloadBlob(blob, artifact.filename || 'score');
}
