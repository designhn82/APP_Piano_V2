// src/composer/AdvancedPaletteSymbolLibraryEngine.js
// v171 — Advanced Palette / Symbol Library Completion
// Central audit and capability map for the professional symbol library. This is
// deliberately data-first so palette UI, drag/drop, command routing, export and
// QA can share one source of truth instead of growing scattered symbol lists.

import { PROFESSIONAL_PALETTE_GROUPS, PROFESSIONAL_PALETTE_ITEMS } from './ComposerPaletteCatalog.js';
import { auditPaletteSmuflCoverage } from './ComposerSmuflPaletteGlyphCore.js';
import { paletteToolToCommandType, PALETTE_COMMAND_TYPES } from './ComposerPaletteCommandEngine.js';

export const ADVANCED_PALETTE_SYMBOL_LIBRARY_VERSION = 'v171-advanced-palette-symbol-library-completion';

export const REQUIRED_ADVANCED_PALETTE_GROUPS = Object.freeze([
  'advanced-dynamics-v171',
  'advanced-articulations-v171',
  'advanced-ornaments-v171',
  'advanced-lines-v171',
  'advanced-text-v171',
  'advanced-noteheads-v171',
  'advanced-layout-v171'
]);

export const SYMBOL_LIBRARY_COMPLETION_TARGETS = Object.freeze({
  minGroups: 24,
  minItems: 350,
  minAdvancedItems: 120,
  minNoteRestNoteheadItems: 75,
  minLineItems: 25,
  minAttachItems: 120
});

export function buildPaletteSymbolLibraryIndex(groups = PROFESSIONAL_PALETTE_GROUPS) {
  const items = groups.flatMap((group) => (group.items || []).map((item) => ({ ...item, groupId: item.groupId || group.id, groupLabel: item.groupLabel || group.label })));
  const byId = new Map(items.map((item) => [item.id, item]));
  const byGroup = new Map(groups.map((group) => [group.id, { ...group, items: items.filter((item) => item.groupId === group.id) }]));
  const byType = new Map();
  const commandCoverage = new Map();
  for (const item of items) {
    const type = item.type || 'unknown';
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(item);
    const commandType = paletteToolToCommandType(item);
    if (!commandCoverage.has(commandType)) commandCoverage.set(commandType, []);
    commandCoverage.get(commandType).push(item.id);
  }
  return { version: ADVANCED_PALETTE_SYMBOL_LIBRARY_VERSION, groups, items, byId, byGroup, byType, commandCoverage };
}

export function auditAdvancedPaletteSymbolLibrary(groups = PROFESSIONAL_PALETTE_GROUPS) {
  const index = buildPaletteSymbolLibraryIndex(groups);
  const smufl = auditPaletteSmuflCoverage(groups);
  const requiredMissing = REQUIRED_ADVANCED_PALETTE_GROUPS.filter((id) => !index.byGroup.has(id));
  const advancedItems = index.items.filter((item) => String(item.groupId || '').includes('advanced-'));
  const noteRestNoteheadItems = index.items.filter((item) => ['notes', 'rests', 'noteheads', 'advanced-noteheads-v171'].includes(item.groupId));
  const lineItems = index.items.filter((item) => item.applyMode === 'line' || item.renderMode === 'line' || item.lineType);
  const attachItems = index.items.filter((item) => item.applyMode === 'attach');
  const unknownCommandItems = index.commandCoverage.get(PALETTE_COMMAND_TYPES.UNKNOWN) || [];
  const duplicateIds = index.items.map((item) => item.id).filter((id, i, arr) => arr.indexOf(id) !== i);
  const targetChecks = {
    groups: groups.length >= SYMBOL_LIBRARY_COMPLETION_TARGETS.minGroups,
    items: index.items.length >= SYMBOL_LIBRARY_COMPLETION_TARGETS.minItems,
    advancedItems: advancedItems.length >= SYMBOL_LIBRARY_COMPLETION_TARGETS.minAdvancedItems,
    noteRestNoteheadItems: noteRestNoteheadItems.length >= SYMBOL_LIBRARY_COMPLETION_TARGETS.minNoteRestNoteheadItems,
    lineItems: lineItems.length >= SYMBOL_LIBRARY_COMPLETION_TARGETS.minLineItems,
    attachItems: attachItems.length >= SYMBOL_LIBRARY_COMPLETION_TARGETS.minAttachItems
  };
  const ok = requiredMissing.length === 0
    && duplicateIds.length === 0
    && unknownCommandItems.length === 0
    && smufl.ok
    && Object.values(targetChecks).every(Boolean);
  return {
    version: ADVANCED_PALETTE_SYMBOL_LIBRARY_VERSION,
    ok,
    groups: groups.length,
    items: index.items.length,
    advancedItems: advancedItems.length,
    noteRestNoteheadItems: noteRestNoteheadItems.length,
    lineItems: lineItems.length,
    attachItems: attachItems.length,
    requiredMissing,
    duplicateIds,
    unknownCommandItems,
    targetChecks,
    smufl,
    commandTypes: [...index.commandCoverage.keys()].sort()
  };
}

export function summarizeAdvancedPaletteSymbolLibrary(audit = auditAdvancedPaletteSymbolLibrary()) {
  return `${audit.version}: ${audit.items} items / ${audit.groups} groups / advanced ${audit.advancedItems} / ok=${audit.ok}`;
}

export function getAdvancedPaletteQuickPicks(query = '') {
  const q = String(query || '').toLowerCase().trim();
  return PROFESSIONAL_PALETTE_ITEMS.filter((item) => {
    if (!String(item.groupId || '').includes('advanced-')) return false;
    if (!q) return true;
    return [item.id, item.label, item.type, item.value, item.symbol, ...(item.tags || [])].join(' ').toLowerCase().includes(q);
  });
}
