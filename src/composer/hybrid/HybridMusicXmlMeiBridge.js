// src/composer/hybrid/HybridMusicXmlMeiBridge.js
// v180.2: Vite-safe optional Verovio bridge.
// IMPORTANT: Do not use literal dynamic imports like import('verovio/esm') here.
// Vite analyzes those at dev-server pre-transform time and will crash if a local
// install has a different Verovio export map. We resolve Verovio at runtime and
// fall back to a safe SVG renderer when unavailable.

import { buildHybridWorkingDocument, HYBRID_COMPOSER_VERSION } from './HybridComposerModel.js';

export const HYBRID_MUSICXML_MEI_BRIDGE_VERSION = 'v180.2-hybrid-musicxml-mei-vite-safe-bridge';

let toolkitPromise = null;
let lastDependencyError = null;

function dynamicImport(spec) {
  // The ignore comment prevents Vite from trying to pre-resolve optional Verovio
  // subpaths while transforming the source file.
  return import(/* @vite-ignore */ spec);
}

async function tryImport(spec) {
  try {
    return { ok: true, spec, module: await dynamicImport(spec) };
  } catch (error) {
    return { ok: false, spec, error };
  }
}

export async function createVerovioToolkit() {
  if (!toolkitPromise) {
    toolkitPromise = (async () => {
      const wasmResult = await tryImport('verovio/wasm');
      const esmResult = await tryImport('verovio/esm');

      if (wasmResult.ok && esmResult.ok) {
        const createVerovioModule = wasmResult.module.default || wasmResult.module;
        const { VerovioToolkit } = esmResult.module;
        if (typeof createVerovioModule !== 'function' || typeof VerovioToolkit !== 'function') {
          throw new Error('Package verovio đã tải được nhưng API không đúng: thiếu create module hoặc VerovioToolkit.');
        }
        const VerovioModule = await createVerovioModule();
        return new VerovioToolkit(VerovioModule);
      }

      // Some Verovio builds expose the toolkit from the root package.
      const rootResult = await tryImport('verovio');
      if (rootResult.ok) {
        const root = rootResult.module.default || rootResult.module;
        if (typeof root?.toolkit === 'function') return new root.toolkit();
        if (typeof root?.VerovioToolkit === 'function') return new root.VerovioToolkit();
        if (typeof root === 'function') return new root();
      }

      const details = [wasmResult, esmResult, rootResult]
        .filter(Boolean)
        .map((r) => `${r.spec}: ${r.ok ? 'OK' : (r.error?.code || r.error?.message || String(r.error))}`)
        .join(' | ');
      throw new Error(`Không tải được Verovio runtime. ${details}`);
    })()
      .catch((error) => {
        toolkitPromise = null;
        lastDependencyError = error;
        throw error;
      });
  }
  return toolkitPromise;
}

function extractTitle(musicXml = '') {
  const m = String(musicXml).match(/<work-title>([^<]+)<\/work-title>/);
  return m ? m[1] : 'Hybrid Composer Score';
}

function countNotes(musicXml = '') {
  const xml = String(musicXml || '');
  const notes = (xml.match(/<note>/g) || []).length;
  const rests = (xml.match(/<rest\s*\/>/g) || []).length;
  return { notes, rests };
}

export function renderMusicXmlFallbackSvg(musicXml = '', options = {}) {
  const title = extractTitle(musicXml);
  const { notes, rests } = countNotes(musicXml);
  const pageWidth = Number(options.pageWidth || 1000);
  const pageHeight = Number(options.pageHeight || 520);
  const staffLeft = 90;
  const staffRight = pageWidth - 70;
  const staffTop = 145;
  const staffGap = 12;
  const noteCount = Math.max(1, notes + rests);
  const usable = Math.max(220, staffRight - staffLeft - 140);
  const noteGlyphs = Array.from({ length: noteCount }, (_, i) => {
    const x = staffLeft + 120 + (usable * (i + 0.5)) / noteCount;
    const y = staffTop + 24 + ((i % 5) - 2) * 6;
    const cls = i < notes ? 'note' : 'rest';
    const glyph = i < notes
      ? `<ellipse id="note-${i + 1}" class="note" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="8" ry="6" fill="#111"/>`
      : `<text id="rest-${i + 1}" class="rest" x="${x.toFixed(1)}" y="${(staffTop + 28).toFixed(1)}" font-size="22" text-anchor="middle">𝄽</text>`;
    return glyph;
  }).join('\n      ');

  const staffLines = Array.from({ length: 5 }, (_, i) => {
    const y = staffTop + i * staffGap;
    return `<line x1="${staffLeft}" y1="${y}" x2="${staffRight}" y2="${y}" stroke="#111" stroke-width="1"/>`;
  }).join('\n      ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidth}" height="${pageHeight}" viewBox="0 0 ${pageWidth} ${pageHeight}" class="hybrid-fallback-score-svg">
  <rect x="0" y="0" width="${pageWidth}" height="${pageHeight}" fill="#fff"/>
  <text x="${pageWidth / 2}" y="60" text-anchor="middle" font-family="Georgia, serif" font-size="26" font-weight="600">${title}</text>
  <g id="measure-1" class="measure hybrid-fallback-measure" font-family="serif">
    <text x="35" y="${staffTop + 30}" font-size="28" font-weight="600">Pno.</text>
    <text x="${staffLeft + 18}" y="${staffTop + 42}" font-size="52">𝄞</text>
    ${staffLines}
    <line x1="${staffLeft}" y1="${staffTop}" x2="${staffLeft}" y2="${staffTop + 4 * staffGap}" stroke="#111" stroke-width="2"/>
    <line x1="${staffRight}" y1="${staffTop}" x2="${staffRight}" y2="${staffTop + 4 * staffGap}" stroke="#111" stroke-width="1"/>
    ${noteGlyphs}
  </g>
  <text x="${pageWidth / 2}" y="${pageHeight - 32}" text-anchor="middle" font-size="13" fill="#777">Fallback SVG renderer — cài đúng verovio để dùng engraving SVG chuyên nghiệp.</text>
</svg>`;
}

export async function renderMusicXmlWithVerovio(musicXml, options = {}) {
  const opts = {
    inputFrom: 'musicxml',
    adjustPageHeight: true,
    breaks: 'auto',
    scale: 38,
    pageWidth: 2100,
    pageHeight: 2970,
    ...options
  };

  try {
    const toolkit = await createVerovioToolkit();
    try { toolkit.setOptions?.(opts); } catch {}
    const loaded = toolkit.loadData(String(musicXml || ''));
    const svg = toolkit.renderToSVG(1, {});
    let mei = '';
    try { mei = toolkit.getMEI?.({}) || ''; } catch {}
    return {
      version: HYBRID_MUSICXML_MEI_BRIDGE_VERSION,
      ok: Boolean(svg && String(svg).includes('<svg')),
      loaded,
      mei,
      svg,
      options: opts,
      engine: 'verovio',
      dependencyError: null
    };
  } catch (error) {
    const svg = renderMusicXmlFallbackSvg(musicXml, opts);
    return {
      version: HYBRID_MUSICXML_MEI_BRIDGE_VERSION,
      ok: true,
      loaded: false,
      mei: '',
      svg,
      options: opts,
      engine: 'fallback-svg',
      dependencyError: error?.message || String(error),
      lastDependencyError: lastDependencyError?.message || null
    };
  }
}

export async function renderHybridComposerDocument(state, options = {}) {
  const doc = buildHybridWorkingDocument(state);
  const render = await renderMusicXmlWithVerovio(doc.musicXml, options.verovio || {});
  return {
    version: HYBRID_MUSICXML_MEI_BRIDGE_VERSION,
    ok: render.ok && doc.validation.ok,
    sourceVersion: HYBRID_COMPOSER_VERSION,
    document: doc,
    render,
    fallback: render.engine === 'fallback-svg' ? 'safe-svg-renderer' : null,
    error: render.dependencyError || null
  };
}

export function buildSvgInteractionMap(svgText = '') {
  const svg = String(svgText || '');
  const ids = Array.from(svg.matchAll(/id="([^"]+)"/g)).map((m) => m[1]);
  const classes = Array.from(svg.matchAll(/class="([^"]+)"/g)).map((m) => m[1]);
  return {
    version: HYBRID_MUSICXML_MEI_BRIDGE_VERSION,
    ids,
    classes,
    hasNotes: /class="[^"]*note/i.test(svg) || /id="note-/i.test(svg),
    hasMeasures: /measure/i.test(svg),
    elementCount: ids.length,
    policy: 'Use this map for overlay selection; never mutate Verovio SVG directly.'
  };
}
