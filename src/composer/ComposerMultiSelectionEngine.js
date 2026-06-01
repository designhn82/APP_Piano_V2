// src/composer/ComposerMultiSelectionEngine.js
// v157 — Real Mouse Selection / Marquee / Multi-Select Pro
// Centralizes rectangle selection, multi-event selection identity, and safe batch edits.

import { DURATION_OPTIONS, cloneComposerState, normalizeComposerState } from "./ComposerEngine.js";

export const COMPOSER_MULTI_SELECTION_VERSION = "v157-real-mouse-selection-marquee-multiselect-pro";

const DURATION_BY_ID = new Map(DURATION_OPTIONS.map((d) => [d.id, d]));

function clampIndex(n, min, max) {
  const x = Number(n);
  return Math.max(min, Math.min(max, Number.isFinite(x) ? Math.round(x) : min));
}

export function normalizeMarqueeRect(a = {}, b = {}) {
  const x1 = Math.min(Number(a.x || 0), Number(b.x || 0));
  const y1 = Math.min(Number(a.y || 0), Number(b.y || 0));
  const x2 = Math.max(Number(a.x || 0), Number(b.x || 0));
  const y2 = Math.max(Number(a.y || 0), Number(b.y || 0));
  return { x1, y1, x2, y2, width: x2 - x1, height: y2 - y1 };
}

export function rectIntersects(a = {}, b = {}) {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

export function selectionItemKey(item = {}) {
  return [item.kind || "event", item.measureIndex, item.staff, item.eventIndex, item.id || ""].join(":");
}

export function normalizeMultiSelection(input = null) {
  const rawItems = Array.isArray(input?.items) ? input.items : [];
  const seen = new Set();
  const items = [];
  for (const raw of rawItems) {
    const item = {
      kind: raw.kind || "event",
      measureIndex: clampIndex(raw.measureIndex, 0, 9999),
      staff: Number(raw.staff) === 2 ? 2 : 1,
      eventIndex: clampIndex(raw.eventIndex, 0, 9999),
      id: raw.id ? String(raw.id) : undefined,
      bbox: raw.bbox || null
    };
    const key = selectionItemKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      items.push(item);
    }
  }
  const anchor = input?.anchor || items[0] || null;
  return {
    type: "multi-event",
    version: COMPOSER_MULTI_SELECTION_VERSION,
    anchor,
    items,
    count: items.length
  };
}

export function isMultiSelection(sel) {
  return sel?.type === "multi-event" && Array.isArray(sel.items) && sel.items.length > 1;
}

export function selectionContainsEvent(sel, measureIndex, staff, eventIndex, id = null) {
  if (!sel?.items?.length) return false;
  return sel.items.some((item) => {
    const sameAddress = Number(item.measureIndex) === Number(measureIndex) && Number(item.staff) === Number(staff) && Number(item.eventIndex) === Number(eventIndex);
    if (!sameAddress) return false;
    return !id || !item.id || String(item.id) === String(id);
  });
}

export function collectSelectableObjectsFromLayout(scoreLayout = {}) {
  const out = [];
  for (const system of scoreLayout.systems || []) {
    for (const cell of system.measures || []) {
      const measureIndex = cell.measureIndex;
      for (const staff of [1, 2]) {
        for (const item of cell.layout?.[staff] || []) {
          const ev = item.ev || {};
          const bbox = item.bbox || { x1: item.x - 18, y1: item.y - 24, x2: item.x + 18, y2: item.y + 24 };
          out.push({
            kind: "event",
            measureIndex,
            staff,
            eventIndex: item.index,
            id: ev.id,
            rest: Boolean(ev.rest),
            durationId: ev.durationId,
            bbox
          });
        }
      }
    }
  }
  return out;
}

export function buildMarqueeSelection(scoreLayout = {}, rect = {}, options = {}) {
  const normalizedRect = normalizeMarqueeRect({ x: rect.x1, y: rect.y1 }, { x: rect.x2, y: rect.y2 });
  const minSize = Number(options.minSize || 4);
  if (normalizedRect.width < minSize && normalizedRect.height < minSize) {
    return normalizeMultiSelection({ items: [] });
  }
  const items = collectSelectableObjectsFromLayout(scoreLayout)
    .filter((item) => rectIntersects(normalizedRect, item.bbox))
    .map((item) => ({ kind: "event", measureIndex: item.measureIndex, staff: item.staff, eventIndex: item.eventIndex, id: item.id, bbox: item.bbox }));
  return normalizeMultiSelection({ items, anchor: items[0] || null });
}

export function eventSelectionToMulti(selection = {}, state = {}) {
  if (selection?.eventIndex == null) return normalizeMultiSelection({ items: [] });
  const ev = state?.measures?.[selection.measureIndex]?.events?.[selection.staff]?.[selection.eventIndex];
  return normalizeMultiSelection({
    items: [{ kind: "event", measureIndex: selection.measureIndex, staff: selection.staff, eventIndex: selection.eventIndex, id: ev?.id }]
  });
}

export function toggleMultiSelectionItem(multiSelection, item, force = null) {
  const base = normalizeMultiSelection(multiSelection);
  const key = selectionItemKey(item);
  const exists = base.items.some((it) => selectionItemKey(it) === key);
  let items;
  if (force === true || (!exists && force == null)) items = [...base.items, item];
  else if (force === false || exists) items = base.items.filter((it) => selectionItemKey(it) !== key);
  else items = base.items;
  return normalizeMultiSelection({ items, anchor: items[items.length - 1] || items[0] || null });
}

function sortedItemsForMutation(selection = {}) {
  return [...(selection.items || [])].sort((a, b) => {
    if (a.measureIndex !== b.measureIndex) return b.measureIndex - a.measureIndex;
    if (a.staff !== b.staff) return b.staff - a.staff;
    return b.eventIndex - a.eventIndex;
  });
}

function updateDuration(ev, durationId) {
  const d = DURATION_BY_ID.get(durationId) || DURATION_BY_ID.get("quarter");
  ev.durationId = d.id;
  ev.duration = d.ticks;
  ev.dots = d.dots || 0;
  if (d.tuplet) ev.tuplet = { ...d.tuplet };
  else delete ev.tuplet;
}

export function applyMultiSelectionEdit(state, multiSelection, edit = {}) {
  const selection = normalizeMultiSelection(multiSelection);
  if (!selection.items.length) return { applied: false, reason: "empty-selection", state, selection };
  const next = cloneComposerState(state);
  const action = edit.action || edit.type;
  let changed = 0;

  for (const item of sortedItemsForMutation(selection)) {
    const events = next?.measures?.[item.measureIndex]?.events?.[item.staff];
    if (!Array.isArray(events)) continue;
    const ev = events[item.eventIndex];
    if (!ev) continue;
    if (item.id && ev.id && String(item.id) !== String(ev.id)) continue;

    if (action === "delete") {
      events.splice(item.eventIndex, 1);
      changed += 1;
      continue;
    }

    if (action === "transpose" && !ev.rest && Array.isArray(ev.pitches)) {
      const steps = Number(edit.steps || 0);
      ev.pitches = ev.pitches.map((p) => Math.max(0, Math.min(127, Number(p || 0) + steps)));
      changed += 1;
      continue;
    }

    if (action === "duration") {
      updateDuration(ev, edit.durationId || "quarter");
      changed += 1;
      continue;
    }

    if (action === "toggle-rest-note") {
      ev.rest = !ev.rest;
      if (ev.rest) delete ev.pitches;
      else ev.pitches = Array.isArray(ev.pitches) && ev.pitches.length ? ev.pitches : [item.staff === 2 ? 48 : 60];
      changed += 1;
      continue;
    }

    if (action === "staff") {
      const targetStaff = Number(edit.staff) === 2 ? 2 : 1;
      if (targetStaff !== item.staff) {
        const target = next.measures[item.measureIndex].events[targetStaff] || [];
        next.measures[item.measureIndex].events[targetStaff] = target;
        target.push({ ...ev });
        events.splice(item.eventIndex, 1);
        changed += 1;
      }
    }
  }

  const clean = normalizeComposerState(next);
  return {
    applied: changed > 0,
    reason: changed > 0 ? "ok" : "no-matching-events",
    state: clean,
    selection: normalizeMultiSelection({ items: [] }),
    changed
  };
}

export function multiSelectionSummary(state = {}, multiSelection = null) {
  const selection = normalizeMultiSelection(multiSelection);
  if (!selection.items.length) return "Chưa chọn nhiều đối tượng";
  const measures = new Set(selection.items.map((it) => Number(it.measureIndex) + 1));
  const staffs = new Set(selection.items.map((it) => Number(it.staff) === 2 ? "Bass" : "Treble"));
  return `Multi-select v157: ${selection.items.length} đối tượng · ô ${[...measures].join(", ")} · ${[...staffs].join("/")}`;
}
