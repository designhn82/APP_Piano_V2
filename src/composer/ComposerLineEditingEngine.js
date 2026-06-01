// src/composer/ComposerLineEditingEngine.js
// v138 — Slur / Tie / Line Editing Pro
// Centralizes line-object creation, anchor normalization and geometry for ties/slurs/hairpins/pedal/trill/volta.

export const COMPOSER_LINE_EDITING_ENGINE_VERSION = "v139-musescore-grade-line-symbol-coverage";

export const LINE_TYPES = Object.freeze({
  TIE: "tie",
  SLUR: "slur",
  HAIRPIN: "hairpin",
  PEDAL: "pedal",
  TRILL: "trill",
  VOLTA: "volta"
});

export function normalizeLineAnchor(anchor = {}) {
  return {
    measureIndex: Math.max(0, Number(anchor.measureIndex || 0)),
    staff: Number(anchor.staff) === 2 ? 2 : 1,
    voice: [1, 2, 3, 4].includes(Number(anchor.voice)) ? Number(anchor.voice) : 1,
    eventIndex: Number.isInteger(anchor.eventIndex) ? anchor.eventIndex : null,
    beatRatio: Math.max(0, Math.min(1, Number(anchor.beatRatio || 0))),
    pitch: Number.isFinite(anchor.pitch) ? Number(anchor.pitch) : null,
    elementId: anchor.elementId || anchor.eventId || anchor.modelElementId || null
  };
}

export function makeLineObject({
  type = LINE_TYPES.SLUR,
  start = {},
  end = null,
  value = "",
  placement = "auto",
  curve = null,
  style = {},
  metadata = {}
} = {}) {
  const startAnchor = normalizeLineAnchor(start);
  const fallbackEnd = {
    ...startAnchor,
    eventIndex: Number.isInteger(startAnchor.eventIndex) ? startAnchor.eventIndex + 1 : null,
    beatRatio: Math.min(1, startAnchor.beatRatio + 0.25)
  };
  const endAnchor = normalizeLineAnchor(end || fallbackEnd);
  return {
    id: `line_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    value: value || type,
    start: startAnchor,
    end: endAnchor,
    placement,
    curve: curve || { height: type === LINE_TYPES.TIE ? 14 : 22, direction: placement === "below" ? "below" : "above" },
    style: {
      dashed: false,
      thickness: type === LINE_TYPES.TIE ? 1.45 : 1.65,
      ...style
    },
    metadata: {
      createdWith: COMPOSER_LINE_EDITING_ENGINE_VERSION,
      ...metadata
    }
  };
}

export function lineTypeFromPaletteTool(tool = {}) {
  const t = tool.type;
  const v = String(tool.value || "");
  const lineType = String(tool.lineType || "");
  if (lineType) return lineType;
  if (t === "tie") return LINE_TYPES.TIE;
  if (t === "slur") return LINE_TYPES.SLUR;
  if (t === "hairpin-crescendo" || t === "hairpin-diminuendo") return LINE_TYPES.HAIRPIN;
  if (t === "pedal" || t === "pedal-line") return LINE_TYPES.PEDAL;
  if (t === "ottava-8va" || t === "ottava-8vb") return "ottava";
  if (t === "glissando" || t === "glissando-line") return "glissando";
  if (t === "trill-line" || (t === "ornament" && /trill/i.test(v))) return LINE_TYPES.TRILL;
  if (t === "volta-1" || t === "ending") return LINE_TYPES.VOLTA;
  return LINE_TYPES.SLUR;
}

export function lineNotationPatch(line = {}) {
  const patch = {};
  if (line.type === LINE_TYPES.TIE) {
    patch.tieStart = true;
    patch.lineStartId = line.id;
  }
  if (line.type === LINE_TYPES.SLUR) {
    patch.slurStart = true;
    patch.lineStartId = line.id;
  }
  if (line.type === LINE_TYPES.HAIRPIN) {
    patch.hairpin = line.value || "crescendo";
    patch.lineStartId = line.id;
  }
  if (line.type === LINE_TYPES.PEDAL) {
    if (line.value === "pedalStop") patch.pedalStop = true;
    else if (line.value === "pedalLine") patch.pedalLineStart = true;
    else if (line.value === "pedalChange") patch.pedalChange = true;
    else patch.pedalStart = true;
    patch.lineStartId = line.id;
  }
  if (line.type === LINE_TYPES.TRILL) {
    patch.ornament = "trill";
    patch.trillLineStart = true;
    patch.lineStartId = line.id;
  }
  return patch;
}

export function buildMeasureLineStructurePatch(line = {}) {
  return {
    lineObjects: [line]
  };
}

export function mergeMeasureLineObjects(existingStructure = {}, newLines = []) {
  const existing = Array.isArray(existingStructure.lineObjects) ? existingStructure.lineObjects : [];
  const byId = new Map();
  [...existing, ...newLines].forEach((line) => {
    if (line?.id) byId.set(line.id, line);
  });
  return [...byId.values()].slice(-128);
}

function itemForAnchor(measureCell, anchor = {}) {
  const staff = Number(anchor.staff) === 2 ? 2 : 1;
  const items = measureCell?.layout?.[staff] || [];
  if (Number.isInteger(anchor.eventIndex) && items[anchor.eventIndex]) return items[anchor.eventIndex];
  if (anchor.elementId) {
    const found = items.find((it) => it.ev?.modelElementId === anchor.elementId || it.ev?.id === anchor.elementId);
    if (found) return found;
  }
  return null;
}

function pointFromAnchor(measureCell, anchor = {}, fallbackY = 35) {
  const item = itemForAnchor(measureCell, anchor);
  if (item) {
    const pitch = Number.isFinite(anchor.pitch) ? anchor.pitch : (item.pitches?.[0] ?? item.ev?.pitches?.[0]);
    const head = item.heads?.find((h) => h.midi === pitch) || item.heads?.[0];
    return {
      x: item.x,
      y: head?.y ?? item.y ?? fallbackY,
      item,
      pitch
    };
  }
  const x0 = Number(measureCell?.x0 || 0);
  const width = Number(measureCell?.width || 100);
  const staffY = Number(anchor.staff) === 2 ? 90 : 35;
  return {
    x: x0 + Math.max(0, Math.min(1, Number(anchor.beatRatio || 0))) * width,
    y: staffY + 14,
    item: null,
    pitch: anchor.pitch
  };
}

export function quadraticLinePath({ x1, y1, x2, y2, type = LINE_TYPES.SLUR, placement = "auto", curveHeight = null } = {}) {
  const dx = Math.max(1, Math.abs(x2 - x1));
  const direction = placement === "below" ? 1 : -1;
  const height = curveHeight ?? (type === LINE_TYPES.TIE ? Math.max(10, Math.min(18, dx * 0.16)) : Math.max(18, Math.min(36, dx * 0.22)));
  const cx = (x1 + x2) / 2;
  const cy = Math.min(y1, y2) + direction * height;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

export function hairpinGeometryFromLine(measureCell, line = {}) {
  const start = pointFromAnchor(measureCell, line.start, 35);
  const end = pointFromAnchor(measureCell, line.end, 35);
  const below = line.placement === "below" || Number(line.start?.staff) === 2;
  const baseY = below ? Math.max(start.y, end.y) + 24 : Math.min(start.y, end.y) - 24;
  const open = 7.5;
  const crescendo = line.value !== "diminuendo";
  const x1 = Math.min(start.x, end.x);
  const x2 = Math.max(start.x + 28, end.x);
  if (crescendo) {
    return {
      type: LINE_TYPES.HAIRPIN,
      x1, x2,
      y: baseY,
      lines: [
        { x1, y1: baseY, x2, y2: baseY - open },
        { x1, y1: baseY, x2, y2: baseY + open }
      ]
    };
  }
  return {
    type: LINE_TYPES.HAIRPIN,
    x1, x2,
    y: baseY,
    lines: [
      { x1, y1: baseY - open, x2, y2: baseY },
      { x1, y1: baseY + open, x2, y2: baseY }
    ]
  };
}

export function lineObjectToRenderPath(measureCell, line = {}) {
  const type = line.type || LINE_TYPES.SLUR;
  if (type === LINE_TYPES.HAIRPIN) return hairpinGeometryFromLine(measureCell, line);
  const start = pointFromAnchor(measureCell, line.start, 35);
  const end = pointFromAnchor(measureCell, line.end, 35);
  const placement = line.placement === "below" ? "below" : (type === LINE_TYPES.TIE && Number(line.start?.staff) === 2 ? "below" : "above");
  const x1 = start.x + (type === LINE_TYPES.TIE ? 12 : 10);
  const x2 = Math.max(x1 + 18, end.x - (type === LINE_TYPES.TIE ? 8 : 6));
  const d = quadraticLinePath({
    x1,
    y1: start.y,
    x2,
    y2: end.y,
    type,
    placement,
    curveHeight: line.curve?.height
  });
  return {
    type,
    d,
    staff: line.start?.staff || 1,
    id: line.id,
    lineObject: line
  };
}

export function buildLineObjectRenderPaths(measureCell = {}) {
  const lines = Array.isArray(measureCell?.measure?.structure?.lineObjects)
    ? measureCell.measure.structure.lineObjects
    : [];
  return lines.map((line) => lineObjectToRenderPath(measureCell, line)).filter(Boolean);
}

export function describeLineObject(line = {}) {
  const start = line.start || {};
  const end = line.end || {};
  return `${line.type || "line"} · ô ${Number(start.measureIndex || 0) + 1}:${start.eventIndex ?? "beat"} → ô ${Number(end.measureIndex || start.measureIndex || 0) + 1}:${end.eventIndex ?? "beat"}`;
}
