import React, { useEffect, useMemo, useRef, useState } from "react";
import * as PIXI from "pixi.js";

// HỆ MÀU: Cyan (Tay phải) & Magenta (Tay trái) rực rỡ
const RIGHT = 0x00ffff;
const LEFT = 0xff00ff;
const TARGET = 0xffffff;
const HIT_COLOR = 0x00ffff;
const WHITE = 0xffffff;

// Bảng màu hạt lấp lánh
const SPARK_COLORS = [0x00ffff, 0xff00ff, 0xffffff, 0x00ffcc, 0xff66ff];
const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);

// Hằng số cấu hình (thay thế magic numbers)
const HIT_Y_OFFSET       = 25;   // px từ đáy canvas đến đường hit
const VIEW_WINDOW        = 2200; // ticks hiển thị trong khung nhìn
const LOOK_BEHIND_TICKS  = 120;  // ticks nhìn về trước
const LOOK_AHEAD_TICKS   = 2500; // ticks nhìn về sau
const HIT_TOLERANCE      = 22;   // ticks để coi là "hit"
const NEAR_TICKS         = 250;  // ticks để hiệu ứng "near"
const WAVE_SPEED         = 0.0035; // tốc độ sóng hitline
const HIT_CACHE_MAX      = 2000;   // giới hạn cache trước khi purge
const LABEL_RENDER_MAX   = 60;     // số nốt tối đa được vẽ label
const MAX_POOL_SIZE      = 400;    // giới hạn kích thước pool tái chế

// FIX #4: isMobile được tính động, không bị đóng băng lúc load
function getIsMobile() {
  return typeof window !== "undefined" && window.innerWidth <= 820;
}

// Giới hạn đối tượng theo thiết bị (tính lại mỗi lần resize qua getter)
function getLimits(mode = "auto") {
  const m = getIsMobile();
  const base = {
    MAX_EVENTS : m ? 60  : 95,
    MAX_NOTES  : m ? 80  : 180,
    MAX_PLUME  : m ? 100 : 250,
    MAX_FLASH  : m ? 25  : 60,
    MAX_STRIPS : m ? 15  : 40,
  };
  if (mode === "low") return { MAX_EVENTS: 28, MAX_NOTES: 42, MAX_PLUME: 0, MAX_FLASH: 4, MAX_STRIPS: 0 };
  if (mode === "medium") return { MAX_EVENTS: 46, MAX_NOTES: 70, MAX_PLUME: 40, MAX_FLASH: 10, MAX_STRIPS: 4 };
  if (mode === "high") return base;
  return base;
}

function countWhiteBefore(midi) {
  let count = 0;
  for (let m = 21; m < midi; m += 1) {
    const pc = ((m % 12) + 12) % 12;
    if (WHITE_PCS.has(pc)) count += 1;
  }
  return count;
}

function midiToX(midi, width) {
  const m = Math.max(21, Math.min(108, midi));
  const pc = ((m % 12) + 12) % 12;
  const whiteW = width / 52;

  if (WHITE_PCS.has(pc)) return (countWhiteBefore(m) + 0.5) * whiteW;

  let prev = m - 1;
  while (prev >= 21 && !WHITE_PCS.has(((prev % 12) + 12) % 12)) prev -= 1;
  let next = m + 1;
  while (next <= 108 && !WHITE_PCS.has(((next % 12) + 12) % 12)) next += 1;

  return (((countWhiteBefore(prev) + 0.5) * whiteW) + ((countWhiteBefore(next) + 0.5) * whiteW)) / 2;
}

// Bỏ số quãng tám, chỉ lấy chữ cái
function noteName(midi) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return names[((midi % 12) + 12) % 12];
}

// THUẬT TOÁN TÁCH MÀU SIÊU CHỐNG LỖI (3-Layer Fallback)
function colorOf(note, isTarget) {
  if (isTarget) return TARGET;

  // 1. Ưu tiên đọc Staff (Khuông nhạc)
  if (note.staff === 2) return LEFT;
  if (note.staff === 1) return RIGHT;

  // 2. Nếu không có Staff, đọc theo Track
  if (note.track !== undefined) {
    return note.track === 1 ? LEFT : RIGHT;
  }

  // 3. Chốt hạ: Cưa đôi bàn phím ở nốt C4 (Pitch 60)
  return note.pitch < 60 ? LEFT : RIGHT;
}

// 1. Texture Sương mù (Glow)
function makeRadialTexture(app, size = 192) {
  const g = new PIXI.Graphics();
  const c = size / 2;
  g.beginFill(WHITE, 0.015); g.drawCircle(c, c, size * 0.50); g.endFill();
  g.beginFill(WHITE, 0.040); g.drawCircle(c, c, size * 0.38); g.endFill();
  g.beginFill(WHITE, 0.090); g.drawCircle(c, c, size * 0.26); g.endFill();
  g.beginFill(WHITE, 0.250); g.drawCircle(c, c, size * 0.14); g.endFill();
  g.beginFill(WHITE, 1.000); g.drawCircle(c, c, size * 0.03); g.endFill();
  const tex = app.renderer.generateTexture(g);
  g.destroy();
  return tex;
}

// 2. Texture Hạt tia lửa
function makeSparkTexture(app) {
  const g = new PIXI.Graphics();
  g.beginFill(WHITE, 0.15); g.drawCircle(16, 16, 14); g.endFill();
  g.beginFill(WHITE, 0.40); g.drawCircle(16, 16, 7);  g.endFill();
  g.beginFill(WHITE, 1.00); g.drawCircle(16, 16, 2.5);g.endFill();
  const tex = app.renderer.generateTexture(g);
  g.destroy();
  return tex;
}

// 3. Texture Vệt khói
function makeStripTexture(app) {
  const g = new PIXI.Graphics();
  g.beginFill(WHITE, 0.15); g.drawRect(0, 0, 8, 140);   g.endFill();
  g.beginFill(WHITE, 0.70); g.drawRect(2, 0, 4, 140);   g.endFill();
  g.beginFill(WHITE, 1.00); g.drawRect(3.5, 0, 1, 140); g.endFill();
  const tex = app.renderer.generateTexture(g);
  g.destroy();
  return tex;
}

// 4. Texture Nốt Pha lê
function makeNoteTexture(app, color, width = 54, height = 300) {
  const g = new PIXI.Graphics();
  // v102: restore the v96 pill / capsule silhouette while keeping the v88 glow stack.
  const capsuleRadius = Math.max(width * 0.48, 18);

  g.beginFill(color, 0.96);
  g.drawRoundedRect(0, 0, width, height, capsuleRadius);
  g.endFill();

  g.beginFill(WHITE, 0.20);
  g.drawRoundedRect(width * 0.16, 5, width * 0.68, Math.max(10, height - 10), Math.max(width * 0.34, 14));
  g.endFill();

  g.beginFill(WHITE, 0.76);
  g.drawRoundedRect(width * 0.22, 4, width * 0.56, Math.max(9, height * 0.085), Math.max(width * 0.28, 12));
  g.endFill();

  g.lineStyle(1.4, WHITE, 0.60);
  g.drawRoundedRect(0.8, 0.8, width - 1.6, height - 1.6, Math.max(width * 0.46, 16));

  const tex = app.renderer.generateTexture(g);
  g.destroy();
  return tex;
}

// HỢP NHẤT HIỆU ỨNG (BATCH IMPACT)
function spawnBatchImpact({ flashes, plume, strips, textures, batchGroup, hitY, strong, primaryColor, limits }) {
  const { glowTex, sparkTex, stripTex } = textures;
  const isMobile = getIsMobile();

  let minX = Infinity, maxX = -Infinity;

  batchGroup.forEach(n => {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
  });

  const noteW   = batchGroup[0].w;
  const centerX = (minX + maxX) / 2;
  const spread  = Math.max(noteW, (maxX - minX) * 0.8);

  // 1. Quầng sáng (Glow Pad)
  if (flashes.children.length < limits.MAX_FLASH) {
    const pad = new PIXI.Sprite(glowTex);
    pad.anchor.set(0.5);
    pad.tint   = primaryColor;
    pad.x      = centerX;
    pad.y      = hitY - 8;
    pad.width  = spread + noteW * (strong ? 8.0 : 5.0);
    pad.height = strong ? 90 : 60;
    pad.alpha  = strong ? 0.45 : 0.25;
    pad.life    = strong ? 24 : 16;
    pad.maxLife = pad.life;
    pad.vy      = -0.05;
    flashes.addChild(pad);
  }

  // 2. Tia lửa (Sparks)
  const count = strong ? (isMobile ? 8 : 16) : (isMobile ? 4 : 8);
  for (let i = 0; i < count && plume.children.length < limits.MAX_PLUME; i += 1) {
    const p = new PIXI.Sprite(sparkTex);
    p.anchor.set(0.5);
    p.tint    = Math.random() < 0.25 ? WHITE : primaryColor;
    p.x       = centerX + (Math.random() - 0.5) * (spread + noteW * 1.5);
    p.y       = hitY - 6 + (Math.random() - 0.5) * 6;
    p.scale.set(0.12 + Math.random() * 0.25);
    p.alpha   = strong ? 0.9 : 0.7;
    p.vx      = (Math.random() - 0.5) * 5.0;
    p.vy      = -(3.5 + Math.random() * 6.5);
    p.gravity = 0.15;
    p.life    = 35 + Math.random() * 25;
    p.maxLife = p.life;
    plume.addChild(p);
  }

  // 3. Vệt khói (Smoke Strips)
  if (Math.random() < (isMobile ? 0.2 : 0.4) && strips.children.length < limits.MAX_STRIPS) {
    const s = new PIXI.Sprite(stripTex);
    s.anchor.set(0.5, 1);
    s.tint    = Math.random() < 0.2 ? WHITE : primaryColor;
    s.x       = centerX + (Math.random() - 0.5) * spread;
    s.y       = hitY;
    s.scale.x = 0.2 + Math.random() * 0.5;
    s.scale.y = 0.3 + Math.random() * 0.6;
    s.alpha   = 0.7 + Math.random() * 0.2;
    s.vy      = -(7.0 + Math.random() * 5.0);
    s.life    = 24 + Math.random() * 12;
    s.maxLife = s.life;
    strips.addChild(s);
  }
}


function noteFlatKeyName(midi) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const m = Math.max(0, Math.round(Number(midi) || 0));
  return `${names[m % 12]}${Math.floor(m / 12) - 1}`;
}

function SoftwareWaterfall({
  events = [],
  currentTick = 0,
  activePitches = [],
  practiceMode = false,
  targetEvent = null,
  height = 500,
  performanceMode = "auto"
}) {
  const hostRef = useRef(null);
  const [width, setWidth] = useState(1280);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const update = () => setWidth(Math.max(320, host.clientWidth || 1280));
    update();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (ro) ro.observe(host);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      if (ro) ro.disconnect();
    };
  }, []);

  const visible = useMemo(() => {
    const out = [];
    const limit = practiceMode ? 70 : 180;
    for (const ev of events || []) {
      if (!ev || ev.tick < currentTick - LOOK_BEHIND_TICKS) continue;
      if (ev.tick > currentTick + LOOK_AHEAD_TICKS) break;
      for (const n of ev.notes || []) {
        if (out.length >= limit) return out;
        const noteStart = n.start ?? ev.tick;
        const noteEnd = n.end ?? noteStart + 480;
        out.push({ ev, n, noteStart, noteEnd });
      }
    }
    return out;
  }, [events, currentTick, practiceMode]);

  const active = new Set(activePitches || []);
  const hitY = Math.max(120, height - HIT_Y_OFFSET);

  return (
    <div
      ref={hostRef}
      className="waterfall-keyboard-fused software-waterfall-fallback"
      style={{
        position: "relative",
        width: "100%",
        height,
        overflow: "hidden",
        borderRadius: "18px 18px 0 0",
        background: "linear-gradient(180deg,#081124 0%,#071021 72%,#09202e 100%)",
        border: "1px solid rgba(34,211,238,.18)"
      }}
    >
      <div style={{ position: "absolute", inset: 0, opacity: 0.28, backgroundImage: "linear-gradient(90deg,rgba(96,165,250,.28) 1px,transparent 1px)", backgroundSize: `${Math.max(10, width / 52)}px 100%` }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: HIT_Y_OFFSET, height: 3, background: "rgba(103,232,249,.9)", boxShadow: "0 0 18px rgba(34,211,238,.85)" }} />
      {visible.map(({ ev, n, noteStart, noteEnd }, idx) => {
        const x = midiToX(n.pitch, width);
        const pc = ((n.pitch % 12) + 12) % 12;
        const whiteW = width / 52;
        const isWhite = WHITE_PCS.has(pc);
        const noteW = isWhite ? Math.max(18, whiteW * 0.64) : Math.max(13, whiteW * 0.46);
        const yBottom = hitY - ((ev.tick - currentTick) / VIEW_WINDOW) * (height - 38);
        const duration = Math.max(60, noteEnd - noteStart);
        const noteH = Math.max(15, (duration / VIEW_WINDOW) * (height - 38) - 8);
        const isTarget = practiceMode && targetEvent?.tick === ev.tick;
        const strong = isTarget || active.has(n.pitch);
        const color = colorOf(n, isTarget) === LEFT ? "#ff4df7" : "#22f6ff";
        return (
          <div
            key={`${ev.tick}-${n.pitch}-${idx}`}
            title={noteFlatKeyName(n.pitch)}
            style={{
              position: "absolute",
              left: x - noteW / 2,
              top: yBottom - noteH,
              width: noteW,
              height: noteH,
              minHeight: 14,
              borderRadius: 7,
              background: strong ? "#ffffff" : color,
              boxShadow: strong ? `0 0 20px ${color}, 0 0 44px ${color}` : `0 0 10px ${color}`,
              border: "1px solid rgba(255,255,255,.65)",
              color: "#06111f",
              fontSize: 10,
              fontWeight: 900,
              textAlign: "center",
              lineHeight: "14px",
              opacity: strong ? 1 : 0.86,
              transform: strong ? "scale(1.08)" : "scale(1)",
              transition: "opacity .08s linear, transform .08s linear"
            }}
          >
            {idx < LABEL_RENDER_MAX || strong ? noteName(n.pitch) : ""}
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 12, bottom: 10, color: "rgba(226,246,255,.75)", fontSize: 11, letterSpacing: .2 }}>
        Software Waterfall — WebGL đã được chuyển sang chế độ an toàn
      </div>
    </div>
  );
}

export default function PixiWaterfall({
  events        = [],
  currentTick   = 0,
  activePitches = [],
  practiceMode  = false,
  targetEvent   = null,
  height        = 500,
  performanceMode = "auto"
}) {
  const [rendererFailed, setRendererFailed] = useState(false);
  const hostRef = useRef(null);
  const appRef  = useRef(null);
  const failRef = useRef(false);
  const dataRef = useRef({ events, currentTick, activePitches, practiceMode, targetEvent, performanceMode });
  useEffect(() => {
    dataRef.current = { events, currentTick, activePitches, practiceMode, targetEvent, performanceMode };
  }, [events, currentTick, activePitches, practiceMode, targetEvent, performanceMode]);

  useEffect(() => {
    if (rendererFailed) return undefined;
    const host = hostRef.current;
    if (!host || appRef.current) return undefined;

    let app;
    let view;
    let contextLostHandler;
    let contextRestoredHandler;
    try {
      app = new PIXI.Application({
        width          : Math.max(960, host.clientWidth || 1280),
        height,
        backgroundColor: 0x0a1128,
        antialias      : false,
        resolution     : Math.min(1, window.devicePixelRatio || 1),
        autoDensity    : true,
        eventMode      : "none",
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: false
      });
      view = app.view || app.canvas;
      if (!view) throw new Error("Pixi canvas is not available");
    } catch (err) {
      console.warn("PixiWaterfall switched to software fallback:", err);
      failRef.current = true;
      setRendererFailed(true);
      return undefined;
    }

    contextLostHandler = (event) => {
      try { event.preventDefault(); } catch (_) {}
      console.warn("PixiWaterfall WebGL context lost; switching to software fallback.");
      failRef.current = true;
      setRendererFailed(true);
    };
    contextRestoredHandler = () => {
      console.warn("PixiWaterfall WebGL context restored; software fallback remains active until reload/remount.");
    };
    view.addEventListener("webglcontextlost", contextLostHandler, false);
    view.addEventListener("webglcontextrestored", contextRestoredHandler, false);

    app.ticker.maxFPS = 30;
    appRef.current = app;
    host.innerHTML = "";
    try {
      view.style.width = "100%";
      view.style.height = `${height}px`;
      view.style.display = "block";
    } catch (_) {}
    host.appendChild(view);

    const bg      = new PIXI.Graphics();
    const lanes   = new PIXI.Graphics();
    const ambient = new PIXI.Container();
    const beams   = new PIXI.Container();
    const notes   = new PIXI.Container();
    const labels  = new PIXI.Container();
    const flashes = new PIXI.Container();
    const plume   = new PIXI.Container();
    const strips  = new PIXI.Container();
    const hitLine = new PIXI.Container();

    const ADD = PIXI.BLEND_MODES?.ADD ?? "add";
    ambient.blendMode = ADD;
    beams.blendMode   = ADD;
    flashes.blendMode = ADD;
    plume.blendMode   = ADD;
    strips.blendMode  = ADD;
    hitLine.blendMode = ADD;

    app.stage.addChild(bg, lanes, ambient, beams, notes, labels, flashes, plume, strips, hitLine);

    const glowTex   = makeRadialTexture(app, 192);
    const sparkTex  = makeSparkTexture(app);
    const stripTex  = makeStripTexture(app);
    const texRight  = makeNoteTexture(app, RIGHT);
    const texLeft   = makeNoteTexture(app, LEFT);
    const texTarget = makeNoteTexture(app, TARGET);

    const textures = { glowTex, sparkTex, stripTex };

    // FIX #3: hitCache dùng Map<batchId, tick> để dọn entry cũ thay vì xóa toàn bộ
    const hitCache = new Map();
    let lastPracticeRenderKey = "";


    // HỆ THỐNG TÁI CHẾ (Object Pooling)
    const graphicsPool = [];
    const spritePool   = [];
    const labelPool    = []; // pool riêng cho PIXI.Text để tránh tạo mới mỗi frame

    function getGraphics() {
      return graphicsPool.pop() || new PIXI.Graphics();
    }

    function getSprite(tex) {
      const s = spritePool.pop() || new PIXI.Sprite();
      s.texture = tex;
      return s;
    }

    function recycleContainer(container) {
      while (container.children.length > 0) {
        const child = container.removeChildAt(0);
        if (child instanceof PIXI.Graphics) {
          child.clear();
          // Giới hạn pool để tránh memory leak khi re-mount
          if (graphicsPool.length < MAX_POOL_SIZE) graphicsPool.push(child);
          else child.destroy(true);
        } else if (child instanceof PIXI.Sprite) {
          child.alpha = 1; child.tint = 0xFFFFFF; child.scale.set(1);
          if (spritePool.length < MAX_POOL_SIZE) spritePool.push(child);
          else child.destroy(true);
        } else {
          child.destroy({ children: true });
        }
      }
    }

    const labelStyle = new PIXI.TextStyle({
      fontFamily      : "Arial, sans-serif",
      fontSize        : 12,
      fontWeight      : "900",
      fill            : WHITE,
      stroke          : 0x020617,
      strokeThickness : 4,
      dropShadow      : true,
      dropShadowColor : 0x000000,
      dropShadowAlpha : 0.8,
      dropShadowBlur  : 4,
      dropShadowDistance: 1
    });

    function textureOf(note, isTarget) {
      if (isTarget) return texTarget;
      return colorOf(note, isTarget) === LEFT ? texLeft : texRight;
    }

    function drawBase() {
      const w    = app.screen.width;
      const h    = app.screen.height;
      const hitY = h - HIT_Y_OFFSET;
      // FIX #4: tính isMobile tại thời điểm resize
      const isMobile = getIsMobile();

      bg.clear();
      bg.beginFill(0x0a1128, 1);
      bg.drawRect(0, 0, w, h);
      bg.endFill();

      lanes.clear();
      for (let i = 0; i <= 52; i += 1) {
        const x = (i / 52) * w;
        lanes.lineStyle(1, 0x1e3a8a, i % 7 === 0 ? 0.45 : 0.15);
        lanes.moveTo(x, 0);
        lanes.lineTo(x, h);
      }

      ambient.removeChildren();

      const fog1 = new PIXI.Sprite(glowTex);
      fog1.anchor.set(0.5); fog1.tint = RIGHT;
      fog1.x = w * 0.65; fog1.y = hitY + 10;
      fog1.width = w * 1.5; fog1.height = 200; fog1.alpha = 0.16;
      ambient.addChild(fog1);

      const fog2 = new PIXI.Sprite(glowTex);
      fog2.anchor.set(0.5); fog2.tint = LEFT;
      fog2.x = w * 0.35; fog2.y = hitY + 10;
      fog2.width = w * 1.2; fog2.height = 180; fog2.alpha = 0.14;
      ambient.addChild(fog2);

      hitLine.removeChildren();

      const segments = isMobile ? 40 : 80;
      const segW = w / segments;

      for (let i = 0; i < segments; i++) {
        const waveGlow = new PIXI.Sprite(glowTex);
        waveGlow.tint       = HIT_COLOR;
        waveGlow.anchor.set(0.5);
        waveGlow.x          = i * segW + segW / 2;
        waveGlow.y          = hitY;
        waveGlow.width      = segW * 4.5;
        waveGlow.baseHeight = 35;
        waveGlow.height     = 35;
        waveGlow.phase      = i * 0.15;
        waveGlow.isWaveGlow = true;
        hitLine.addChild(waveGlow);

        const waveCore = new PIXI.Graphics();
        waveCore.beginFill(WHITE, 1);
        waveCore.drawRect(0, 0, segW + 1.5, 3.0);
        waveCore.endFill();
        waveCore.pivot.set((segW + 1.5) / 2, 1.5);
        waveCore.x          = i * segW + segW / 2;
        waveCore.y          = hitY;
        waveCore.phase      = i * 0.15;
        waveCore.isWaveCore = true;
        hitLine.addChild(waveCore);
      }
    }

    drawBase();

    function visibleEvents(list, tick) {
      const out = [];
      const limits = getLimits(dataRef.current.performanceMode);
      for (let i = 0; i < list.length; i += 1) {
        const ev = list[i];
        if (ev.tick < tick - LOOK_BEHIND_TICKS) continue;
        if (ev.tick > tick + LOOK_AHEAD_TICKS)  break;
        out.push(ev);
        if (out.length >= limits.MAX_EVENTS) break;
      }
      return out;
    }

    function render() {
      if (failRef.current || !appRef.current || app.renderer?.context?.isLost) return;
      const state  = dataRef.current;
      const w      = app.screen.width;
      const h      = app.screen.height;
      const hitY   = h - HIT_Y_OFFSET;
      const active = new Set(state.activePitches || []);
      // FIX #4: limits dựa trên kích thước màn hình hiện tại
      const limits = getLimits(state.performanceMode);
      if (state.practiceMode) {
        limits.MAX_EVENTS = Math.min(limits.MAX_EVENTS, 34);
        limits.MAX_NOTES = Math.min(limits.MAX_NOTES, 56);
        limits.MAX_PLUME = 0;
        limits.MAX_FLASH = 6;
        limits.MAX_STRIPS = 0;
      }

      // FIX: key chỉ đổi khi targetEvent, activePitches, hoặc events thay đổi.
      // Không dùng currentTick vì nó tăng liên tục dù chưa có nốt mới
      // → guard bị vô hiệu mỗi frame khi nhạc đang chạy trong Practice Mode.
      const practiceRenderKey = state.practiceMode
        ? `${state.targetEvent?.tick ?? ""}|${(state.activePitches || []).join(",")}|${(state.events || []).length}`
        : "";

      if (state.practiceMode && practiceRenderKey === lastPracticeRenderKey) {
        const time = Date.now() * WAVE_SPEED;
        hitLine.children.forEach((child) => {
          if (child.phase !== undefined) {
            const wave1 = Math.sin(time + child.phase);
            if (child.isWaveGlow) {
              child.alpha = 0.16 + 0.20 * Math.max(0, wave1);
              child.height = child.baseHeight + 10 * wave1;
            }
            if (child.isWaveCore) {
              child.alpha = 0.45 + 0.35 * Math.max(0, wave1);
            }
          }
        });
        return;
      }

      if (state.practiceMode) lastPracticeRenderKey = practiceRenderKey;
      else lastPracticeRenderKey = "";

      recycleContainer(beams);
      recycleContainer(notes);
      // Trả label về pool thay vì chỉ remove (tránh tạo PIXI.Text mới mỗi frame)
      while (labels.children.length > 0) {
        const lbl = labels.removeChildAt(0);
        if (labelPool.length < MAX_POOL_SIZE) labelPool.push(lbl);
        else lbl.destroy();
      }

      const time = Date.now() * WAVE_SPEED;
      hitLine.children.forEach((child) => {
        if (child.phase !== undefined) {
          const wave1 = Math.sin(time + child.phase);
          if (child.isWaveGlow) {
            child.alpha  = 0.20 + 0.35 * Math.max(0, wave1);
            child.height = child.baseHeight + 20 * wave1;
          }
          if (child.isWaveCore) {
            child.alpha = 0.5 + 0.5 * Math.max(0, wave1);
          }
        }
      });

      const visible          = visibleEvents(state.events || [], state.currentTick);
      let rendered           = 0;
      const currentImpactBatch = [];

      for (const ev of visible) {
        if (rendered >= limits.MAX_NOTES) break;

        const yBottom = hitY - ((ev.tick - state.currentTick) / VIEW_WINDOW) * (h - 38);
        const isHit   = Math.abs(ev.tick - state.currentTick) <= HIT_TOLERANCE;
        const isNear  = ev.tick >= state.currentTick && ev.tick <= state.currentTick + NEAR_TICKS;

        for (const n of ev.notes || []) {
          if (rendered >= limits.MAX_NOTES) break;
          rendered += 1;

          const x       = midiToX(n.pitch, w);
          const pc      = ((n.pitch % 12) + 12) % 12;
          const isWhite = WHITE_PCS.has(pc);
          const whiteW  = w / 52;

          const isTarget = state.practiceMode && state.targetEvent?.tick === ev.tick;
          const strong   = active.has(n.pitch) || isTarget;

          const color = colorOf(n, isTarget);
          const tex   = textureOf(n, isTarget);

          const noteW = isWhite ? Math.max(18, whiteW * 0.64) : Math.max(13, whiteW * 0.46);

          // FIX #7: tính duration an toàn khi start/end undefined độc lập nhau
          const noteStart = n.start ?? ev.tick;
          const noteEnd   = n.end   ?? noteStart + 480;
          const duration  = noteEnd - noteStart;
          const rawHeight = (duration / VIEW_WINDOW) * (h - 38);
          // v104: short notes were becoming round dots. Give them a little body,
          // but cap the boost so dense passages still remain visually separated.
          const whiteWForMin = w / 52;
          const minShortHeight = Math.max(23, Math.min(34, whiteWForMin * 1.08));
          const noteH     = Math.max(minShortHeight, rawHeight - 8);

          const beam = getGraphics();
          beam.beginFill(color, strong ? 0.25 : 0.12);
          beam.drawRoundedRect(x - noteW * 0.20, yBottom - noteH * 0.02, noteW * 0.40, Math.max(0, hitY - yBottom + noteH * 0.04), noteW * 0.20);
          beam.endFill();
          beam.beginFill(color, strong ? 0.06 : 0.03);
          beam.drawRoundedRect(x - noteW * 0.6, yBottom, noteW * 1.2, Math.max(0, hitY - yBottom), noteW * 0.4);
          beam.endFill();
          beams.addChild(beam);

          if (isNear || strong) {
            const keyGlow = getSprite(glowTex);
            keyGlow.anchor.set(0.5); keyGlow.tint = color;
            keyGlow.x      = x; keyGlow.y = hitY - 12;
            keyGlow.width  = noteW * (strong ? 7.0 : 4.5);
            keyGlow.height = strong ? 70 : 45;
            keyGlow.alpha  = strong ? 0.35 : 0.15;
            beams.addChild(keyGlow);
          }

          // v103: draw the falling note as real vector graphics per frame instead of
          // scaling a tall pre-rendered texture. This keeps short notes rounded like
          // a pill/capsule, matching the v96 look, while keeping the old v88 glow stack.
          const noteBody = getGraphics();
          const bodyW = noteW * (strong ? 1.10 : 0.96);
          const bodyH = noteH;
          const bodyX = x - bodyW / 2;
          const bodyY = yBottom - bodyH;
          const pillR = Math.max(6, Math.min(bodyW / 2, bodyH / 2));
          noteBody.beginFill(color, strong ? 0.98 : 0.94);
          noteBody.drawRoundedRect(bodyX, bodyY, bodyW, bodyH, pillR);
          noteBody.endFill();
          noteBody.beginFill(WHITE, strong ? 0.26 : 0.18);
          noteBody.drawRoundedRect(bodyX + bodyW * 0.16, bodyY + 3, bodyW * 0.68, Math.max(4, bodyH - 6), Math.min(pillR, bodyW * 0.36));
          noteBody.endFill();
          noteBody.beginFill(WHITE, 0.70);
          noteBody.drawRoundedRect(bodyX + bodyW * 0.22, bodyY + 3, bodyW * 0.56, Math.max(5, bodyH * 0.16), Math.min(pillR, bodyW * 0.32));
          noteBody.endFill();
          noteBody.lineStyle(1.2, WHITE, 0.60);
          noteBody.drawRoundedRect(bodyX + 0.6, bodyY + 0.6, bodyW - 1.2, bodyH - 1.2, Math.max(5, pillR - 0.6));
          notes.addChild(noteBody);

          // Vẽ label trên tất cả nốt hiển thị (giới hạn LABEL_RENDER_MAX để tránh quá tải),
          // ưu tiên nốt strong luôn luôn có label dù đã vượt giới hạn.
          // Label được tái sử dụng qua labelPool thay vì tạo mới mỗi frame.
          if (strong || (!state.practiceMode && rendered <= LABEL_RENDER_MAX)) {
            const label = labelPool.pop() || new PIXI.Text("", labelStyle);
            label.text = noteName(n.pitch);
            label.anchor.set(0.5);
            label.x = x;
            label.y = yBottom - Math.min(noteH * 0.50, 42);
            labels.addChild(label);
          }

          if (isHit || strong) {
            currentImpactBatch.push({ tick: ev.tick, pitch: n.pitch, x, w: noteW, color, strong });
          }
        }
      }

      if (!state.practiceMode && currentImpactBatch.length > 0) {
        const groups = {};
        currentImpactBatch.forEach(item => {
          const key = `${item.tick}_${item.color}`;
          if (!groups[key]) groups[key] = [];
          groups[key].push(item);
        });

        Object.keys(groups).forEach(keyStr => {
          const group   = groups[keyStr];
          const batchId = `batch_${keyStr}_${group[0].pitch}`;

          if (!hitCache.has(batchId)) {
            const isStrong = group.some(n => n.strong);
            spawnBatchImpact({
              flashes, plume, strips,
              textures,
              batchGroup   : group,
              hitY,
              strong       : isStrong,
              primaryColor : group[0].color,
              limits
            });
            // FIX #3: simpan tick agar bisa dibersihkan berdasarkan waktu
            hitCache.set(batchId, state.currentTick);
          }
        });
      }

      // FIX #3: bersihkan entry yang sudah lewat jauh (bukan clear semua)
      if (hitCache.size > HIT_CACHE_MAX) {
        const expireBefore = state.currentTick - LOOK_BEHIND_TICKS * 4;
        for (const [id, tick] of hitCache) {
          if (tick < expireBefore) hitCache.delete(id);
          if (hitCache.size <= HIT_CACHE_MAX / 2) break;
        }
      }

      // FIX #1: removeChild trước khi destroy để tránh memory leak
      for (const f of [...flashes.children]) {
        f.y += f.vy || 0;
        f.life -= 1;
        f.alpha = Math.max(0, (f.life / f.maxLife) * 0.85);
        if (f.life <= 0) {
          flashes.removeChild(f);
          f.destroy();
        }
      }

      for (const p of [...plume.children]) {
        p.life -= 1;
        p.x  += p.vx;
        p.y  += p.vy;
        p.vx *= 0.96;
        p.vy += p.gravity;
        p.alpha     = Math.max(0, (p.life / p.maxLife));
        p.scale.x  *= 0.98; p.scale.y *= 0.98;
        if (p.life <= 0) {
          plume.removeChild(p);
          p.destroy();
        }
      }
      // Guard thừa: giới hạn cứng nếu vì lý do nào đó plume vẫn quá lớn
      while (plume.children.length > limits.MAX_PLUME) {
        const child = plume.removeChildAt(0);
        child.destroy();
      }

      for (const s of [...strips.children]) {
        s.y += s.vy;
        s.life -= 1;
        s.alpha    = Math.max(0, (s.life / s.maxLife) * 0.85);
        s.scale.x += 0.02;
        s.scale.y += 0.01;
        if (s.life <= 0) {
          strips.removeChild(s);
          s.destroy();
        }
      }
      while (strips.children.length > limits.MAX_STRIPS) {
        const child = strips.removeChildAt(0);
        child.destroy();
      }
    }

    app.ticker.add(render);

    const onResize = () => {
      if (!appRef.current || !hostRef.current) return;
      const nextWidth = Math.max(320, Math.floor(hostRef.current.getBoundingClientRect?.().width || hostRef.current.clientWidth || 1280));
      // v85: resize theo đúng container, không chỉ theo window. Khi sidebar ẩn/hiện,
      // waterfall phải phủ toàn bộ vùng mới, tránh mảng đen bên phải.
      app.renderer.resize(nextWidth, height);
      try {
        const canvas = app.view || app.canvas;
        if (canvas) {
          canvas.style.width = "100%";
          canvas.style.height = `${height}px`;
          canvas.style.display = "block";
        }
      } catch (_) {}
      drawBase();
    };

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => onResize()) : null;
    if (resizeObserver && hostRef.current) resizeObserver.observe(hostRef.current);
    window.addEventListener("resize", onResize);
    requestAnimationFrame(onResize);
    window.setTimeout(onResize, 80);

    return () => {
      window.removeEventListener("resize", onResize);
      if (resizeObserver) resizeObserver.disconnect();
      try {
        if (view) {
          view.removeEventListener("webglcontextlost", contextLostHandler, false);
          view.removeEventListener("webglcontextrestored", contextRestoredHandler, false);
        }
      } catch (_) {}
      if (appRef.current) {
        app.ticker.remove(render);
        // FIX #2: xóa pool trước khi destroy app để tránh dangling texture refs
        graphicsPool.forEach(g => { try { g.destroy(true); } catch (_) {} });
        graphicsPool.length = 0;
        spritePool.forEach(s => { try { s.destroy(true); } catch (_) {} });
        spritePool.length = 0;
        labelPool.forEach(l => { try { l.destroy(true); } catch (_) {} });
        labelPool.length = 0;
        try { host.innerHTML = ""; } catch (_) {}
        app.destroy(true, { children: true, texture: true, baseTexture: true });
        appRef.current = null;
      }
    };
  }, [height, rendererFailed, performanceMode]);

  if (rendererFailed) {
    return (
      <SoftwareWaterfall
        events={events}
        currentTick={currentTick}
        activePitches={activePitches}
        practiceMode={practiceMode}
        targetEvent={targetEvent}
        height={height}
        performanceMode={performanceMode}
      />
    );
  }

  return (
    <div
      className="waterfall-keyboard-fused"
      ref={hostRef}
      style={{
        width        : "100%",
        height,
        background   : "#000",
        borderRadius : "18px 18px 0 0",
        overflow     : "hidden"
      }}
    />
  );
}
