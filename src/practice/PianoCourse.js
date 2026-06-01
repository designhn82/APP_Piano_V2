// src/practice/PianoCourse.js
// Thin course API. v29: UI reads one unified curriculum, while content lives in separate modules.
// Core lessons remain in PianoPracticeBank.js; Vietnamese songbook lives in src/content/songbooks/.
import {
  NOTE,
  midiToName,
  normalizeLessonStep,
  expandLessonExerciseSequence
} from "./PianoPracticeBank.js";
import {
  PIANO_COURSE_UNIFIED,
  UNIFIED_LESSON_COUNT,
  CONTENT_REGISTRY_VERSION,
  getContentRegistrySummary
} from "../content/curriculum/unifiedCurriculum.js";

export const PIANO_COURSE = PIANO_COURSE_UNIFIED;
export const COURSE_TOTAL_LESSONS = UNIFIED_LESSON_COUNT;
export { NOTE, midiToName, normalizeLessonStep, expandLessonExerciseSequence, CONTENT_REGISTRY_VERSION, getContentRegistrySummary };

export function flattenCourse(course = PIANO_COURSE) {
  return course.flatMap((level) =>
    level.lessons.map((lesson) => ({
      ...lesson,
      level: level.level,
      levelDescription: level.description || ""
    }))
  );
}

export function lessonProgressKey(id) { return `piano.course.lesson.${id}.done`; }
export function lessonBestScoreKey(id) { return `piano.course.lesson.${id}.best`; }
export function lessonAttemptsKey(id) { return `piano.course.lesson.${id}.attempts`; }
export function lessonLastReportKey(id) { return `piano.course.lesson.${id}.lastReport`; }
export function courseWrongBankKey() { return "piano.course.wrongBank.v2"; }

function xmlEscape(value = "") {
  return String(value).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));
}

const STEPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function midiToPitch(midi) {
  const n = Number(midi);
  const pc = ((n % 12) + 12) % 12;
  const sharp = STEPS[pc];
  const step = sharp[0];
  const alter = sharp.includes("#") ? 1 : 0;
  const octave = Math.floor(n / 12) - 1;
  return { step, alter, octave };
}
function noteTypeFromDuration(duration = 1) {
  const d = Number(duration || 1);
  if (d >= 4) return "whole";
  if (d >= 2) return "half";
  return "quarter";
}
function noteXml(midi, { duration = 1, chord = false, staff = 1, articulation = "" } = {}) {
  const p = midiToPitch(midi);
  const articulations = articulation === "staccato" ? "<notations><articulations><staccato/></articulations></notations>" : "";
  return `
      <note>
        ${chord ? "<chord/>" : ""}
        <pitch><step>${p.step}</step>${p.alter ? `<alter>${p.alter}</alter>` : ""}<octave>${p.octave}</octave></pitch>
        <duration>${Math.max(1, Number(duration || 1))}</duration>
        <voice>1</voice>
        <type>${noteTypeFromDuration(duration)}</type>
        <staff>${staff}</staff>
        ${articulations}
      </note>`;
}
function restXml(duration = 1, staff = 1) {
  return `
      <note>
        <rest/>
        <duration>${Math.max(1, Number(duration || 1))}</duration>
        <voice>1</voice>
        <type>${noteTypeFromDuration(duration)}</type>
        <staff>${staff}</staff>
      </note>`;
}

export function buildLessonMusicXml(lesson = {}) {
  const exercise = lesson.exercise || {};
  const sequence = expandLessonExerciseSequence(exercise);
  const title = `🎓 ${lesson.title || "Piano lesson"}`;
  const tempo = Number(exercise.tempo || 72);
  const is34 = exercise.meter === "3/4";
  const time = is34 ? { beats: 3, beatType: 4, perMeasure: 3 } : { beats: 4, beatType: 4, perMeasure: 4 };
  const measures = [];

  for (let i = 0; i < sequence.length; i += time.perMeasure) {
    const chunk = sequence.slice(i, i + time.perMeasure);
    const notes = [];
    for (const raw of chunk) {
      const item = normalizeLessonStep(raw);
      if (item.rest || !item.notes?.length) {
        notes.push(restXml(item.duration || 1, 1));
        continue;
      }
      item.notes.forEach((midi, idx) => {
        const staff = Number(midi) < 60 ? 2 : 1;
        notes.push(noteXml(midi, { duration: item.duration || 1, chord: idx > 0, staff, articulation: exercise.articulation }));
      });
    }
    for (let rest = chunk.length; rest < time.perMeasure; rest += 1) notes.push(restXml(1, 1));

    measures.push(`
    <measure number="${measures.length + 1}">
      ${measures.length === 0 ? `
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>${time.beats}</beats><beat-type>${time.beatType}</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>` : ""}
      <direction placement="above">
        <direction-type><words>${xmlEscape(exercise.prompt || lesson.goal || title)}</words></direction-type>
        <sound tempo="${tempo}"/>
      </direction>
      ${notes.join("\n")}
    </measure>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${xmlEscape(title)}</work-title></work>
  <identification><encoding><software>Piano Course Practice Engine Pro</software></encoding></identification>
  <part-list><score-part id="P1"><part-name>Piano Lesson</part-name></score-part></part-list>
  <part id="P1">
    ${measures.join("\n")}
  </part>
</score-partwise>`;
}
