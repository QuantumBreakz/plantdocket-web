"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive architectural background field (ported from SmartLogics):
 * Dense upright slashes that stand completely still at rest, smoothly turn
 * along the pointer's heading (flashing brand blue on paper / azure on ink),
 * send ripples on click, and sleep when idle. Respects prefers-reduced-motion.
 */
const P = {
  barWidth: 7.4,
  barHeight: 73.5,
  pitch: 4,
  rowPitch: 50,
  rowHeight: 0.015,
  timeScale: 1,
  leadSmoothing: 0.06,
  corridorMin: 600,
  corridorMax: 1.4,
  corridorFullSpeed: 900,
  turnAhead: 0.75,
  followRadius: 1300,
  pathWidth: 760,
  followHold: 0.35,
  trail: 0.8,
  hitAmount: 0.7,
  hitRelease: 1.1,
  hitFull: 0.5,
  alignResponse: 34,
  relaxResponse: 16,
  damping: 1.05,
  frontSpeed: 1800,
  restagger: 60,
  rippleSpeed: 1100,
  rippleWidth: 46,
  rippleReach: 640,
};

const DEG = Math.PI / 180;
const MAX_BEND = 150 * DEG;
const SUBSTEP = 1 / 120;
const SEGMENTS = 16;
const HIT_BUCKETS = 8;
const DRAW_EPS_ANGLE = 0.004;
const DRAW_EPS_HIT = 0.01;

const wrapHalf = (a: number) => a - Math.PI * Math.round(a / Math.PI);
const falloff = (d: number) => (d >= 1 ? 0 : 1 - d * d * (3 - 2 * d));
const easeOut2 = (t: number) => 1 - (1 - t) * (1 - t);

type Rgb = [number, number, number];
const hex = (value: string): Rgb => {
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: Rgb, b: Rgb, t: number, alpha: number) =>
  `rgba(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)},${alpha.toFixed(3)})`;

const TONES = {
  paper: { rest: "#cbd5e1", restAlpha: 0.55, hit: "#2b6eb8", hitAlpha: 0.95 },
  ink: { rest: "#ffffff", restAlpha: 0.16, hit: "#9cc6f2", hitAlpha: 0.95 },
} as const;

type Ripple = { x: number; y: number; age: number };

class Field {
  n = 0;
  cols = 0;
  rows = 0;
  span = 1;
  pitchX = P.barHeight + P.pitch;
  pitchY = P.barHeight + P.rowPitch;
  scale = 0.1;
  w = 1;
  h = 1;
  theta = new Float64Array(0);
  omega = new Float64Array(0);
  ang = new Float64Array(0);
  mem = new Float64Array(0);
  held = new Float64Array(0);
  hit = new Float64Array(0);
  kick = new Float64Array(0);
  prev = new Float64Array(0);
  drawnTheta = new Float64Array(0);
  drawnHit = new Float64Array(0);
  mark = new Int32Array(0);
  infl = new Float64Array(0);
  tgt = new Float64Array(0);
  stamp = 0;
  touched = new Int32Array(0);
  touchedCount = 0;
  live = new Int32Array(0);
  liveCount = 0;
  isLive = new Uint8Array(0);
  dirty = new Int32Array(0);
  dirtyCount = 0;
  full = true;
  ptr: { x: number; y: number } | null = null;
  present = false;
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  vx = 0;
  vy = 0;
  speed = 0;
  heading = 0;
  turn = 0;
  hasHeading = false;
  front = 0;
  pathX = new Float64Array(SEGMENTS + 1);
  pathY = new Float64Array(SEGMENTS + 1);
  pathH = new Float64Array(SEGMENTS + 1);
  ripples: Ripple[] = [];

  layout(w: number, h: number, refH: number) {
    this.w = w;
    this.h = h;
    this.scale = (P.rowHeight * refH) / 100;
    const reach = P.barHeight / 2 + P.barWidth * (1 + P.hitAmount);
    this.cols = Math.ceil((w / (2 * this.scale) + reach) / this.pitchX);
    this.rows = Math.ceil((h / (2 * this.scale) + reach) / this.pitchY);
    this.span = 2 * this.cols + 1;
    const n = this.span * (2 * this.rows + 1);
    if (n !== this.n) {
      this.n = n;
      this.theta = new Float64Array(n);
      this.omega = new Float64Array(n);
      this.ang = new Float64Array(n);
      this.mem = new Float64Array(n);
      this.held = new Float64Array(n);
      this.hit = new Float64Array(n);
      this.kick = new Float64Array(n);
      this.prev = new Float64Array(n);
      this.drawnTheta = new Float64Array(n);
      this.drawnHit = new Float64Array(n);
      this.mark = new Int32Array(n);
      this.infl = new Float64Array(n);
      this.tgt = new Float64Array(n);
      this.touched = new Int32Array(n);
      this.live = new Int32Array(n);
      this.isLive = new Uint8Array(n);
      this.dirty = new Int32Array(n);
      this.liveCount = 0;
      this.ripples = [];
    }
    this.full = true;
  }

  pointer(cssX: number, cssY: number) {
    this.ptr = { x: (cssX - this.w / 2) / this.scale, y: (cssY - this.h / 2) / this.scale };
  }

  leave() {
    this.ptr = null;
  }

  press(cssX: number, cssY: number) {
    if (this.ripples.length >= 3) this.ripples.shift();
    this.ripples.push({ x: (cssX - this.w / 2) / this.scale, y: (cssY - this.h / 2) / this.scale, age: 0 });
  }

  busy() {
    return this.liveCount > 0 || this.ripples.length > 0;
  }

  private touch(i: number, value: number, target: number) {
    if (value <= 0) return;
    if (this.mark[i] !== this.stamp) {
      this.mark[i] = this.stamp;
      this.infl[i] = value;
      this.tgt[i] = target;
      this.touched[this.touchedCount++] = i;
    } else if (value > this.infl[i]!) {
      this.infl[i] = value;
      this.tgt[i] = target;
    }
  }

  private range(lo: number, hi: number, pitch: number, max: number): [number, number] {
    return [Math.max(-max, Math.ceil(lo / pitch)), Math.min(max, Math.floor(hi / pitch))];
  }

  step(dt: number) {
    if (dt <= 0) return;
    const ds = dt * P.timeScale;
    this.stamp++;
    this.touchedCount = 0;

    const present = this.ptr !== null;
    if (present) {
      this.x = this.ptr!.x;
      this.y = this.ptr!.y;
    }
    if (present !== this.present) {
      this.px = this.x;
      this.py = this.y;
      if (present) {
        this.vx = this.vy = this.speed = this.turn = 0;
        this.hasHeading = false;
      }
      this.present = present;
    }

    const lead = 1 - Math.exp(-dt / P.leadSmoothing);
    this.vx += ((this.x - this.px) / dt - this.vx) * lead;
    this.vy += ((this.y - this.py) / dt - this.vy) * lead;
    this.px = this.x;
    this.py = this.y;
    this.speed = Math.hypot(this.vx, this.vy);
    let bend = 0;
    if (this.speed > 20) {
      const heading = Math.atan2(this.vy, this.vx);
      if (this.hasHeading) {
        const d = heading - this.heading;
        bend = d - 2 * Math.PI * Math.round(d / (2 * Math.PI));
        this.turn += (bend / dt - this.turn) * lead;
      }
      this.turn = Math.max(-2 * Math.PI, Math.min(2 * Math.PI, this.turn));
      this.heading = heading;
      this.hasHeading = true;
    } else {
      this.turn *= 1 - lead;
    }

    const active = this.present && this.hasHeading;
    const radius = P.followRadius;
    const { pitchX, pitchY, cols, rows, span } = this;

    let len = 0;
    if (active) {
      const max = Math.max(P.corridorMin, (P.corridorMax * Math.max(this.w, this.h)) / this.scale);
      const k = Math.min(1, (this.speed * this.scale) / P.corridorFullSpeed);
      len = P.corridorMin + (max - P.corridorMin) * easeOut2(k);
      this.front *= Math.exp(-Math.abs(bend) / (P.restagger * DEG));
      this.front = Math.min(Math.max(radius, len), this.front + (P.frontSpeed / this.scale) * ds);
    } else {
      this.front = 0;
    }
    const front = this.front;

    if (active) {
      const r = Math.min(radius, front);
      const [c0, c1] = this.range(this.x - r, this.x + r, pitchX, cols);
      const [r0, r1] = this.range(this.y - r, this.y + r, pitchY, rows);
      for (let row = r0; row <= r1; row++) {
        const dy = row * pitchY - this.y;
        const base = (row + rows) * span + cols;
        for (let c = c0; c <= c1; c++) {
          const dx = c * pitchX - this.x;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist <= front) this.touch(base + c, falloff(dist / radius), this.heading);
        }
      }

      const pw = P.pathWidth;
      const seg = len / SEGMENTS;
      this.pathX[0] = this.x;
      this.pathY[0] = this.y;
      this.pathH[0] = this.heading;
      for (let s = 1; s <= SEGMENTS; s++) {
        const curve = this.turn * P.turnAhead * (s / SEGMENTS);
        const hd = this.heading + Math.max(-MAX_BEND, Math.min(MAX_BEND, curve));
        const mid = (this.pathH[s - 1]! + hd) / 2;
        this.pathX[s] = this.pathX[s - 1]! + Math.cos(mid) * seg;
        this.pathY[s] = this.pathY[s - 1]! + Math.sin(mid) * seg;
        this.pathH[s] = hd;
      }
      for (let s = 0; s < SEGMENTS; s++) {
        if (s * seg > front) break;
        const ax = this.pathX[s]!;
        const ay = this.pathY[s]!;
        const ex = this.pathX[s + 1]! - ax;
        const ey = this.pathY[s + 1]! - ay;
        const l2 = ex * ex + ey * ey;
        const h0 = this.pathH[s]!;
        const h1 = this.pathH[s + 1]!;
        const [c0s, c1s] = this.range(Math.min(ax, ax + ex) - pw, Math.max(ax, ax + ex) + pw, pitchX, cols);
        const [r0s, r1s] = this.range(Math.min(ay, ay + ey) - pw, Math.max(ay, ay + ey) + pw, pitchY, rows);
        for (let row = r0s; row <= r1s; row++) {
          const qy0 = row * pitchY - ay;
          const base = (row + rows) * span + cols;
          for (let c = c0s; c <= c1s; c++) {
            const qx0 = c * pitchX - ax;
            const t = l2 > 0 ? Math.max(0, Math.min(1, (qx0 * ex + qy0 * ey) / l2)) : 0;
            if ((s + t) * seg > front) continue;
            const qx = qx0 - ex * t;
            const qy = qy0 - ey * t;
            const d2 = qx * qx + qy * qy;
            if (d2 >= pw * pw) continue;
            this.touch(base + c, falloff(Math.sqrt(d2) / pw), h0 + (h1 - h0) * t);
          }
        }
      }
    }

    if (this.ripples.length) {
      const speed = P.rippleSpeed / this.scale;
      const width = P.rippleWidth / this.scale;
      const reachR = P.rippleReach / this.scale;
      this.ripples = this.ripples.filter((ring) => (ring.age += ds) * speed < reachR + width);
      for (const ring of this.ripples) {
        const rr = ring.age * speed;
        const fade = 1 - Math.min(1, rr / reachR);
        if (fade <= 0) continue;
        const outer = rr + width;
        const inner = Math.max(0, rr - width);
        const [r0, r1] = this.range(ring.y - outer, ring.y + outer, pitchY, rows);
        for (let row = r0; row <= r1; row++) {
          const dy = row * pitchY - ring.y;
          if (Math.abs(dy) > outer) continue;
          const half = Math.sqrt(outer * outer - dy * dy);
          const [c0, c1] = this.range(ring.x - half, ring.x + half, pitchX, cols);
          const base = (row + rows) * span + cols;
          for (let c = c0; c <= c1; c++) {
            const dx = c * pitchX - ring.x;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < inner || d > outer) continue;
            const value = falloff(Math.abs(d - rr) / width) * fade;
            this.touch(base + c, value, Math.atan2(dy, dx) + Math.PI / 2);
          }
        }
      }
    }

    for (let k = 0; k < this.touchedCount; k++) {
      const i = this.touched[k]!;
      if (!this.isLive[i]) {
        this.isLive[i] = 1;
        this.live[this.liveCount++] = i;
      }
    }

    const trailDecay = ds / P.trail;
    const hitEase = 1 - Math.exp(-ds / 0.05);
    const hitDecay = ds / P.hitRelease;
    const steps = Math.max(1, Math.ceil(ds / SUBSTEP));
    const h = ds / steps;
    const { theta, omega, ang, mem, held, hit, kick, prev, mark, infl, tgt, live, isLive } = this;
    this.dirtyCount = 0;

    for (let k = 0; k < this.liveCount; k++) {
      const i = live[k]!;
      const influence = mark[i] === this.stamp ? infl[i]! : 0;
      const target = tgt[i]!;

      kick[i] = Math.max(0, Math.min(1, kick[i]! + Math.max(0, influence - prev[i]!)) - hitDecay);
      hit[i] = kick[i]! > hit[i]! ? hit[i]! + (kick[i]! - hit[i]!) * hitEase : kick[i]!;
      prev[i] = influence;

      let f = theta[i]!;
      let m = mem[i]!;
      if (influence > 0) {
        const aligned = f + wrapHalf(target + Math.PI / 2 - f);
        ang[i] = m > 0 ? ang[i]! + wrapHalf(aligned - ang[i]!) * Math.min(1, influence / m) : aligned;
      }
      if (influence >= m) {
        m = influence;
        held[i] = 0;
      } else if ((held[i] = held[i]! + ds) > P.followHold) {
        m = Math.max(influence, m - trailDecay);
      }
      mem[i] = m;

      const rest = f + wrapHalf(0 - f);
      const goal = rest + (f + wrapHalf(ang[i]! - f) - rest) * m;
      const kk = P.relaxResponse + (P.alignResponse - P.relaxResponse) * m;
      let z = omega[i]!;
      for (let s = 0; s < steps; s++) {
        z += (kk * kk * (goal - f) - 2 * P.damping * kk * z) * h;
        f += z * h;
      }
      if (Math.abs(f) > Math.PI) {
        const wrap = Math.PI * Math.round(f / Math.PI);
        f -= wrap;
        ang[i] = ang[i]! - wrap;
      }

      const settled =
        influence === 0 && m === 0 && kick[i] === 0 && hit[i]! < 1e-3 && Math.abs(wrapHalf(f)) < 2e-3 && Math.abs(z) < 2e-3;
      if (settled) {
        f = 0;
        z = 0;
        hit[i] = 0;
        held[i] = 0;
        isLive[i] = 0;
        live[k] = live[--this.liveCount]!;
        k--;
      }
      theta[i] = f;
      omega[i] = z;

      if (
        Math.abs(wrapHalf(f - this.drawnTheta[i]!)) > DRAW_EPS_ANGLE ||
        Math.abs(hit[i]! - this.drawnHit[i]!) > DRAW_EPS_HIT ||
        (settled && (this.drawnTheta[i] !== 0 || this.drawnHit[i] !== 0))
      ) {
        this.dirty[this.dirtyCount++] = i;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, tone: keyof typeof TONES) {
    const colours = TONES[tone];
    const rest = hex(colours.rest);
    const lit = hex(colours.hit);
    const s = this.scale;
    const half = (P.barHeight / 2) * s;
    const halfW = (P.barWidth / 2) * s;
    const cellW = this.pitchX * s;
    const cellH = this.pitchY * s;
    const ox = this.w / 2 - this.cols * cellW;
    const oy = this.h / 2 - this.rows * cellH;
    const { span, theta, hit, drawnTheta, drawnHit } = this;

    let list = this.dirty;
    let count = this.dirtyCount;
    if (this.full) {
      ctx.clearRect(0, 0, this.w, this.h);
      list = new Int32Array(this.n);
      for (let i = 0; i < this.n; i++) list[i] = i;
      count = this.n;
      this.full = false;
    } else if (count) {
      ctx.beginPath();
      for (let k = 0; k < count; k++) {
        const i = list[k]!;
        const c = i % span;
        const r = (i - c) / span;
        ctx.rect(ox + (c - 0.5) * cellW - 0.3, oy + (r - 0.5) * cellH, cellW + 0.6, cellH);
      }
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      ctx.fill();
      ctx.restore();
    }
    if (!count) return;

    for (let bucket = 0; bucket <= HIT_BUCKETS; bucket++) {
      ctx.beginPath();
      let any = false;
      for (let k = 0; k < count; k++) {
        const i = list[k]!;
        const level = hit[i]! <= 1e-4 ? 0 : Math.round(HIT_BUCKETS * Math.min(1, hit[i]! / P.hitFull));
        if (level !== bucket) continue;
        any = true;
        const c = i % span;
        const r = (i - c) / span;
        const x = ox + c * cellW;
        const y = oy + r * cellH;
        const f = theta[i]!;
        const sin = Math.sin(f);
        const cos = Math.cos(f);
        const ax = sin * half;
        const ay = -cos * half;
        const wdt = halfW * (1 + P.hitAmount * hit[i]!);
        const nx = cos * wdt;
        const ny = sin * wdt;
        ctx.moveTo(x + ax + nx, y + ay + ny);
        ctx.lineTo(x + ax - nx, y + ay - ny);
        ctx.lineTo(x - ax - nx, y - ay - ny);
        ctx.lineTo(x - ax + nx, y - ay + ny);
        ctx.closePath();
        drawnTheta[i] = f;
        drawnHit[i] = hit[i]!;
      }
      if (!any) continue;
      const t = bucket / HIT_BUCKETS;
      ctx.fillStyle = mix(rest, lit, t, colours.restAlpha + (colours.hitAlpha - colours.restAlpha) * t);
      ctx.fill();
    }
  }
}

export function FlowField({
  tone = "paper",
  className = "",
}: {
  tone?: "paper" | "ink";
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const field = new Field();
    let raf = 0;
    let last = 0;
    let running = false;
    let visible = false;
    let lastChange = -Infinity;
    let lastInput = -Infinity;
    let rect = canvas.getBoundingClientRect();
    let rectStale = false;

    const resize = () => {
      rect = canvas.getBoundingClientRect();
      rectStale = false;
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const refH = Math.max(window.innerWidth < 768 ? 434 : 640, window.innerHeight * 0.8);
      field.layout(w, h, refH);
      field.draw(ctx, tone);
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      field.step(dt);
      field.draw(ctx, tone);
      if (field.dirtyCount > 0 || field.ripples.length) lastChange = now;
      const idle = now - lastInput > 250 && !field.busy();
      const still = now - lastChange > 1000 && now - lastInput > 1000;
      if (idle || still) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    const start = () => {
      if (running || reduced || !visible || document.hidden) return;
      running = true;
      last = performance.now();
      lastChange = last;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) start();
      else stop();
    });
    io.observe(canvas);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    const markStale = () => {
      rectStale = true;
    };
    window.addEventListener("scroll", markStale, { passive: true });

    const local = (event: PointerEvent) => {
      if (rectStale) {
        rect = canvas.getBoundingClientRect();
        rectStale = false;
      }
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      return x >= 0 && y >= 0 && x <= rect.width && y <= rect.height ? { x, y } : null;
    };

    const onMove = (event: PointerEvent) => {
      if (reduced || !visible) return;
      const at = local(event);
      if (!at) {
        if (field.ptr) {
          field.leave();
          lastInput = performance.now();
          start();
        }
        return;
      }
      field.pointer(at.x, at.y);
      lastInput = performance.now();
      start();
    };
    const onDown = (event: PointerEvent) => {
      if (reduced || !visible) return;
      const at = local(event);
      if (!at) return;
      field.press(at.x, at.y);
      lastInput = performance.now();
      start();
    };
    const onLeave = (event: PointerEvent) => {
      if (!event.relatedTarget) {
        field.leave();
        lastInput = performance.now();
        start();
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerout", onLeave);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", markStale);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerout", onLeave);
    };
  }, [tone]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
