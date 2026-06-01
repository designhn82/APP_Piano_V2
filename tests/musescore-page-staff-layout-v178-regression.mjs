import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildScoreLayout, COMPOSER_ENGRAVING_ENGINE_VERSION } from '../src/composer/ComposerEngravingEngine.js';
import { COMPOSER_STAFF_INTERACTION_GEOMETRY_VERSION, buildStaffPointerGeometry } from '../src/composer/ComposerStaffInteractionGeometry.js';
import { COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION, buildMuseScoreSystemOpening } from '../src/composer/ComposerMuseScorePageStaffLayout.js';
import { COMPOSER_SCORE_STRUCTURE_RENDERER_VERSION } from '../src/composer/ComposerScoreStructureRendererCore.js';
import { SCORE_STUDIO_VERSION } from '../src/composer/ComposerProjectVersion.js';

const state = {
  measures: Array.from({ length: 4 }).map((_, i) => ({
    id: `m${i + 1}`,
    structure: i === 0 ? { clef1: 'G2', clef2: 'F4', timeSignature: '4/4', keyFifths: 0 } : {},
    events: {
      1: [{ type: 'note', durationId: 'quarter', duration: 960, tick: 0, pitches: [60 + i] }],
      2: [{ type: 'note', durationId: 'quarter', duration: 960, tick: 0, pitches: [48 + i] }]
    }
  }))
};

const layout = buildScoreLayout(state);
assert.match(COMPOSER_ENGRAVING_ENGINE_VERSION, /v178/);
assert.match(COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION, /v178/);
assert.match(COMPOSER_STAFF_INTERACTION_GEOMETRY_VERSION, /v178/);
assert.match(COMPOSER_SCORE_STRUCTURE_RENDERER_VERSION, /v158\.2.*v178/);
assert.equal(SCORE_STUDIO_VERSION, 'v178');

const firstSystem = layout.systems[0];
assert.ok(firstSystem.width >= 1200, 'white page system should be wide');
assert.ok(firstSystem.height >= 330, 'page staff should be taller than compact debug staff');
assert.ok(firstSystem.measures.length >= 1, 'system must contain measures');

const first = firstSystem.measures[0];
assert.ok(first.x0 >= 170, 'staff/measures should leave a MuseScore-like opening area');
assert.ok(first.notationX0 > first.x0 + 55, 'first measure notation must be inset after clef/key/time opening');
assert.ok(first.notationWidth < first.width, 'notation width must be narrower than full measure frame');
assert.ok(first.layout[1][0].x >= first.notationX0, 'treble event should be placed inside notation region');
assert.ok(first.layout[2][0].x >= first.notationX0, 'bass event should be placed inside notation region');

const opening = buildMuseScoreSystemOpening(firstSystem.measures, layout.config);
assert.equal(opening.label, 'Pno.');
assert.ok(opening.braceX < opening.openingBarlineX, 'brace must sit before opening barline');
assert.ok(opening.trebleClefX < first.x0, 'system clef must live in grand staff opening');

const pointer = buildStaffPointerGeometry(firstSystem.measures, { x: first.x0 + 10, y: layout.config.trebleY + 10 }, {
  staffLeft: layout.config.staffLeft,
  measureWidth: first.width,
  trebleY: layout.config.trebleY,
  bassY: layout.config.bassY,
  lineGap: layout.config.lineGap
});
assert.equal(pointer.measureIndex, 0);
assert.equal(pointer.staff, 1);
assert.equal(pointer.beatRatio, 0, 'clicking inside opening zone must clamp to first notation beat, not offset palette apply');
assert.equal(pointer.measureX, first.notationX0, 'palette placement must use notationX0, not full measure x0');
assert.equal(pointer.measureWidth, first.notationWidth, 'palette placement must use notationWidth');

const css = fs.readFileSync('src/ui/styles.css', 'utf8');
assert.ok(css.includes('v178 — MuseScore-like white page score composer reset'));
assert.ok(css.includes('grand-staff-brace-v178'));
assert.ok(css.includes('score-structure-clef-v158r.system-start-v178'));

console.log('musescore-page-staff-layout-v178-regression: OK');
