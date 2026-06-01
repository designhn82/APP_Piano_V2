// src/composer/ComposerMusicXmlRoundtripCompatibilityEngine.js
// v167 — MusicXML Roundtrip MuseScore Compatibility Pro
// Purpose: make MuseScore-origin MusicXML import/edit/export safer by auditing
// structural preservation instead of only checking that XML exists.

import { importMusicXmlToComposerState } from './ComposerMusicXmlImporter.js';
import { exportComposerToMusicXml } from './ComposerEngine.js';
import {
  analyzeMusicXmlStructure,
  buildRoundTripQualityScore,
  diffMusicXmlRoundTrip,
  validateMusicXmlText
} from './ComposerRoundTrip.js';

export const MUSICXML_ROUNDTRIP_COMPAT_VERSION = 'v167-musescore-musicxml-roundtrip-compatibility-pro';

const IMPORTANT_FEATURES = [
  'parts', 'measures', 'notes', 'pitchedNotes', 'rests', 'chords', 'uniqueVoiceCount',
  'staves', 'ties', 'slurs', 'beams', 'articulations', 'ornaments', 'dynamicTotal',
  'repeats', 'endings', 'directions', 'lyrics', 'harmonies', 'durationSum'
];

export function normalizeMusicXmlForComposerRoundTrip(xmlText = '') {
  return String(xmlText || '')
    .replace(/<software>[^<]*<\/software>/gi, '<software>Score Studio Roundtrip</software>')
    .replace(/\s+default-x="[^"]*"/gi, '')
    .replace(/\s+default-y="[^"]*"/gi, '')
    .replace(/\s+relative-x="[^"]*"/gi, '')
    .replace(/\s+relative-y="[^"]*"/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function summarizeRoundTripFeatureMatrix(originalXml, exportedXml) {
  const before = analyzeMusicXmlStructure(originalXml);
  const after = analyzeMusicXmlStructure(exportedXml);
  const rows = IMPORTANT_FEATURES.map((key) => {
    const original = Number(before[key] || 0);
    const exported = Number(after[key] || 0);
    return { key, original, exported, delta: exported - original, ok: original === exported };
  });
  return {
    version: MUSICXML_ROUNDTRIP_COMPAT_VERSION,
    ok: rows.every((r) => r.ok),
    rows,
    before,
    after
  };
}

export function importExportMusicXmlRoundTrip(xmlText, options = {}) {
  const sourceXml = normalizeMusicXmlForComposerRoundTrip(xmlText);
  const importResult = importMusicXmlToComposerState(sourceXml, options);
  const exportedXml = exportComposerToMusicXml(importResult.state);
  const normalizedExport = normalizeMusicXmlForComposerRoundTrip(exportedXml);
  const diff = diffMusicXmlRoundTrip(sourceXml, normalizedExport);
  const matrix = summarizeRoundTripFeatureMatrix(sourceXml, normalizedExport);
  const validation = validateMusicXmlText(normalizedExport);
  const qualityScore = buildRoundTripQualityScore(diff);
  const hardFailures = [
    ...(diff.critical || []),
    ...matrix.rows.filter((r) => ['parts', 'measures', 'pitchedNotes', 'durationSum'].includes(r.key) && !r.ok)
  ];
  return {
    version: MUSICXML_ROUNDTRIP_COMPAT_VERSION,
    ok: validation.ok && hardFailures.length === 0 && qualityScore >= (options.minScore || 88),
    qualityScore,
    importReport: importResult.report,
    state: importResult.state,
    exportedXml: normalizedExport,
    validation,
    diff,
    matrix,
    hardFailures,
    summary: hardFailures.length
      ? `Roundtrip còn lỗi quan trọng: ${hardFailures.map((x) => x.label || x.key).join(', ')}`
      : `Roundtrip MuseScore compatibility OK (${qualityScore}/100)`
  };
}

export function auditComposerStateMusicXmlCompatibility(state, originalXml = '') {
  const exportedXml = exportComposerToMusicXml(state);
  const validation = validateMusicXmlText(exportedXml);
  const exported = analyzeMusicXmlStructure(exportedXml);
  const original = originalXml ? analyzeMusicXmlStructure(originalXml) : null;
  const diff = originalXml ? diffMusicXmlRoundTrip(originalXml, exportedXml) : null;
  const score = diff ? buildRoundTripQualityScore(diff) : validation.ok ? 92 : 0;
  return {
    version: MUSICXML_ROUNDTRIP_COMPAT_VERSION,
    ok: validation.ok && score >= 80,
    score,
    validation,
    original,
    exported,
    diff,
    exportedXml
  };
}

export function buildMuseScoreRoundTripFixtureXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<score-partwise version="4.0">
  <work><work-title>Roundtrip Fixture</work-title></work>
  <identification><creator type="composer">Score Studio QA</creator><encoding><software>MuseScore Studio</software></encoding></identification>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>960</divisions><key><fifths>-2</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>
      <direction placement="above"><direction-type><dynamics><mf/></dynamics></direction-type><staff>1</staff></direction>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>480</duration><voice>1</voice><type>eighth</type><beam number="1">begin</beam><staff>1</staff><notations><articulations><staccato/></articulations><slur type="start" number="1"/></notations></note>
      <note><pitch><step>D</step><alter>1</alter><octave>5</octave></pitch><duration>480</duration><voice>1</voice><type>eighth</type><accidental>sharp</accidental><beam number="1">end</beam><staff>1</staff><notations><slur type="stop" number="1"/></notations></note>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>960</duration><voice>1</voice><type>quarter</type><staff>1</staff><notations><tied type="start"/></notations><tie type="start"/></note>
      <note><rest/><duration>1920</duration><voice>1</voice><type>half</type><staff>1</staff></note>
      <backup><duration>3840</duration></backup>
      <note><rest/><duration>960</duration><voice>2</voice><type>quarter</type><staff>2</staff></note>
      <note><pitch><step>C</step><octave>3</octave></pitch><duration>960</duration><voice>2</voice><type>quarter</type><staff>2</staff></note>
      <note><pitch><step>G</step><octave>3</octave></pitch><duration>960</duration><voice>2</voice><type>quarter</type><staff>2</staff></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>960</duration><voice>2</voice><type>quarter</type><staff>2</staff></note>
    </measure>
    <measure number="2">
      <attributes><key><fifths>1</fifths></key><time><beats>6</beats><beat-type>8</beat-type></time></attributes>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>320</duration><voice>1</voice><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><beam number="1">begin</beam><staff>1</staff><notations><tuplet type="start" number="1"/></notations></note>
      <note><pitch><step>F</step><octave>5</octave></pitch><duration>320</duration><voice>1</voice><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><beam number="1">continue</beam><staff>1</staff></note>
      <note><pitch><step>G</step><octave>5</octave></pitch><duration>320</duration><voice>1</voice><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><beam number="1">end</beam><staff>1</staff><notations><tuplet type="stop" number="1"/></notations></note>
      <note><rest/><duration>1920</duration><voice>1</voice><type>half</type><staff>1</staff></note>
      <backup><duration>2880</duration></backup>
      <note><pitch><step>A</step><octave>2</octave></pitch><duration>1440</duration><voice>2</voice><type>quarter</type><dot/><staff>2</staff></note>
      <note><pitch><step>E</step><octave>3</octave></pitch><duration>1440</duration><voice>2</voice><type>quarter</type><dot/><staff>2</staff></note>
      <barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward" times="2"/></barline>
    </measure>
  </part>
</score-partwise>`;
}
