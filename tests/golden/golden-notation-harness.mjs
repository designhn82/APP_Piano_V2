import fs from "node:fs";
import path from "node:path";

import {
  createEmptyComposerState,
  normalizeComposerState,
  addEventToComposer,
  exportComposerToMusicXml
} from "../../src/composer/ComposerEngine.js";
import { buildScoreLayout } from "../../src/composer/ComposerEngravingEngine.js";
import { applyPaletteToolThroughAnchor } from "../../src/composer/ComposerPaletteCommandEngine.js";
import { findPaletteItemById } from "../../src/composer/ComposerPaletteCatalog.js";
import { diffMusicXmlRoundTrip } from "../../src/composer/ComposerRoundTrip.js";

export function assert(condition, message, payload = undefined) {
  if (!condition) {
    console.error(`ASSERT FAILED: ${message}`);
    if (payload !== undefined) console.error(JSON.stringify(payload, null, 2));
    process.exit(1);
  }
}

export function createGoldenState({ measures = 4, timeSignature = "4/4", title = "Golden Notation" } = {}) {
  return normalizeComposerState(createEmptyComposerState({ measureCount: measures, timeSignature, title }));
}

export function addNote(state, { measureIndex = 0, staff = 1, pitch = 60, durationId = "quarter", notation = {}, insertIndex = null, voice = 1 } = {}) {
  const next = addEventToComposer(state, { measureIndex, staff, pitch, durationId, rest: false, notation, insertIndex });
  const events = next.measures?.[measureIndex]?.events?.[staff] || [];
  if (events.length && voice !== 1) events[events.length - 1].voice = voice;
  return normalizeComposerState(next);
}

export function addRest(state, { measureIndex = 0, staff = 1, durationId = "quarter", notation = {}, insertIndex = null, voice = 1 } = {}) {
  const next = addEventToComposer(state, { measureIndex, staff, durationId, rest: true, notation, insertIndex });
  const events = next.measures?.[measureIndex]?.events?.[staff] || [];
  if (events.length && voice !== 1) events[events.length - 1].voice = voice;
  return normalizeComposerState(next);
}

export function applyTool(state, toolId, drop = {}) {
  const tool = findPaletteItemById(toolId);
  assert(tool, `Missing palette tool ${toolId}`);
  const result = applyPaletteToolThroughAnchor(state, tool, {
    measureIndex: 0,
    staff: 1,
    eventIndex: null,
    insertIndex: null,
    pitch: 60,
    beatRatio: 0,
    ...drop
  });
  assert(result.applied !== false, `Palette tool failed to apply: ${toolId}`, result);
  return normalizeComposerState(result.state);
}

export function summarizeLayout(state) {
  const layout = buildScoreLayout(state);
  const summary = {
    version: layout.version,
    systems: layout.systems.length,
    measures: 0,
    notes: 0,
    rests: 0,
    beams: 0,
    tieSlurs: 0,
    clefChanges: 0,
    compressed: 0,
    accidentals: 0,
    dynamics: 0,
    articulations: 0,
    bboxOk: true,
    monotonicOk: true
  };

  for (const system of layout.systems || []) {
    for (const measure of system.measures || []) {
      summary.measures += 1;
      for (const staff of [1, 2]) {
        const items = measure.layout?.[staff] || [];
        let lastX = -Infinity;
        for (const item of items) {
          if (item.ev?.rest) summary.rests += 1;
          else summary.notes += 1;
          if (item.spacingCompressed) summary.compressed += 1;
          if (item.ev?.notation?.dynamic) summary.dynamics += 1;
          if (item.ev?.notation?.articulation) summary.articulations += 1;
          if ((item.heads || []).some((h) => h.accidental)) summary.accidentals += 1;
          if (!item.bbox || !Number.isFinite(item.bbox.x1) || !Number.isFinite(item.bbox.y1) || item.bbox.width <= 0 || item.bbox.height <= 0) {
            summary.bboxOk = false;
          }
          if (item.x < lastX - 0.01) summary.monotonicOk = false;
          lastX = Math.max(lastX, item.x);
        }
        summary.beams += (measure.beams?.[staff] || []).length;
        summary.tieSlurs += (measure.tieSlurs?.[staff] || []).length;
        summary.clefChanges += (measure.clefChanges?.[staff] || []).length;
      }
    }
  }
  return { layout, summary };
}

export function assertHealthyLayout(state, label = "layout") {
  const { summary } = summarizeLayout(state);
  assert(summary.bboxOk, `${label}: invalid bbox`, summary);
  assert(summary.monotonicOk, `${label}: event x positions are not monotonic`, summary);
  assert(summary.measures > 0, `${label}: missing measures`, summary);
  return summary;
}

export function assertXmlRoundTripStable(state, label = "xml") {
  const xml = exportComposerToMusicXml(state);
  assert(xml.includes("<score-partwise"), `${label}: missing score-partwise`);
  assert(xml.includes("<measure"), `${label}: missing measure`);
  const report = diffMusicXmlRoundTrip(xml, xml);
  assert(report.ok, `${label}: self round-trip should be OK`, report.summary);
  return { xml, report };
}

export function writeSnapshot(name, payload) {
  const dir = path.resolve("tests/golden/snapshots");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
  return file;
}
