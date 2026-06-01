import assert from 'node:assert/strict';
import { createBlankStaffComposerState, getDuration } from '../src/composer/ComposerEngine.js';
import { buildScoreLayout, ENGRAVING_DEFAULTS } from '../src/composer/ComposerEngravingEngine.js';
import { applyHybridComposerCommand } from '../src/composer/hybrid/HybridComposerModel.js';
import {
  HYBRID_STAFF_HIT_TEST_VERSION,
  activeClefForStaff,
  pitchFromStaffY,
  resolveTrueStaffHitTarget,
  targetToDropPayload
} from '../src/composer/hybrid/HybridStaffHitTest.js';

const state0 = createBlankStaffComposerState({ title: 'v188 hit test', measureCount: 4, timeSignature: '4/4' });
const layout0 = buildScoreLayout(state0);
const system = layout0.systems[0].measures;
const first = system[0];
const opts = {
  measureWidth: layout0.systems[0].measureWidth,
  staffLeft: ENGRAVING_DEFAULTS.staffLeft,
  staffRight: ENGRAVING_DEFAULTS.staffRight,
  trebleY: ENGRAVING_DEFAULTS.trebleY,
  bassY: ENGRAVING_DEFAULTS.bassY,
  lineGap: ENGRAVING_DEFAULTS.lineGap,
  durationId: 'quarter'
};

assert.equal(HYBRID_STAFF_HIT_TEST_VERSION, 'v188-true-staff-hit-test-note-placement');
assert.equal(activeClefForStaff(state0, 0, 1), 'G2');
assert.equal(activeClefForStaff(state0, 0, 2), 'F4');

const midTrebleX = first.notationX0 + first.notationWidth * 0.52;
const trebleMiddleY = ENGRAVING_DEFAULTS.trebleY + ENGRAVING_DEFAULTS.lineGap * 2;
const target = resolveTrueStaffHitTarget(state0, system, { x: midTrebleX, y: trebleMiddleY }, opts);
assert.equal(target.ok, true);
assert.equal(target.measureIndex, 0);
assert.equal(target.staff, 1);
assert.equal(target.role, 'notation');
assert.equal(target.tick % getDuration('quarter').ticks, 0);
assert.equal(target.insertIndex, 0);
assert.equal(target.pitchInfo.clef, 'G2');
assert.equal(typeof target.pitchInfo.label, 'string');

const opening = resolveTrueStaffHitTarget(state0, system, { x: first.x0 + 15, y: trebleMiddleY }, opts);
assert.equal(opening.ok, false);
assert.equal(opening.role, 'opening-non-notation');

const bassTarget = resolveTrueStaffHitTarget(state0, system, { x: midTrebleX, y: ENGRAVING_DEFAULTS.bassY + ENGRAVING_DEFAULTS.lineGap * 2 }, opts);
assert.equal(bassTarget.ok, true);
assert.equal(bassTarget.staff, 2);
assert.equal(bassTarget.pitchInfo.clef, 'F4');

const alto = pitchFromStaffY(ENGRAVING_DEFAULTS.trebleY + ENGRAVING_DEFAULTS.lineGap * 2, 1, 'C3', opts);
assert.equal(alto.clef, 'C3');
assert.equal(alto.label.includes('C') || alto.step === 'C', true);

const drop = targetToDropPayload(target, { type: 'note', value: 'quarter' }, 'test-v188');
assert.equal(drop.measureIndex, 0);
assert.equal(drop.staff, 1);
assert.equal(drop.tick, target.tick);
assert.equal(drop.hitTest.version, HYBRID_STAFF_HIT_TEST_VERSION);

const res = applyHybridComposerCommand(state0, {
  type: 'note.insert',
  measureIndex: drop.measureIndex,
  staff: drop.staff,
  pitch: drop.pitch,
  durationId: 'quarter',
  insertIndex: drop.insertIndex,
  tick: drop.tick,
  beatRatio: drop.beatRatio,
  source: 'v188-test'
});
assert.equal(res.ok, true);
assert.equal(res.event.tick, drop.tick);
assert.equal(res.event.hybrid.tick, drop.tick);
assert.equal(res.event.hybrid.version, 'v188-true-staff-hit-test-note-placement');

console.log('true-staff-hit-test-note-placement-v188-regression: OK');
