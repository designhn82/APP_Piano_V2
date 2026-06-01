import React, { useEffect, useMemo, useState } from "react";
import {
  COMPOSER_PALETTE_CATALOG_VERSION,
  PROFESSIONAL_PALETTE_GROUPS,
  describePaletteTool,
  paletteToolToDragPayload,
  searchPaletteItems
} from "./ComposerPaletteCatalog.js";
import {
  COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION,
  decoratePaletteToolForPlacement
} from "./ComposerPalettePlacementEngine.js";
import { SmuflPaletteGlyph, COMPOSER_SMUFL_PALETTE_GLYPH_VERSION } from "./ComposerSmuflPaletteGlyphRenderer.jsx";
import { SCORE_STUDIO_VERSION } from "./ComposerProjectVersion.js";
import { getHybridPaletteReliability, HYBRID_PALETTE_RELIABILITY_VERSION } from "./hybrid/index.js";

// Backward regression marker: PROFESSIONAL_NOTATION_PALETTE_VERSION = 155
export const PROFESSIONAL_NOTATION_PALETTE_VERSION = "175.0";

function PaletteToolButton({ tool, active, onSelect, onDragStart, onDragEnd }) {
  const decorated = decoratePaletteToolForPlacement(tool) || tool;
  const reliability = getHybridPaletteReliability(tool);
  const cls = `palette-tool-v119 palette-tool-v155 palette-reliability-${reliability.status} ${decorated.className || ""} ${active ? "active" : ""}`;
  return (
    <button
      type="button"
      className={cls}
      title={`${tool.label} · ${reliability.status.toUpperCase()} · ${reliability.reason} · ${decorated.visualKind || tool.type} · ${tool.applyMode}/${tool.target}${tool.shortcut ? ` · ${tool.shortcut}` : ""}`}
      aria-pressed={active}
      draggable
      onClick={() => onSelect?.(tool)}
      onDragStart={(e) => onDragStart?.(e, tool)}
      onDragEnd={onDragEnd}
    >
      <span className="palette-tool-symbol palette-tool-symbol-v175" data-kind={decorated.visualKind} data-renderer={tool.glyphRenderer || tool.smuflGlyph?.renderer}><SmuflPaletteGlyph tool={tool} /></span>
      <span className="palette-tool-label">{tool.label}</span>
      <small><b className={`palette-status-badge ${reliability.status}`}>{reliability.status}</b> {decorated.visualKind || tool.applyMode}{tool.shortcut ? ` · ${tool.shortcut}` : ""}</small>
    </button>
  );
}

export default function ComposerProfessionalPalette({
  activeTool = null,
  onSelectTool,
  onClearTool,
  compact = false,
  collapseCommand = null,
  onStatus
}) {
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState("all");
  const [collapsed, setCollapsed] = useState(() => new Set(["key", "time", "text"]));

  const visibleItems = useMemo(() => searchPaletteItems(query, groupId), [query, groupId]);

  useEffect(() => {
    if (!collapseCommand) return;
    if (collapseCommand.mode === "open") {
      setCollapsed(new Set());
      return;
    }
    if (collapseCommand.mode === "closed") {
      setCollapsed(new Set(PROFESSIONAL_PALETTE_GROUPS.map((g) => g.id)));
      return;
    }
    if (collapseCommand.mode === "default") {
      setCollapsed(new Set(["key", "time", "text"]));
    }
  }, [collapseCommand?.nonce, collapseCommand?.mode]);

  const visibleByGroup = useMemo(() => {
    const map = new Map();
    for (const group of PROFESSIONAL_PALETTE_GROUPS) map.set(group.id, { ...group, items: [] });
    for (const item of visibleItems) {
      if (!map.has(item.groupId)) map.set(item.groupId, { id: item.groupId, label: item.groupLabel, items: [] });
      map.get(item.groupId).items.push(item);
    }
    return [...map.values()].filter((g) => g.items.length);
  }, [visibleItems]);

  function toggleGroup(id) {
    setCollapsed((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectTool(tool) {
    onSelectTool?.(tool);
    onStatus?.(`Đã chọn palette: ${describePaletteTool(tool)}. Click vào khuông để đặt.`);
  }

  function handleDragStart(e, tool) {
    const payload = paletteToolToDragPayload(tool);
    window.__PIANO_SCORE_DRAG_TOOL__ = payload;
    try {
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("application/x-piano-palette", JSON.stringify(payload));
      e.dataTransfer.setData("application/json", JSON.stringify(payload));
      e.dataTransfer.setData("text/plain", JSON.stringify(payload));
    } catch {}
    onStatus?.(`Đang kéo palette: ${tool.label}`);
  }

  function handleDragEnd() {
    try { window.__PIANO_SCORE_DRAG_TOOL__ = null; } catch {}
  }

  return (
    <div className={`composer-pro-card notation-palette-v119 ${compact ? "compact" : ""}`}>
      <div className="composer-pro-head palette-head-v119">
        <div>
          <b>🧰 Professional Palette {SCORE_STUDIO_VERSION}</b>
          <span>{COMPOSER_PALETTE_CATALOG_VERSION} · {COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION} · {COMPOSER_SMUFL_PALETTE_GLYPH_VERSION}</span>
        </div>
        <button type="button" onClick={onClearTool} disabled={!activeTool}>Bỏ chọn</button>
      </div>

      <div className="palette-active-v119">
        <b>Tool đang chọn</b>
        <span>{describePaletteTool(activeTool)}</span>
      </div>

      <div className="palette-filter-v119">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm palette: nốt, nghỉ, dynamic, repeat..."
        />
        <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="all">Tất cả nhóm</option>
          {PROFESSIONAL_PALETTE_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </div>

      <div className="palette-body-v119">
        {visibleByGroup.map((group) => {
          const isCollapsed = collapsed.has(group.id) && !query;
          return (
            <section key={group.id} className="palette-group-v119">
              <button type="button" className="palette-group-title" onClick={() => toggleGroup(group.id)}>
                <span>{isCollapsed ? "▸" : "▾"} {group.label}</span>
                <small>{group.items.length}</small>
              </button>
              {!isCollapsed ? (
                <div className="palette-tool-grid-v119">
                  {group.items.map((tool) => (
                    <PaletteToolButton
                      key={tool.id}
                      tool={tool}
                      active={activeTool?.id === tool.id}
                      onSelect={selectTool}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                    />
                  ))}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <div className="palette-help-v119">
        {HYBRID_PALETTE_RELIABILITY_VERSION}: palette chỉ áp dụng qua command an toàn; tool chưa chắc sẽ bị khóa/partial rõ ràng, không áp dụng giả.
      </div>
    </div>
  );
}
