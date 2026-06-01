// src/composer/ComposerMusicXmlImporter.js
// Composer v48: import existing MusicXML into editable Composer state.
// Scope: robust piano-oriented MusicXML partwise import for OSMD/MuseScore exports.

import JSZip from "jszip";
import {
  COMPOSER_DIVISIONS,
  COMPOSER_VERSION,
  createEmptyMeasure,
  midiToPitch,
  normalizeComposerState,
  getDurationByTicks
} from "./ComposerEngine.js";

export const COMPOSER_MUSICXML_IMPORTER_VERSION = 66;

const STEP_TO_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const XML_MIME = "application/vnd.recordare.musicxml+xml;charset=utf-8";

function textOf(node, selector, fallback = "") {
  const found = selector ? node?.querySelector?.(selector) : node;
  return (found?.textContent || fallback || "").trim();
}

function numOf(node, selector, fallback = 0) {
  const n = Number(textOf(node, selector, ""));
  return Number.isFinite(n) ? n : fallback;
}

function safeDomParser() {
  if (typeof DOMParser !== "undefined") return new DOMParser();
  return null;
}

function parseXmlDoc(xmlText) {
  const parser = safeDomParser();
  if (!parser) throw new Error("DOMParser không khả dụng trong môi trường hiện tại");
  const doc = parser.parseFromString(String(xmlText || ""), "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("MusicXML không hợp lệ hoặc bị lỗi cú pháp XML");
  if (!doc.querySelector("score-partwise")) throw new Error("Composer hiện hỗ trợ MusicXML dạng score-partwise");
  return doc;
}

function midiFromPitchNode(pitchNode) {
  const step = textOf(pitchNode, "step", "C").toUpperCase();
  const alter = numOf(pitchNode, "alter", 0);
  const octave = numOf(pitchNode, "octave", 4);
  const pc = STEP_TO_SEMITONE[step] ?? 0;
  return Math.max(0, Math.min(127, (octave + 1) * 12 + pc + alter));
}

function durationToId(ticks) {
  const exact = getDurationByTicks(ticks);
  if (exact?.id) return exact.id;
  const t = Number(ticks || 0);
  if (t >= 7680) return "breve";
  if (t >= 3840) return "whole";
  if (t >= 2880) return "dotted-half";
  if (t >= 1920) return "half";
  if (t >= 1440) return "dotted-quarter";
  if (t >= 960) return "quarter";
  if (t >= 720) return "dotted-eighth";
  if (t >= 480) return "eighth";
  if (t >= 360) return "dotted-sixteenth";
  if (t >= 240) return "sixteenth";
  if (t >= 120) return "thirty-second";
  return "sixty-fourth";
}

function noteTypeToDurationId(type = "quarter", dots = 0) {
  const t = String(type || "quarter").toLowerCase();
  if (t === "breve") return "breve";
  if (t === "whole") return "whole";
  if (t === "half") return dots ? "dotted-half" : "half";
  if (t === "quarter") return dots ? "dotted-quarter" : "quarter";
  if (t === "eighth") return dots ? "dotted-eighth" : "eighth";
  if (t === "16th") return dots ? "dotted-sixteenth" : "sixteenth";
  if (t === "32nd") return "thirty-second";
  if (t === "64th") return "sixty-fourth";
  return "quarter";
}

function importDuration(noteNode, divisions) {
  const rawDuration = numOf(noteNode, "duration", 0);
  let ticks = Math.max(1, Math.round(rawDuration * COMPOSER_DIVISIONS / Math.max(1, divisions || COMPOSER_DIVISIONS)));
  const type = textOf(noteNode, "type", "");
  const dots = noteNode.querySelectorAll?.("dot")?.length || 0;
  const tuplet = noteNode.querySelector("time-modification");
  let durationId = type ? noteTypeToDurationId(type, dots) : durationToId(ticks);
  if (tuplet) {
    const actual = numOf(tuplet, "actual-notes", 0);
    const normal = numOf(tuplet, "normal-notes", 0);
    if (actual === 3 && normal === 2 && type === "quarter") durationId = "quarter-triplet";
    if (actual === 3 && normal === 2 && type === "eighth") durationId = "eighth-triplet";
    if (actual === 3 && normal === 2 && type === "16th") durationId = "sixteenth-triplet";
  }
  const exact = getDurationByTicks(ticks);
  if (exact?.id) durationId = exact.id;
  return { duration: ticks, durationId };
}

function extractDirectionAtMeasureStart(measure) {
  let tempo = null;
  const directions = Array.from(measure.querySelectorAll(":scope > direction"));
  for (const d of directions) {
    const soundTempo = Number(d.querySelector("sound")?.getAttribute("tempo"));
    const metroTempo = numOf(d, "metronome per-minute", 0);
    if (Number.isFinite(soundTempo) && soundTempo > 0) tempo = soundTempo;
    else if (metroTempo > 0) tempo = metroTempo;
  }
  return tempo;
}

function extractDynamicBeforeNote(noteNode) {
  let n = noteNode.previousElementSibling;
  for (let steps = 0; n && steps < 8; steps += 1, n = n.previousElementSibling) {
    if (n.tagName !== "direction") continue;
    const dyn = n.querySelector("dynamics")?.firstElementChild?.tagName;
    if (dyn) return dyn;
  }
  return "";
}

function extractHarmonyBeforeNote(noteNode) {
  let n = noteNode.previousElementSibling;
  for (let steps = 0; n && steps < 8; steps += 1, n = n.previousElementSibling) {
    if (n.tagName !== "harmony") continue;
    const root = textOf(n, "root-step", "");
    const alter = numOf(n, "root-alter", 0);
    const kind = textOf(n, "kind", "");
    if (!root) return "";
    const accidental = alter > 0 ? "#" : alter < 0 ? "b" : "";
    const suffix = kind.includes("minor") ? "m" : kind.includes("dominant") ? "7" : "";
    return `${root}${accidental}${suffix}`;
  }
  return "";
}

function extractDirectionContextBeforeNote(noteNode) {
  const out = {};
  let n = noteNode.previousElementSibling;
  for (let steps = 0; n && steps < 12; steps += 1, n = n.previousElementSibling) {
    if (n.tagName !== "direction") continue;
    const dyn = n.querySelector("dynamics")?.firstElementChild?.tagName;
    if (dyn && !out.dynamic) out.dynamic = dyn;
    const words = textOf(n, "words", "");
    if (words && !out.expressionText) out.expressionText = words;
    const soundTempo = Number(n.querySelector("sound")?.getAttribute("tempo"));
    const metroTempo = numOf(n, "metronome per-minute", 0);
    if ((soundTempo > 0 || metroTempo > 0) && !out.tempoBpm) out.tempoBpm = Math.round(soundTempo || metroTempo);
    const pedal = n.querySelector("pedal");
    if (pedal) {
      const type = pedal.getAttribute("type");
      if (type === "start") out.pedalLineStart = true;
      if (type === "stop") out.pedalLineStop = true;
    }
  }
  return out;
}

function extractMeasureStructure(measureNode) {
  const structure = {};
  const left = measureNode.querySelector(':scope > barline[location="left"]');
  const right = measureNode.querySelector(':scope > barline[location="right"]');
  if (left?.querySelector('repeat[direction="forward"]')) structure.repeatStart = true;
  const backward = right?.querySelector('repeat[direction="backward"]');
  if (backward) { structure.repeatEnd = true; const times = Number(backward.getAttribute('times')); if (times > 1) structure.repeatTimes = times; }
  const ending = right?.querySelector('ending') || left?.querySelector('ending');
  if (ending) {
    const type = ending.getAttribute('type');
    if (type === 'start') structure.endingStart = true;
    if (type === 'stop') structure.endingStop = true;
    if (type === 'discontinue') structure.endingDiscontinue = true;
    if (ending.getAttribute('number')) structure.endingNumber = ending.getAttribute('number');
  }
  const barStyle = textOf(right, 'bar-style', '') || textOf(left, 'bar-style', '');
  if (barStyle) structure.barStyle = barStyle;
  const rehearsal = textOf(measureNode, ':scope > direction rehearsal', ''); if (rehearsal) structure.rehearsalMark = rehearsal;
  const words = Array.from(measureNode.querySelectorAll(':scope > direction words')).map((w) => w.textContent.trim()).filter(Boolean);
  for (const word of words) {
    if (/^D\.?C/i.test(word)) structure.dacapo = true;
    else if (/^D\.?S/i.test(word)) structure.dalsegno = true;
    else if (/to\s+coda/i.test(word)) structure.toCoda = true;
    else if (/fine/i.test(word)) structure.fine = true;
    else if (!structure.sectionLabel) structure.sectionLabel = word;
  }
  if (measureNode.querySelector(':scope > direction segno')) structure.segno = true;
  if (measureNode.querySelector(':scope > direction coda')) structure.coda = true;
  return structure;
}

function extractNotation(noteNode) {
  const notations = noteNode.querySelector("notations");
  const articulationNode = notations?.querySelector("articulations")?.firstElementChild;
  const directionContext = extractDirectionContextBeforeNote(noteNode);
  const ornamentNode = notations?.querySelector("ornaments")?.firstElementChild;
  const notation = {
    ...directionContext,
    dynamic: directionContext.dynamic || extractDynamicBeforeNote(noteNode),
    articulation: articulationNode?.tagName || "",
    ornament: ornamentNode?.tagName || "",
    fingering: textOf(notations, "technical fingering", ""),
    lyric: textOf(noteNode, "lyric text", ""),
    accidental: textOf(noteNode, "accidental", ""),
    notehead: textOf(noteNode, "notehead", ""),
    chordSymbol: extractHarmonyBeforeNote(noteNode),
    tieStart: Boolean(noteNode.querySelector('tie[type="start"], tied[type="start"]')),
    tieStop: Boolean(noteNode.querySelector('tie[type="stop"], tied[type="stop"]')),
    slurStart: Boolean(notations?.querySelector('slur[type="start"]')),
    slurStop: Boolean(notations?.querySelector('slur[type="stop"]'))
  };
  Object.keys(notation).forEach((k) => {
    if (notation[k] === "" || notation[k] === false || notation[k] == null) delete notation[k];
  });
  return notation;
}

function normalizeStaffForNote(noteNode, currentStaff = 1) {
  const staff = numOf(noteNode, "staff", 0);
  if (staff === 1 || staff === 2) return staff;
  const voice = Number(textOf(noteNode, "voice", ""));
  if (voice === 2 || voice === 4) return 2;
  const midi = noteNode.querySelector("pitch") ? midiFromPitchNode(noteNode.querySelector("pitch")) : 60;
  if (midi < 60) return 2;
  return currentStaff === 2 ? 2 : 1;
}

function pushImportedEvent(staffEvents, staff, ev) {
  const list = staffEvents[staff] || (staffEvents[staff] = []);
  const last = list[list.length - 1];
  if (!ev.rest && last && !last.rest && ev.isChordContinuation) {
    const merged = Array.from(new Set([...(last.pitches || []), ...(ev.pitches || [])])).sort((a, b) => a - b);
    last.pitches = merged;
    last.notation = { ...(last.notation || {}), ...(ev.notation || {}) };
    return;
  }
  delete ev.isChordContinuation;
  list.push(ev);
}


function tagText(xml, tag, fallback = "") {
  const m = String(xml || "").match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? m[1].replace(/<[^>]+>/g, "").trim() : fallback;
}

function attrOf(xml, tag, attr, fallback = "") {
  const m = String(xml || "").match(new RegExp(`<${tag}[^>]*\\s${attr}=["']([^"']+)["'][^>]*>`, "i"));
  return m ? m[1] : fallback;
}

function blocks(xml, tag) {
  const out = [];
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>[\\s\\S]*?<\\/${tag}>`, "gi");
  let m;
  while ((m = re.exec(String(xml || "")))) out.push(m[0]);
  return out;
}

function selfOrBlocks(xml, tag) {
  return blocks(xml, tag);
}

function fallbackPitchMidi(noteXml) {
  const step = ((String(noteXml || "").match(/<step>([^<]+)<\/step>/i) || [null, "C"])[1] || "C").toUpperCase();
  const alter = Number((String(noteXml || "").match(/<alter>([^<]+)<\/alter>/i) || [null, "0"])[1]) || 0;
  const octave = Number((String(noteXml || "").match(/<octave>([^<]+)<\/octave>/i) || [null, "4"])[1]) || 4;
  return Math.max(0, Math.min(127, (octave + 1) * 12 + (STEP_TO_SEMITONE[step] ?? 0) + alter));
}

function fallbackImportMusicXmlToComposerState(xmlText, options = {}) {
  const xml = String(xmlText || "");
  if (!/<score-partwise/i.test(xml)) throw new Error("Composer hiện hỗ trợ MusicXML dạng score-partwise");
  const title = tagText(xml, "work-title", "") || tagText(xml, "movement-title", "") || options.title || "Imported MusicXML";
  const creatorMatch = xml.match(/<creator[^>]*(?:type=["']composer["'])?[^>]*>([\s\S]*?)<\/creator>/i);
  const composer = creatorMatch ? creatorMatch[1].replace(/<[^>]+>/g, "").trim() : "Imported MusicXML";
  const partMatch = xml.match(/<part(?:\s[^>]*)?>[\s\S]*?<\/part>/i);
  if (!partMatch) throw new Error("Không tìm thấy part trong MusicXML");
  const partXml = partMatch[0];
  let divisions = Number(tagText(partXml, "divisions", String(COMPOSER_DIVISIONS))) || COMPOSER_DIVISIONS;
  let beats = Number((partXml.match(/<beats>([^<]+)<\/beats>/i) || [null, "4"])[1]) || 4;
  let beatType = Number((partXml.match(/<beat-type>([^<]+)<\/beat-type>/i) || [null, "4"])[1]) || 4;
  let keyFifths = Number((partXml.match(/<fifths>([^<]+)<\/fifths>/i) || [null, "0"])[1]) || 0;
  const soundTempo = Number(attrOf(partXml, "sound", "tempo", ""));
  const metroTempo = Number((partXml.match(/<per-minute>([^<]+)<\/per-minute>/i) || [null, ""])[1]);
  const tempo = Math.round((Number.isFinite(soundTempo) && soundTempo > 0 ? soundTempo : metroTempo) || 90);
  const measures = [];
  const measureRe = /<measure(?:\s[^>]*)?>[\s\S]*?<\/measure>/gi;
  let mm;
  while ((mm = measureRe.exec(partXml))) {
    const measureXml = mm[0];
    const d = Number(tagText(measureXml, "divisions", "")); if (d > 0) divisions = d;
    const b = Number((measureXml.match(/<beats>([^<]+)<\/beats>/i) || [null, ""])[1]); const bt = Number((measureXml.match(/<beat-type>([^<]+)<\/beat-type>/i) || [null, ""])[1]);
    if (b > 0 && bt > 0) { beats = b; beatType = bt; }
    const k = Number((measureXml.match(/<fifths>([^<]+)<\/fifths>/i) || [null, ""])[1]); if (Number.isFinite(k)) keyFifths = k;
    const staffEvents = { 1: [], 2: [] };
    const structure = {
      repeatStart: /<barline[^>]*location=["']left["'][\s\S]*?<repeat[^>]*direction=["']forward["']/i.test(measureXml),
      repeatEnd: /<barline[^>]*location=["']right["'][\s\S]*?<repeat[^>]*direction=["']backward["']/i.test(measureXml),
      repeatTimes: Number((measureXml.match(/<repeat[^>]*direction=["']backward["'][^>]*times=["']([^"']+)["']/i) || [null, ""])[1]) || undefined,
      endingStart: /<ending[^>]*type=["']start["']/i.test(measureXml),
      endingStop: /<ending[^>]*type=["']stop["']/i.test(measureXml),
      dacapo: /D\.?C\.?/i.test(measureXml),
      dalsegno: /D\.?S\.?/i.test(measureXml),
      toCoda: /to\s+coda/i.test(measureXml),
      fine: /fine/i.test(measureXml),
      segno: /<segno\b/i.test(measureXml),
      coda: /<coda\b/i.test(measureXml)
    };
    if (/<attributes>[\s\S]*?<key>[\s\S]*?<fifths>/i.test(measureXml)) structure.keyFifths = keyFifths;
    if (/<attributes>[\s\S]*?<time>[\s\S]*?<beats>/i.test(measureXml)) structure.timeSignature = `${beats}/${beatType}`;
    const c1 = (measureXml.match(/<clef[^>]*(?:number=["']1["'])?[^>]*>[\s\S]*?<sign>([^<]+)<\/sign>[\s\S]*?<line>([^<]+)<\/line>[\s\S]*?<\/clef>/i) || []);
    const c2 = (measureXml.match(/<clef[^>]*number=["']2["'][^>]*>[\s\S]*?<sign>([^<]+)<\/sign>[\s\S]*?<line>([^<]+)<\/line>[\s\S]*?<\/clef>/i) || []);
    if (c1[1] && c1[2]) structure.clef1 = `${c1[1]}${c1[2]}`;
    if (c2[1] && c2[2]) structure.clef2 = `${c2[1]}${c2[2]}`;
    Object.keys(structure).forEach((k)=>{ if (!structure[k]) delete structure[k]; });
    let currentStaff = 1;
    const measureDynamic = (measureXml.match(/<direction[\s\S]*?<dynamics>[\s\S]*?<([a-z]{1,5})\s*\/?>(?:[\s\S]*?<\/dynamics>)?[\s\S]*?<\/direction>/i) || [null, ""])[1];
    let measureDynamicConsumed = false;
    const tokenRe = /<backup>[\s\S]*?<\/backup>|<note>[\s\S]*?<\/note>/gi;
    let tm;
    while ((tm = tokenRe.exec(measureXml))) {
      const token = tm[0];
      if (/^<backup/i.test(token)) { currentStaff = 2; continue; }
      const staff = Number(tagText(token, "staff", "")) || currentStaff;
      currentStaff = staff === 2 ? 2 : 1;
      const rawDuration = Number(tagText(token, "duration", String(divisions))) || divisions;
      const duration = Math.max(1, Math.round(rawDuration * COMPOSER_DIVISIONS / Math.max(1, divisions)));
      const durationId = durationToId(duration);
      const rest = /<rest\s*\/?\s*>|<rest[\s\S]*?<\/rest>/i.test(token);
      const isChordContinuation = /<chord\s*\/?\s*>|<chord[\s\S]*?<\/chord>/i.test(token);
      const notation = {};
      const fingering = tagText(token, "fingering", ""); if (fingering) notation.fingering = fingering;
      const lyric = (token.match(/<lyric>[\s\S]*?<text>([\s\S]*?)<\/text>[\s\S]*?<\/lyric>/i) || [null, ""])[1].replace(/<[^>]+>/g, "").trim(); if (lyric) notation.lyric = lyric;
      const dyn = (token.match(/<dynamics>[\s\S]*?<([a-z]{1,5})\s*\/?>(?:[\s\S]*?<\/dynamics>)?/i) || [null, ""])[1]; if (dyn) notation.dynamic = dyn;
      if (!notation.dynamic && measureDynamic && !measureDynamicConsumed) {
        notation.dynamic = measureDynamic;
        measureDynamicConsumed = true;
      }
      const art = (token.match(/<articulations>[\s\S]*?<([a-z-]+)\s*\/?>(?:[\s\S]*?<\/articulations>)?/i) || [null, ""])[1]; if (art) notation.articulation = art;
      const orn = (token.match(/<ornaments>[\s\S]*?<([a-z-]+)\s*\/?>(?:[\s\S]*?<\/ornaments>)?/i) || [null, ""])[1]; if (orn) notation.ornament = orn;
      const accidental = tagText(token, "accidental", ""); if (accidental) notation.accidental = accidental;
      const notehead = tagText(token, "notehead", ""); if (notehead) notation.notehead = notehead;
      if (/<pedal[^>]*type=["']start["']/i.test(measureXml.slice(Math.max(0, tm.index - 500), tm.index + 80))) notation.pedalLineStart = true;
      if (/<pedal[^>]*type=["']stop["']/i.test(measureXml.slice(Math.max(0, tm.index - 500), tm.index + 80))) notation.pedalLineStop = true;
      if (/<tie[^>]*type=["']start["']/i.test(token) || /<tied[^>]*type=["']start["']/i.test(token)) notation.tieStart = true;
      if (/<tie[^>]*type=["']stop["']/i.test(token) || /<tied[^>]*type=["']stop["']/i.test(token)) notation.tieStop = true;
      if (/<slur[^>]*type=["']start["']/i.test(token)) notation.slurStart = true;
      if (/<slur[^>]*type=["']stop["']/i.test(token)) notation.slurStop = true;
      const importedVoice = Math.max(1, Math.min(4, Number(tagText(token, "voice", staff === 2 ? "2" : "1")) || (staff === 2 ? 2 : 1)));
      const ev = rest ? { id: `fb_rest_${measures.length}_${staff}_${staffEvents[staff].length}`, rest: true, duration, durationId, voice: importedVoice, notation } : { id: `fb_note_${measures.length}_${staff}_${staffEvents[staff].length}`, rest: false, pitches: [fallbackPitchMidi(token)], duration, durationId, voice: importedVoice, velocity: 88, notation, isChordContinuation };
      pushImportedEvent(staffEvents, currentStaff, ev);
    }
    measures.push({ number: measures.length + 1, structure, events: staffEvents });
  }
  const timeSignature = `${beats}/${beatType}`;
  const supported = ["4/4", "3/4", "2/4", "6/8", "9/8", "12/8"].includes(timeSignature);
  const warnings = supported ? [] : [`Nhịp ${timeSignature} chưa có trong preset Composer; đã import gần đúng về 4/4`];
  const state = normalizeComposerState({ version: COMPOSER_VERSION, id: options.id || `composer_import_${Date.now()}_${Math.random().toString(16).slice(2)}`, title, composer, tempo, timeSignature: supported ? timeSignature : "4/4", keyFifths, measures, importMeta: { source: "musicxml", originalXml: String(xmlText || ""), importerVersion: COMPOSER_MUSICXML_IMPORTER_VERSION } });
  const noteCount = state.measures.reduce((sum, m) => sum + [1, 2].reduce((s, staff) => s + (m.events[staff] || []).filter((ev) => !ev.rest).reduce((n, ev) => n + (ev.pitches?.length || 0), 0), 0), 0);
  return { state, report: { version: COMPOSER_MUSICXML_IMPORTER_VERSION, title, measures: state.measures.length, noteCount, tempo: state.tempo, timeSignature: state.timeSignature, keyFifths: state.keyFifths, originalDivisions: divisions, warnings, fallbackParser: true } };
}

export function importMusicXmlToComposerState(xmlText, options = {}) {
  if (typeof DOMParser === "undefined") return fallbackImportMusicXmlToComposerState(xmlText, options);
  const doc = parseXmlDoc(xmlText);
  const score = doc.querySelector("score-partwise");
  const title = textOf(doc, "work-title", "") || textOf(doc, "movement-title", "") || options.title || "Imported MusicXML";
  const composer = textOf(doc, 'creator[type="composer"]', "") || textOf(doc, "creator", "") || "Imported MusicXML";
  const part = doc.querySelector('part[id="P1"]') || doc.querySelector("part");
  if (!part) throw new Error("Không tìm thấy part trong MusicXML");

  let divisions = COMPOSER_DIVISIONS;
  let beats = 4;
  let beatType = 4;
  let keyFifths = 0;
  let tempo = 90;
  const warnings = [];
  const measures = [];

  const xmlMeasures = Array.from(part.querySelectorAll(":scope > measure"));
  if (!xmlMeasures.length) throw new Error("MusicXML không có ô nhịp để import");

  for (const [index, measureNode] of xmlMeasures.entries()) {
    const div = numOf(measureNode, "attributes divisions", divisions);
    if (div > 0) divisions = div;
    const b = numOf(measureNode, "attributes time beats", beats);
    const bt = numOf(measureNode, "attributes time beat-type", beatType);
    if (b > 0 && bt > 0) { beats = b; beatType = bt; }
    keyFifths = numOf(measureNode, "attributes key fifths", keyFifths);
    const measureTempo = extractDirectionAtMeasureStart(measureNode);
    if (measureTempo && index === 0) tempo = measureTempo;

    const staffEvents = { 1: [], 2: [] };
    let currentStaff = 1;
    const children = Array.from(measureNode.children || []);
    for (const child of children) {
      if (child.tagName === "backup") {
        currentStaff = 2;
        continue;
      }
      if (child.tagName === "forward") continue;
      if (child.tagName !== "note") continue;
      const staff = normalizeStaffForNote(child, currentStaff);
      currentStaff = staff;
      const { duration, durationId } = importDuration(child, divisions);
      const isRest = Boolean(child.querySelector("rest"));
      const isChordContinuation = Boolean(child.querySelector("chord"));
      const notation = extractNotation(child);
      const importedVoice = Math.max(1, Math.min(4, Number(textOf(child, "voice", staff === 2 ? "2" : "1")) || (staff === 2 ? 2 : 1)));
      const ev = isRest ? {
        id: `imp_rest_${index}_${staff}_${staffEvents[staff].length}`,
        rest: true,
        duration,
        durationId,
        notation,
        voice: importedVoice
      } : {
        id: `imp_note_${index}_${staff}_${staffEvents[staff].length}`,
        rest: false,
        pitches: [midiFromPitchNode(child.querySelector("pitch"))],
        duration,
        durationId,
        velocity: 88,
        notation,
        voice: importedVoice,
        isChordContinuation
      };
      pushImportedEvent(staffEvents, staff, ev);
    }
    const structure = extractMeasureStructure(measureNode);
    if (measureNode.querySelector("attributes key fifths")) structure.keyFifths = keyFifths;
    if (measureNode.querySelector("attributes time beats") && measureNode.querySelector("attributes time beat-type")) structure.timeSignature = `${beats}/${beatType}`;
    const clef1 = measureNode.querySelector('attributes clef[number="1"], attributes clef:not([number])');
    const clef2 = measureNode.querySelector('attributes clef[number="2"]');
    if (clef1) structure.clef1 = `${textOf(clef1, "sign", "G")}${textOf(clef1, "line", "2")}`;
    if (clef2) structure.clef2 = `${textOf(clef2, "sign", "F")}${textOf(clef2, "line", "4")}`;
    measures.push({ number: measures.length + 1, structure, events: staffEvents });
  }

  const timeSignature = `${beats}/${beatType}`;
  const supported = ["4/4", "3/4", "2/4", "6/8", "9/8", "12/8"].includes(timeSignature);
  if (!supported) warnings.push(`Nhịp ${timeSignature} chưa có trong preset Composer; đã import gần đúng về 4/4`);

  const state = normalizeComposerState({
    version: COMPOSER_VERSION,
    id: options.id || `composer_import_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    title,
    composer,
    tempo: Math.round(tempo || 90),
    timeSignature: supported ? timeSignature : "4/4",
    keyFifths,
    measures: measures.length ? measures.map((m, i) => ({ ...m, number: i + 1 })) : [createEmptyMeasure(1, supported ? timeSignature : "4/4")],
    importMeta: {
      source: "musicxml",
      importedAt: new Date().toISOString(),
      originalDivisions: divisions,
      originalTimeSignature: timeSignature,
      importerVersion: COMPOSER_MUSICXML_IMPORTER_VERSION,
      originalXml: String(xmlText || "")
    }
  });

  const noteCount = state.measures.reduce((sum, m) => sum + [1, 2].reduce((s, staff) => s + (m.events[staff] || []).filter((ev) => !ev.rest).reduce((n, ev) => n + (ev.pitches?.length || 0), 0), 0), 0);
  return {
    state,
    report: {
      version: COMPOSER_MUSICXML_IMPORTER_VERSION,
      title,
      measures: state.measures.length,
      noteCount,
      tempo: state.tempo,
      timeSignature: state.timeSignature,
      keyFifths: state.keyFifths,
      originalDivisions: divisions,
      warnings
    }
  };
}

async function readMxlFile(file) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  let mainPath = null;
  const containerFile = zip.file("META-INF/container.xml");
  if (containerFile) {
    const containerXml = await containerFile.async("text");
    const match = containerXml.match(/full-path=["']([^"']+)["']/i);
    if (match?.[1]) mainPath = match[1];
  }
  const target = mainPath ? zip.file(mainPath) : Object.values(zip.files).find((entry) => !entry.dir && /\.(xml|musicxml)$/i.test(entry.name));
  if (!target) throw new Error("Không tìm thấy file MusicXML trong MXL");
  return await target.async("text");
}

export async function readComposerImportFile(file) {
  if (!file) throw new Error("Chưa chọn file MusicXML");
  const name = String(file.name || "score.musicxml");
  const xml = /\.mxl$/i.test(name) ? await readMxlFile(file) : await file.text();
  if (!/<score-partwise/i.test(xml)) throw new Error("File không giống MusicXML score-partwise");
  return { xml, name };
}

export function downloadComposerImportReport(report, filename = "composer-import-report.json") {
  const blob = new Blob([JSON.stringify(report || {}, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".json") ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function composerStateToXmlBlob(stateXml) {
  return new Blob([stateXml || ""], { type: XML_MIME });
}
