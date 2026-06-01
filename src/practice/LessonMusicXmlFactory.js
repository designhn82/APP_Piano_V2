// src/practice/LessonMusicXmlFactory.js
// Phase 15: tạo MusicXML riêng cho từng bài học.
// Không phụ thuộc React. Không lưu XML lớn vào localStorage.

const STEP_TO_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SEMITONE_TO_STEP = [
  ["C", 0], ["C", 1], ["D", 0], ["D", 1], ["E", 0], ["F", 0],
  ["F", 1], ["G", 0], ["G", 1], ["A", 0], ["A", 1], ["B", 0]
];

export function midiToPitch(midi = 60) {
  const n = Math.max(0, Math.min(127, Number(midi) || 60));
  const pc = ((n % 12) + 12) % 12;
  const [step, alter] = SEMITONE_TO_STEP[pc];
  return { step, alter, octave: Math.floor(n / 12) - 1 };
}

export function pitchNameToMidi(name = "C4") {
  const m = String(name).trim().match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
  if (!m) return 60;
  const step = m[1].toUpperCase();
  const accidental = m[2];
  const octave = Number(m[3]);
  let semitone = STEP_TO_SEMITONE[step] ?? 0;
  if (accidental === "#") semitone += 1;
  if (accidental === "b") semitone -= 1;
  return (octave + 1) * 12 + semitone;
}

export function normalizeNoteToken(token) {
  if (typeof token === "number") return { midi: token, duration: 1, staff: token < 60 ? 2 : 1 };

  if (typeof token === "string") {
    if (token.toLowerCase() === "rest" || token === "-") return { rest: true, duration: 1, staff: 1 };
    const midi = pitchNameToMidi(token);
    return { midi, duration: 1, staff: midi < 60 ? 2 : 1 };
  }

  if (Array.isArray(token)) {
    return { chord: token.map((x) => normalizeNoteToken(x)).filter((x) => !x.rest), duration: 1, staff: 1 };
  }

  if (token && typeof token === "object") {
    if (token.rest) return { rest: true, duration: Number(token.duration || 1), staff: Number(token.staff || 1) };

    if (Array.isArray(token.chord)) {
      return {
        chord: token.chord.map((x) => normalizeNoteToken(x)).filter((x) => !x.rest),
        duration: Number(token.duration || 1),
        staff: Number(token.staff || 1)
      };
    }

    const midi = Number.isFinite(Number(token.midi))
      ? Number(token.midi)
      : Number.isFinite(Number(token.pitch))
      ? Number(token.pitch)
      : pitchNameToMidi(token.note || token.name || "C4");

    return {
      midi,
      duration: Number(token.duration || 1),
      staff: Number(token.staff || (midi < 60 ? 2 : 1)),
      velocity: Number(token.velocity || 84)
    };
  }

  return { midi: 60, duration: 1, staff: 1 };
}

export function lessonToSequence(lesson = {}) {
  const ex = lesson.exercise || lesson.practiceExercise || {};
  const raw = lesson.sequence || ex.sequence || ex.notes || ex.targetNotes || lesson.targetNotes || [];

  if (raw.length) return raw.map(normalizeNoteToken);

  const type = ex.type || lesson.type || "note_trainer";
  const title = `${lesson.level || ""} ${lesson.title || ""}`;

  if (type === "chord_trainer") {
    return [
      { chord: ["C4", "E4", "G4"], duration: 2 },
      { chord: ["F3", "A3", "C4"], duration: 2 },
      { chord: ["G3", "B3", "D4"], duration: 2 },
      { chord: ["C4", "E4", "G4"], duration: 2 }
    ].map(normalizeNoteToken);
  }

  if (type === "left_hand" || /tay trái/i.test(title)) {
    return ["C3", "G3", "C3", "G3", "F3", "C3", "G2", "C3"].map(normalizeNoteToken);
  }

  if (type === "two_hand" || /hai tay|ghép/i.test(title)) {
    return [
      { chord: ["C3", "C4"], duration: 1 },
      { chord: ["G3", "D4"], duration: 1 },
      { chord: ["C3", "E4"], duration: 1 },
      { chord: ["G3", "G4"], duration: 1 }
    ].map(normalizeNoteToken);
  }

  if (/rose|méthode|method/i.test(title)) {
    return ["C4", "D4", "E4", "C4", "D4", "E4", "F4", "G4"].map(normalizeNoteToken);
  }

  return ["C4", "D4", "E4", "F4", "G4", "F4", "E4", "D4", "C4"].map(normalizeNoteToken);
}

function durationType(durationDivs, divisions = 4) {
  if (durationDivs >= divisions * 4) return "whole";
  if (durationDivs >= divisions * 2) return "half";
  if (durationDivs >= divisions) return "quarter";
  if (durationDivs >= divisions / 2) return "eighth";
  return "16th";
}

function noteXml(note, durationDivs, divisions = 4, isChord = false) {
  if (note.rest) {
    return `
      <note>
        <rest/>
        <duration>${durationDivs}</duration>
        <voice>1</voice>
        <type>${durationType(durationDivs, divisions)}</type>
        <staff>${note.staff || 1}</staff>
      </note>`;
  }

  const pitch = midiToPitch(note.midi);
  const alterXml = pitch.alter ? `<alter>${pitch.alter}</alter>` : "";
  const chordXml = isChord ? "<chord/>" : "";

  return `
      <note>
        ${chordXml}
        <pitch>
          <step>${pitch.step}</step>
          ${alterXml}
          <octave>${pitch.octave}</octave>
        </pitch>
        <duration>${durationDivs}</duration>
        <voice>${note.staff === 2 ? 5 : 1}</voice>
        <type>${durationType(durationDivs, divisions)}</type>
        <staff>${note.staff || 1}</staff>
      </note>`;
}

function escapeXml(s = "") {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildLessonMusicXml(lesson = {}, options = {}) {
  const title = escapeXml(options.title || lesson.title || lesson.name || "Practice Lesson");
  const composer = escapeXml(options.composer || "Piano Training App");
  const divisions = Number(options.divisions || 4);
  const beats = Number(options.beats || lesson.beats || 4);
  const beatType = Number(options.beatType || lesson.beatType || 4);
  const tempo = Number(options.tempo || lesson.tempo || lesson.bpm || 72);
  const sequence = lessonToSequence(lesson);

  let measureNumber = 1;
  let measureUsed = 0;
  let body = "";
  let openedMeasure = false;

  function openMeasure() {
    openedMeasure = true;
    body += `
    <measure number="${measureNumber}">`;
    if (measureNumber === 1) {
      body += `
      <attributes>
        <divisions>${divisions}</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      <direction placement="above">
        <direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${tempo}</per-minute></metronome></direction-type>
        <sound tempo="${tempo}"/>
      </direction>`;
    }
  }

  function closeMeasure() {
    if (!openedMeasure) return;
    body += `
    </measure>`;
    openedMeasure = false;
    measureNumber += 1;
    measureUsed = 0;
  }

  openMeasure();

  for (const token of sequence) {
    const normalized = normalizeNoteToken(token);
    const dur = Math.max(1, Math.round(Number(normalized.duration || 1) * divisions));

    if (measureUsed + dur > beats * divisions) {
      closeMeasure();
      openMeasure();
    }

    if (normalized.chord?.length) {
      normalized.chord.forEach((n, index) => {
        body += noteXml(n, dur, divisions, index > 0);
      });
    } else {
      body += noteXml(normalized, dur, divisions, false);
    }

    measureUsed += dur;
  }

  const measureSize = beats * divisions;
  if (measureUsed > 0 && measureUsed < measureSize) {
    body += noteXml({ rest: true, staff: 1 }, measureSize - measureUsed, divisions, false);
  }

  closeMeasure();

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${title}</work-title></work>
  <identification>
    <creator type="composer">${composer}</creator>
    <encoding><software>Piano Training App Course Loader</software></encoding>
  </identification>
  <part-list>
    <score-part id="P1">
      <part-name>Piano</part-name>
      <score-instrument id="P1-I1"><instrument-name>Piano</instrument-name></score-instrument>
      <midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>1</midi-program></midi-instrument>
    </score-part>
  </part-list>
  <part id="P1">
    ${body}
  </part>
</score-partwise>`;
}

export function lessonHasOwnMusicXml(lesson = {}) {
  return Boolean(lesson.musicXml || lesson.xml || lesson.xmlText || lesson.scoreXml || lesson.musicxml);
}

export function resolveLessonMusicXml(lesson = {}, options = {}) {
  return lesson.musicXml || lesson.xml || lesson.xmlText || lesson.scoreXml || lesson.musicxml || buildLessonMusicXml(lesson, options);
}
