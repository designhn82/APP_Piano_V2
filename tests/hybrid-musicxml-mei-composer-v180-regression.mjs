import assert from 'node:assert/strict';
import {
  HYBRID_COMPOSER_VERSION,
  HYBRID_MUSICXML_MEI_BRIDGE_VERSION,
  HYBRID_PALETTE_CAPABILITY,
  applyHybridComposerCommand,
  buildHybridWorkingDocument,
  buildSvgInteractionMap,
  renderMusicXmlWithVerovio,
  summarizeHybridComposer,
  validateHybridComposerState
} from '../src/composer/hybrid/index.js';
import { createBlankStaffComposerState } from '../src/composer/ComposerEngine.js';

let state = createBlankStaffComposerState({ title: 'Hybrid Test', composer: 'QA', tempo: 96, measureCount: 2 });
assert.ok(['v180-hybrid-musicxml-mei-composer-engine','v182-professional-palette-command-system','v187-full-palette-reliability-pack','v188-true-staff-hit-test-note-placement'].includes(HYBRID_COMPOSER_VERSION));
assert.equal(HYBRID_MUSICXML_MEI_BRIDGE_VERSION, 'v180.2-hybrid-musicxml-mei-vite-safe-bridge');
assert.equal(HYBRID_PALETTE_CAPABILITY.notes.status, 'ready');
assert.equal(HYBRID_PALETTE_CAPABILITY.rests.status, 'ready');
assert.equal(HYBRID_PALETTE_CAPABILITY.dynamics.status, 'partial');
assert.ok(['disabled','partial'].includes(HYBRID_PALETTE_CAPABILITY.pedal.status));

let r = applyHybridComposerCommand(state, { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 60, durationId: 'quarter', beatRatio: 0.1 });
assert.equal(r.ok, true, r.error);
state = r.state;
r = applyHybridComposerCommand(state, { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 64, durationId: 'quarter', beatRatio: 0.35 });
assert.equal(r.ok, true, r.error);
state = r.state;
r = applyHybridComposerCommand(state, { type: 'rest.insert', measureIndex: 0, staff: 1, durationId: 'half', beatRatio: 0.7 });
assert.equal(r.ok, true, r.error);
state = r.state;

const valid = validateHybridComposerState(state);
assert.equal(valid.ok, true);
assert.equal(valid.measureReports[0].staves[0].status, 'complete');

const overflow = applyHybridComposerCommand(state, { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 67, durationId: 'quarter' });
assert.equal(overflow.ok, false, 'must reject measure overflow instead of inserting junk notes');
assert.match(overflow.error, /không đủ phách/);

const doc = buildHybridWorkingDocument(state);
assert.equal(doc.version, HYBRID_COMPOSER_VERSION);
assert.match(doc.musicXml, /<score-partwise/);
assert.match(doc.musicXml, /<work-title>Hybrid Test<\/work-title>/);
assert.match(doc.musicXml, /<step>C<\/step>/);
assert.match(doc.musicXml, /<step>E<\/step>/);
assert.match(doc.musicXml, /<rest\/>/);

const summary = summarizeHybridComposer(state);
assert.equal(summary.notes, 2);
assert.equal(summary.rests, 1);
assert.ok(summary.readyPalettes >= 3);

const fakeMap = buildSvgInteractionMap('<svg><g id="measure-1" class="measure"><g id="note-1" class="note"></g></g></svg>');
assert.equal(fakeMap.hasNotes, true);
assert.equal(fakeMap.hasMeasures, true);
assert.equal(fakeMap.elementCount, 2);

const render = await renderMusicXmlWithVerovio(doc.musicXml, { pageWidth: 1000, pageHeight: 1200, scale: 30 });
assert.equal(render.ok, true, render.error || 'Verovio render failed');
assert.match(render.svg, /<svg/);
assert.ok(render.svg.length > 1000, 'SVG renderer should contain a real visible score, not an empty placeholder');
assert.ok(['verovio', 'fallback-svg'].includes(render.engine), 'renderer must use Verovio or safe fallback without crashing Vite');

console.log('hybrid-musicxml-mei-composer-v180-regression: OK', { engine: render.engine, svgBytes: render.svg.length, summary: summary.summary });
