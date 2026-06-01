import React, { useEffect, useMemo, useRef, useState } from "react";
import OSMD from "opensheetmusicdisplay";
import { exportComposerToMusicXml } from "./ComposerEngine.js";

const OpenSheetMusicDisplay = OSMD.OpenSheetMusicDisplay || OSMD;

export const COMPOSER_OSMD_PREVIEW_BRIDGE_VERSION = "v120-osmd-preview-bridge";

function useDebouncedValue(value, delayMs = 420) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

async function waitForElementWidth(element, minWidth = 160, maxFrames = 90) {
  for (let i = 0; i < maxFrames; i += 1) {
    const rect = element?.getBoundingClientRect?.();
    const width = Math.max(0, Math.floor(rect?.width || 0), Math.floor(element?.clientWidth || 0), Math.floor(element?.parentElement?.clientWidth || 0));
    if (width >= minWidth) return width;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  const rect = element?.getBoundingClientRect?.();
  return Math.max(0, Math.floor(rect?.width || 0), Math.floor(element?.clientWidth || 0));
}

export default function ComposerOsmdPreviewBridge({
  state,
  enabled = true,
  zoom = 0.78,
  onStatus
}) {
  const hostRef = useRef(null);
  const osmdRef = useRef(null);
  const renderIdRef = useRef(0);
  const [open, setOpen] = useState(() => localStorage.getItem("piano:composerOsmdPreviewOpen") === "1");
  const [status, setStatus] = useState("OSMD preview sẵn sàng");
  const [renderInfo, setRenderInfo] = useState({ width: 0, measures: 0, chars: 0 });

  const xml = useMemo(() => {
    try {
      return exportComposerToMusicXml(state);
    } catch (err) {
      return `<!-- export error: ${String(err?.message || err)} -->`;
    }
  }, [state]);

  const debouncedXml = useDebouncedValue(xml, 460);

  function setOpenPersist(next) {
    setOpen(Boolean(next));
    localStorage.setItem("piano:composerOsmdPreviewOpen", next ? "1" : "0");
  }

  useEffect(() => {
    if (!enabled || !open) return undefined;
    let cancelled = false;
    let resizeTimer = null;
    const renderId = ++renderIdRef.current;

    async function renderPreview(reason = "state") {
      const host = hostRef.current;
      if (!host || cancelled) return;
      const width = await waitForElementWidth(host);
      if (cancelled || renderId !== renderIdRef.current) return;
      if (width < 160) {
        setStatus("Chờ khung preview có chiều rộng...");
        resizeTimer = window.setTimeout(() => renderPreview("retry-width"), 220);
        return;
      }

      try {
        setStatus("Đang render OSMD preview...");
        host.innerHTML = "";
        const osmd = new OpenSheetMusicDisplay(host, {
          autoResize: false,
          drawTitle: true,
          followCursor: false,
          renderSingleHorizontalStaffline: false,
          backend: "svg"
        });
        osmd.Zoom = Number(zoom || 0.78);
        osmdRef.current = osmd;
        await osmd.load(debouncedXml);
        if (cancelled || renderId !== renderIdRef.current) return;
        await waitForElementWidth(host);
        await osmd.render();
        const measureCount = (debouncedXml.match(/<measure\b/g) || []).length;
        setRenderInfo({ width, measures: measureCount, chars: debouncedXml.length, reason });
        setStatus(`Preview OK · ${measureCount} ô · width ${width}px`);
        onStatus?.(`OSMD Preview OK · ${measureCount} ô`);
      } catch (err) {
        setStatus(`OSMD preview lỗi: ${err?.message || err}`);
        onStatus?.(`OSMD preview lỗi: ${err?.message || err}`);
      }
    }

    renderPreview();

    const host = hostRef.current;
    const ro = typeof ResizeObserver !== "undefined" && host
      ? new ResizeObserver(() => {
          if (cancelled) return;
          if (resizeTimer) window.clearTimeout(resizeTimer);
          resizeTimer = window.setTimeout(() => renderPreview("resize"), 160);
        })
      : null;
    if (ro && host) ro.observe(host);

    return () => {
      cancelled = true;
      if (resizeTimer) window.clearTimeout(resizeTimer);
      if (ro) ro.disconnect();
      try { osmdRef.current?.clear?.(); } catch {}
      osmdRef.current = null;
    };
  }, [debouncedXml, enabled, open, zoom, onStatus]);

  return (
    <section className="composer-osmd-preview-v120">
      <div className="composer-osmd-preview-head">
        <div>
          <b>OSMD Preview Bridge v120</b>
          <span>{COMPOSER_OSMD_PREVIEW_BRIDGE_VERSION}</span>
        </div>
        <div className="composer-osmd-preview-actions">
          <button type="button" onClick={() => setOpenPersist(!open)}>{open ? "Ẩn preview" : "Hiện preview"}</button>
          <button type="button" disabled={!open} onClick={() => {
            renderIdRef.current += 1;
            setRenderInfo((old) => ({ ...old, force: Date.now() }));
            setStatus("Đã yêu cầu render lại preview");
            setTimeout(() => {
              const current = localStorage.getItem("piano:composerOsmdPreviewOpen");
              if (current === "1") setOpenPersist(false), setTimeout(() => setOpenPersist(true), 40);
            }, 0);
          }}>Render lại</button>
        </div>
      </div>

      <div className="composer-osmd-preview-meta">
        <span>{status}</span>
        <span>{renderInfo.measures || 0} ô · {renderInfo.chars || 0} ký tự XML</span>
      </div>

      {open ? (
        <div className="composer-osmd-preview-shell">
          <div ref={hostRef} className="composer-osmd-preview-host" data-osmd="composer-preview" />
        </div>
      ) : (
        <div className="composer-osmd-preview-placeholder">
          Preview đang tắt để tiết kiệm hiệu năng. Bật preview để xem bản ký âm render bằng OSMD giống phần thư viện XML hơn.
        </div>
      )}
    </section>
  );
}
