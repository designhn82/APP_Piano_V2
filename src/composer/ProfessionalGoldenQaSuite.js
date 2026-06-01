// v170 — Professional Golden QA Suite
// A compact but broad regression harness for the composer pipeline.

import { buildScoreLayout, ENGRAVING_DEFAULTS } from './ComposerEngravingEngine.js';
import { buildPlaybackSemanticPlan } from './ComposerPlaybackSemantics.js';
import { buildPlaybackEngravingSync } from './engraving/PlaybackSyncEngravingEngine.js';
import { buildPageViewPrintLayout, normalizePageViewPrintSettings } from './engraving/PageViewPrintLayoutEngine.js';
import { exportComposerToMusicXml } from './ComposerEngine.js';
import { auditComposerStateMusicXmlCompatibility } from './ComposerMusicXmlRoundtripCompatibilityEngine.js';

export const PROFESSIONAL_GOLDEN_QA_VERSION = 'v170-professional-golden-qa-suite';

const TICKS = { whole: 3840, half: 1920, quarter: 960, eighth: 480, sixteenth: 240, thirtysecond: 120, sixtyfourth: 60 };
const note = (id, durationId, tick, pitches, notation = {}, voice = 1) => ({ id, durationId, duration: TICKS[durationId] || 960, tick, pitches, rest: false, voice, notation });
const rest = (id, durationId, tick, voice = 1) => ({ id, durationId, duration: TICKS[durationId] || 960, tick, pitches: [], rest: true, voice });

export function createGoldenFixtures() {
  return [
    {
      id: 'simple-melody',
      title: 'Simple Melody',
      state: baseState('Simple Melody', [
        m('m1', [note('sm1', 'quarter', 0, [60]), note('sm2', 'quarter', 960, [62]), note('sm3', 'quarter', 1920, [64], { articulation: 'staccato' }), note('sm4', 'quarter', 2880, [65])], [note('sml', 'whole', 0, [48])])
      ])
    },
    {
      id: 'two-hand-piano-chords',
      title: 'Two Hand Piano Chords',
      state: baseState('Two Hand Piano Chords', [
        m('c1', [note('ch1', 'half', 0, [60, 64, 67], { dynamic: 'mf' }), note('ch2', 'half', 1920, [62, 65, 69])], [note('cl1', 'half', 0, [36, 43]), note('cl2', 'half', 1920, [38, 45])]),
        m('c2', [note('ch3', 'quarter', 0, [67, 71, 74]), note('ch4', 'quarter', 960, [65, 69, 72]), rest('cr', 'half', 1920)], [note('cl3', 'whole', 0, [40])])
      ])
    },
    {
      id: 'beam-tuplet-voice',
      title: 'Beam Tuplet Voice',
      state: baseState('Beam Tuplet Voice', [
        m('b1', [
          note('b1a', 'eighth', 0, [72], {}, 1), note('b1b', 'eighth', 480, [74], {}, 1), note('b1c', 'sixteenth', 960, [76], {}, 1), note('b1d', 'sixteenth', 1200, [77], {}, 1),
          note('b1v2', 'half', 0, [60], {}, 2)
        ], [rest('b1l', 'whole', 0)]),
        m('t1', [note('tr1', 'eighth-triplet', 0, [67]), note('tr2', 'eighth-triplet', 320, [69]), note('tr3', 'eighth-triplet', 640, [71]), note('tr4', 'quarter', 960, [72]), rest('trr', 'half', 1920)], [note('trl', 'whole', 0, [43])])
      ])
    },
    {
      id: 'symbols-dynamics-layout',
      title: 'Symbols Dynamics Layout',
      state: baseState('Symbols Dynamics Layout', [
        m('s1', [note('sy1', 'quarter', 0, [64], { accidental: 'sharp', articulation: 'accent', dynamic: 'f' }), note('sy2', 'quarter', 960, [65], { ornament: 'trill' }), note('sy3', 'half', 1920, [67], { fermata: true })], [note('syl', 'whole', 0, [40], { pedal: 'start' })]),
        m('s2', [note('sy4', 'quarter', 0, [69], { dynamic: 'p' }), note('sy5', 'quarter', 960, [67]), note('sy6', 'half', 1920, [65])], [note('syl2', 'whole', 0, [41], { pedal: 'stop' })])
      ])
    }
  ];
}

function baseState(title, measures) {
  return { title, composer: 'Golden QA', tempo: 96, timeSignature: '4/4', keyFifths: 0, pageLayout: normalizePageViewPrintSettings({ pagePreset: 'A4' }), measures };
}
function m(id, treble, bass, structure = {}) {
  return { id, structure: { clef1: 'G2', clef2: 'F4', timeSignature: '4/4', keyFifths: 0, ...structure }, events: { 1: treble, 2: bass } };
}

function countCollisions(scoreLayout = {}) {
  let collisions = 0;
  for (const sys of scoreLayout.systems || []) {
    for (const measure of sys.measures || []) {
      collisions += Number(measure.layoutAudit?.noteCollisions || 0);
      collisions += Number(measure.layoutAudit?.overflowEvents || 0);
    }
  }
  return collisions;
}

export function runGoldenQaSuite(options = {}) {
  const fixtures = options.fixtures || createGoldenFixtures();
  const results = [];
  for (const fixture of fixtures) {
    const scoreLayout = buildScoreLayout(fixture.state, ENGRAVING_DEFAULTS);
    const playback = buildPlaybackSemanticPlan(fixture.state, { tempo: fixture.state.tempo });
    const sync = buildPlaybackEngravingSync(fixture.state, { scoreLayout, playbackPlan: playback });
    const page = buildPageViewPrintLayout(fixture.state, scoreLayout, fixture.state.pageLayout);
    const musicXml = exportComposerToMusicXml(fixture.state);
    let roundtrip = { score: 0, ok: false };
    try { roundtrip = auditComposerStateMusicXmlCompatibility(fixture.state, musicXml); } catch (err) { roundtrip = { score: 0, ok: false, error: String(err?.message || err) }; }
    const collisions = countCollisions(scoreLayout);
    const checks = {
      layout: (scoreLayout.systems || []).length > 0 && collisions === 0,
      playback: (playback.events || []).length > 0,
      sync: sync.audit.ok && sync.audit.mappedEvents === sync.audit.playbackEvents,
      page: page.audit?.ok === true,
      musicXml: /<score-partwise/.test(musicXml),
      roundtrip: Number(roundtrip.score || 0) >= 80
    };
    const passed = Object.values(checks).filter(Boolean).length;
    const total = Object.keys(checks).length;
    results.push({ id: fixture.id, title: fixture.title, checks, passed, total, score: Math.round((passed / total) * 100), collisions, playbackEvents: playback.events.length, syncMapped: sync.audit.mappedEvents, pages: page.pageCount || (page.pages || []).length, roundtripScore: roundtrip.score || 0 });
  }
  const failed = results.filter((r) => r.passed !== r.total);
  return { version: PROFESSIONAL_GOLDEN_QA_VERSION, totalFixtures: results.length, passedFixtures: results.length - failed.length, failedFixtures: failed.length, score: Math.round(results.reduce((s, r) => s + r.score, 0) / Math.max(1, results.length)), ok: failed.length === 0, results, failed };
}

export function summarizeGoldenQa(report = {}) {
  return `${report.version}: ${report.passedFixtures}/${report.totalFixtures} fixtures · score ${report.score}`;
}
