/* ===== core.js — canvas + animation + reveal helpers ===== */
"use strict";

const C = {
  bg: "#0e1116", card: "#1a212c", line: "#2a3340",
  ink: "#e8edf4", dim: "#9aa7b8", faint: "#5c6878",
  accent: "#ffcc00", blue: "#4fc3f7", red: "#ef6c6c", green: "#66bb6a",
};

/* Set up a canvas for crisp rendering on hi-dpi screens.
   Returns { ctx, w, h, dpr } and keeps it sized via ResizeObserver. */
function setupCanvas(canvas, drawFn, opts = {}) {
  const ctx = canvas.getContext("2d");
  const state = { ctx, w: 0, h: 0, dpr: 1 };
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = opts.height ? opts.height : Math.max(1, Math.round(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.height = h + "px";
    state.w = w; state.h = h; state.dpr = dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  state.resize = resize;
  return state;
}

/* Generic animation loop. Calls fn(t, dt) each frame while `active`. */
function loop(fn) {
  let raf = null, last = 0, t = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now; t += dt;
    fn(t, dt);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return { stop() { cancelAnimationFrame(raf); }, setT(v){ t = v; } };
}

/* Run an animation only while its canvas is on screen (saves battery). */
function onScreen(el, start, stop) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) start(); else stop();
    }
  }, { threshold: 0.05 });
  io.observe(el);
  return io;
}

/* ---------- drawing primitives ---------- */
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

function drawText(ctx, text, x, y, { color = C.dim, size = 12, align = "center", baseline = "middle", font = "mono" } = {}) {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.font = `${font === "mono" ? "" : ""}${size}px ${font === "mono" ? "ui-monospace, Menlo, monospace" : "-apple-system, sans-serif"}`;
  ctx.fillText(text, x, y);
}

/* ---------- neural network model ---------- */
/* A tiny feedforward network: layers = [sizes], weights between consecutive layers. */
function makeNetwork(sizes, seed = 1) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s / 2147483647) * 2 - 1; };
  const layers = [];
  for (let i = 0; i < sizes.length - 1; i++) {
    const w = [];
    for (let j = 0; j < sizes[i + 1]; j++) {
      const row = [];
      for (let k = 0; k < sizes[i]; k++) row.push(rnd());
      row.push(rnd() * 0.5); // bias
      w.push(row);
    }
    layers.push(w);
  }
  return { sizes, layers };
}

function forward(net, input) {
  let a = input.slice();
  const acts = [a.slice()];
  for (const w of net.layers) {
    const next = [];
    for (const row of w) {
      let sum = row[row.length - 1];
      for (let k = 0; k < a.length; k++) sum += row[k] * a[k];
      next.push(sigmoid(sum));
    }
    a = next;
    acts.push(a.slice());
  }
  return acts;
}

/* ---------- network layout + rendering ---------- */
function layoutNet(net, w, h, pad = 40) {
  const L = net.sizes.length;
  const xs = [];
  for (let i = 0; i < L; i++) xs.push(pad + (w - 2 * pad) * (i / (L - 1)));
  const pos = [];
  for (let i = 0; i < L; i++) {
    const n = net.sizes[i];
    const col = [];
    const top = pad + 10, bot = h - pad - 10;
    for (let j = 0; j < n; j++) {
      const y = n === 1 ? (top + bot) / 2 : top + (bot - top) * (j / (n - 1));
      col.push({ x: xs[i], y });
    }
    pos.push(col);
  }
  return pos;
}

function drawNetwork(ctx, net, pos, w, h, opts = {}) {
  const { acts = null, highlight = null, pulse = null, nodeR = 9 } = opts;
  ctx.clearRect(0, 0, w, h);

  // edges
  for (let i = 0; i < net.layers.length; i++) {
    for (let j = 0; j < net.sizes[i + 1]; j++) {
      for (let k = 0; k < net.sizes[i]; k++) {
        const a = pos[i][k], b = pos[i + 1][j];
        const weight = net.layers[i][j][k];
        const alpha = clamp(Math.abs(weight) * 0.5, 0.06, 0.5);
        ctx.strokeStyle = weight >= 0
          ? `rgba(79,195,247,${alpha})`
          : `rgba(239,108,108,${alpha})`;
        ctx.lineWidth = clamp(Math.abs(weight) * 1.4, 0.5, 3);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }

  // pulse travelling along an edge (for forward-prop animation)
  if (pulse) {
    const { li, j, k, t } = pulse;
    const a = pos[li][k], b = pos[li + 1][j];
    const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
    ctx.fillStyle = C.accent;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  }

  // nodes
  for (let i = 0; i < net.sizes.length; i++) {
    for (let j = 0; j < net.sizes[i]; j++) {
      const p = pos[i][j];
      let act = acts && acts[i] ? acts[i][j] : 0.5;
      const isHl = highlight && highlight.some(([hi, hj]) => hi === i && hj === j);
      ctx.beginPath();
      ctx.arc(p.x, p.y, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = C.card;
      ctx.fill();
      ctx.lineWidth = isHl ? 2.5 : 1.5;
      ctx.strokeStyle = isHl ? C.accent : `rgba(154,167,184,${0.35 + act * 0.5})`;
      ctx.stroke();
      // activation fill
      ctx.beginPath();
      ctx.arc(p.x, p.y, nodeR - 3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,204,0,${act * 0.75})`;
      ctx.fill();
    }
  }
}