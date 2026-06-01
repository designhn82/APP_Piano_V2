import assert from 'node:assert/strict';
import {
  createEmptyComposerState,
  normalizeComposerState,
  exportComposerToMusicXml
} from '../src/composer/ComposerEngine.js';
import {
  HYBRID_MUSICXML_PRO_VERIFICATION_VERSION,
  createProfessionalMusicXmlSnapshot,
  importHybridMusicXmlToComposerState,
  verifyProfessionalMusicXmlImportExport,
  buildProfessionalMusicXmlVerificationReport
} from '../src/composer/hybrid/HybridMusicXmlProfessionalVerification.js';

function makeScore() {
  const state = createEmptyComposerState({ title: 'v191 Roundtrip QA', composer: 'Score Studio', tempo: 108, timeSignature: '4/4', keyFifths: 1, measureCount: 3 });
  state.measures[0].structure = { keyFifths: 1, timeSignature: '4/4', clef1: 'G2', clef2: 'F4', repeatStart: true, rehearsalMark: 'A' };
  state.measures[0].events[1] = [
    { id: 'n1', rest: false, pitches: [60], duration: 960, durationId: 'quarter', voice: 1, velocity: 88, notation: { accidental: 'natural', dynamic: 'mf', articulation: 'staccato', fingering: '1', lyric: 'la', tieStart: true } },
    { id: 'n2', rest: false, pitches: [64, 67], duration: 960, durationId: 'quarter', voice: 1, velocity: 88, notation: { notehead: 'diamond', slurStart: true } },
    { id: 'r1', rest: true, duration: 960, durationId: 'quarter', voice: 1, notation: {} },
    { id: 'n3', rest: false, pitches: [65], duration: 960, durationId: 'quarter', voice: 1, velocity: 88, notation: { articulation: 'accent', slurStop: true, tieStop: true } }
  ];
  state.measures[0].events[2] = [
    { id: 'l1', rest: false, pitches: [48], duration: 1920, durationId: 'half', voice: 2, velocity: 80, notation: { fingering: '5' } },
    { id: 'lr1', rest: true, duration: 1920, durationId: 'half', voice: 2, notation: {} }
  ];
  state.measures[1].structure = { repeatEnd: true, repeatTimes: 2, endingStart: true, endingNumber: '1', barStyle: 'light-heavy' };
  state.measures[1].events[1] = [
    { id: 'n4', rest: false, pitches: [62], duration: 1920, durationId: 'half', voice: 1, velocity: 88, notation: { accidental: 'sharp', lyric: 'do' } },
    { id: 'n5', rest: false, pitches: [64], duration: 1920, durationId: 'half', voice: 1, velocity: 88, notation: { fingering: '3' } }
  ];
  state.measures[1].events[2] = [
    { id: 'l2', rest: false, pitches: [43], duration: 3840, durationId: 'whole', voice: 2, velocity: 76, notation: {} }
  ];
  state.measures[2].structure = { timeSignature: '3/4', clef1: 'G2', clef2: 'F4', paletteDirections: [{ id: 'tempo1', type: 'tempo', value: '𝅘𝅥 = 108', tempoText: '𝅘𝅥 = 108', tempoBpm: 108, staff: 1, placement: 'above' }, { id: 'ped1', type: 'pedal', value: 'Ped.', staff: 2, placement: 'below' }] };
  state.measures[2].events[1] = [
    { id: 'n6', rest: false, pitches: [67], duration: 960, durationId: 'quarter', voice: 1, velocity: 90, notation: { articulation: 'tenuto' } },
    { id: 'n7', rest: false, pitches: [69], duration: 960, durationId: 'quarter', voice: 1, velocity: 90, notation: {} },
    { id: 'n8', rest: false, pitches: [71], duration: 960, durationId: 'quarter', voice: 1, velocity: 90, notation: {} }
  ];
  state.measures[2].events[2] = [
    { id: 'l3', rest: false, pitches: [47], duration: 2880, durationId: 'dotted-half', voice: 2, velocity: 80, notation: {} }
  ];
  return normalizeComposerState(state);
}

const score = makeScore();
const xml = exportComposerToMusicXml(score);
assert.ok(xml.includes('<score-partwise'), 'export MusicXML must be score-partwise');
assert.ok(xml.includes('<repeat direction="forward"'), 'repeat start must be exported');
assert.ok(xml.includes('<repeat direction="backward"'), 'repeat end must be exported');
assert.ok(xml.includes('<fingering>1</fingering>'), 'fingering must be exported');
assert.ok(xml.includes('<lyric><text>la</text></lyric>'), 'lyrics must be exported');

const imported = importHybridMusicXmlToComposerState(xml);
assert.equal(imported.measures.length, score.measures.length, 'import must preserve measure count');
assert.equal(imported.measures[0].events[1][0].pitches[0], 60, 'import must preserve pitch C4');
assert.equal(imported.measures[0].events[1][0].duration, 960, 'import must preserve duration');
assert.equal(imported.measures[0].events[1][0].notation.fingering, '1', 'import must preserve fingering');
assert.equal(imported.measures[0].events[1][0].notation.lyric, 'la', 'import must preserve lyric');
assert.equal(imported.measures[1].structure.repeatEnd, true, 'import must preserve repeat end');
assert.equal(imported.measures[1].structure.repeatTimes, 2, 'import must preserve repeat times');

const snapshot = createProfessionalMusicXmlSnapshot(score);
assert.equal(snapshot.version, HYBRID_MUSICXML_PRO_VERIFICATION_VERSION);
assert.equal(snapshot.supportedObjects.notes, 11, 'snapshot must count note events');
assert.equal(snapshot.supportedObjects.rests, 2, 'snapshot must count real rests only');
assert.ok(snapshot.supportedObjects.accidentals >= 2, 'snapshot must count accidentals');
assert.ok(snapshot.supportedObjects.fingering >= 3, 'snapshot must count fingering');

const report = verifyProfessionalMusicXmlImportExport(score);
assert.equal(report.version, HYBRID_MUSICXML_PRO_VERIFICATION_VERSION);
assert.equal(report.ok, true, JSON.stringify(report.errors, null, 2));
assert.equal(report.compatibility.canExportMusicXml, true);
assert.equal(report.compatibility.canImportOwnMusicXml, true);
assert.equal(report.importedSnapshot.measureCount, report.sourceSnapshot.measureCount);
assert.equal(report.importedSnapshot.noteCount, report.sourceSnapshot.noteCount);
assert.equal(report.importedSnapshot.restCount, report.sourceSnapshot.restCount);
assert.ok(report.reExportedMusicXml.includes('<score-partwise'), 're-export must still be MusicXML');

const jsonReport = buildProfessionalMusicXmlVerificationReport(score);
assert.ok(jsonReport.includes('v191 MusicXML verification OK'), 'report summary must be human-readable');
console.log('musicxml-import-export-professional-verification-v191-regression: OK');
