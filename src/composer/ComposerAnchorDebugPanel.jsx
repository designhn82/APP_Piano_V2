import React, { useEffect, useState } from "react";
import { COMPOSER_SYMBOL_ANCHOR_ENGINE_VERSION } from "./ComposerSymbolAnchorEngine.js";
import { COMPOSER_PALETTE_COMMAND_ENGINE_VERSION } from "./ComposerPaletteCommandEngine.js";

export default function ComposerAnchorDebugPanel({ activeTool }) {
  const [anchor, setAnchor] = useState(() => window.__PIANO_SCORE_LAST_ANCHOR__ || null);
  useEffect(() => {
    const id = window.setInterval(() => setAnchor(window.__PIANO_SCORE_LAST_ANCHOR__ || null), 500);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="composer-anchor-debug-v130">
      <div>
        <b>Anchor / Drop Engine v{COMPOSER_SYMBOL_ANCHOR_ENGINE_VERSION}</b>
        <span>Command Engine v{COMPOSER_PALETTE_COMMAND_ENGINE_VERSION}</span>
      </div>
      <div className="anchor-debug-grid-v130">
        <span>Tool</span><b>{activeTool ? `${activeTool.type} · ${activeTool.label || activeTool.value}` : "chưa chọn"}</b>
        <span>Anchor</span><b>{anchor ? anchor.type : "chưa có"}</b>
        <span>Target</span><b>{anchor ? `ô ${Number(anchor.measureIndex)+1} · staff ${anchor.staff} · event ${anchor.eventIndex ?? "—"}` : "—"}</b>
        <span>Can apply</span><b>{anchor ? `${anchor.canApply ? "OK" : "NO"} · ${anchor.reason}` : "—"}</b>
      </div>
    </div>
  );
}
