/* ===== animations.js — every canvas on the page ===== */
"use strict";

/* ---------- helpers ---------- */
function el(id) { return document.getElementById(id); }

/* ---------- scroll reveal ---------- */
const revealIO = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach(n => revealIO.observe(n));

/* ---------- nav active state ---------- */
const navLinks = [...document.querySelectorAll("nav.top .links a")];
const sections = navLinks.map(a => document.querySelector(a.getAttribute("href")));
const navIO = new IntersectionObserver((es) => {
  es.forEach(e => {
    if (e.isIntersecting) {
      const i = sections.indexOf(e.target);
      navLinks.forEach((a, j) => a.classList.toggle("active", j === i));
    }
  });
}, { rootMargin: "-40% 0px -55% 0px" });
sections.forEach(s => s && navIO.observe(s));

/* =========================================================
   HERO — ambient animated network
   ========================================================= */
function heroAnimation() {
  const canvas = el("heroCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const net = makeNetwork([4, 6, 6, 3], 7);
  let pulses = [];
  let pos = [];

  function relayout() { pos = layoutNet(net, w, h, 60); }
  relayout();
  new ResizeObserver(relayout).observe(canvas);

  function spawnPulse() {
    const li = Math.floor(Math.random() * (net.sizes.length - 1));
    const j = Math.floor(Math.random() * net.sizes[li + 1]);
    const k = Math.floor(Math.random() * net.sizes[li]);
    pulses.push({ li, j, k, t: 0, speed: 0.6 + Math.random() * 0.8 });
  }

  loop((t, dt) => {
    if (Math.random() < dt * 3) spawnPulse();
    pulses.forEach(p => p.t += dt * p.speed);
    pulses = pulses.filter(p => p.t < 1);
    ctx.clearRect(0, 0, w, h);
    drawNetwork(ctx, net, pos, w, h, { nodeR: 7 });
    for (const p of pulses) {
      const a = pos[p.li][p.k], b = pos[p.li + 1][p.j];
      const x = lerp(a.x, b.x, p.t), y = lerp(a.y, b.y, p.t);
      ctx.fillStyle = `rgba(255,204,0,${1 - p.t})`;
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  });
}

/* =========================================================
   NEURON — interactive weighted sum
   ========================================================= */
function neuronAnimation() {
  const canvas = el("neuronCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const sliders = { x1: el("nx1"), x2: el("nx2"), w1: el("nw1"), w2: el("nw2") };
  const readout = el("neuronReadout");

  function vals() {
    return {
      x1: +sliders.x1.value, x2: +sliders.x2.value,
      w1: +sliders.w1.value, w2: +sliders.w2.value,
    };
  }

  function draw() {
    const { x1, x2, w1, w2 } = vals();
    const sum = w1 * x1 + w2 * x2;
    const out = sigmoid(sum);
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.42, cy = h / 2;
    // inputs
    const inputs = [
      { label: "x₁", v: x1, y: cy - 55 },
      { label: "x₂", v: x2, y: cy + 55 },
    ];
    const weights = [w1, w2];
    inputs.forEach((inp, i) => {
      const wt = weights[i];
      // edge
      ctx.strokeStyle = wt >= 0 ? `rgba(79,195,247,0.7)` : `rgba(239,108,108,0.7)`;
      ctx.lineWidth = clamp(Math.abs(wt) * 2.2, 1, 5);
      ctx.beginPath(); ctx.moveTo(90, inp.y); ctx.lineTo(cx - 26, cy); ctx.stroke();
      // input node
      ctx.beginPath(); ctx.arc(70, inp.y, 20, 0, Math.PI * 2);
      ctx.fillStyle = C.card; ctx.fill();
      ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; ctx.stroke();
      drawText(ctx, inp.label, 70, inp.y, { color: C.ink, size: 13 });
      // weight label
      drawText(ctx, (wt >= 0 ? "+" : "") + wt.toFixed(2), (90 + cx - 26) / 2, inp.y + (i === 0 ? -14 : 14), { color: wt >= 0 ? C.blue : C.red, size: 11 });
    });

    // neuron body
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = C.card; ctx.fill();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.stroke();
    drawText(ctx, "Σ", cx, cy, { color: C.accent, size: 20 });

    // sum readout
    drawText(ctx, "sum = " + sum.toFixed(2), cx, cy + 48, { color: C.dim, size: 12 });

    // sigmoid mini-plot on the right
    const px = w * 0.68, pw = w * 0.26, ph = 150, py = cy - ph / 2;
    ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    ctx.strokeRect(px, py, pw, ph);
    // axes
    ctx.strokeStyle = "rgba(92,104,120,0.5)";
    ctx.beginPath(); ctx.moveTo(px, py + ph / 2); ctx.lineTo(px + pw, py + ph / 2); ctx.stroke();
    // sigmoid curve
    ctx.strokeStyle = C.blue; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= pw; i++) {
      const x = (i / pw) * 12 - 6; // -6..6
      const y = py + ph - sigmoid(x) * ph;
      i === 0 ? ctx.moveTo(px + i, y) : ctx.lineTo(px + i, y);
    }
    ctx.stroke();
    // current point
    const sx = px + clamp((sum + 6) / 12, 0, 1) * pw;
    const sy = py + ph - out * ph;
    ctx.strokeStyle = "rgba(255,204,0,0.4)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(px, sy); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fillStyle = C.accent; ctx.fill();
    drawText(ctx, "σ", px + pw / 2, py - 12, { color: C.dim, size: 13 });

    // output arrow
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + 26, cy); ctx.lineTo(px - 8, cy); ctx.stroke();
    drawText(ctx, out.toFixed(3), px + pw + 24, cy, { color: C.accent, size: 14 });

    readout.textContent = `${w1.toFixed(2)}·${x1.toFixed(2)} + ${w2.toFixed(2)}·${x2.toFixed(2)} = ${sum.toFixed(2)}  →  σ = ${out.toFixed(3)}`;
  }

  Object.values(sliders).forEach(s => s.addEventListener("input", draw));
  draw();
  new ResizeObserver(draw).observe(canvas);
}

/* =========================================================
   NETWORK — full network, pulse + randomise
   ========================================================= */
function networkAnimation() {
  const canvas = el("networkCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  let net = makeNetwork([3, 4, 4, 2], 3);
  let pos = [];
  let pulse = null;

  function relayout() { pos = layoutNet(net, w, h, 50); }
  relayout();
  new ResizeObserver(relayout).observe(canvas);

  function drawStatic() {
    ctx.clearRect(0, 0, w, h);
    drawNetwork(ctx, net, pos, w, h, { nodeR: 10 });
    // layer labels
    const labels = ["input", "hidden", "hidden", "output"];
    for (let i = 0; i < net.sizes.length; i++) {
      drawText(ctx, labels[i] || "layer", pos[i][0].x, h - 16, { color: C.faint, size: 11 });
    }
    if (pulse) {
      const a = pos[pulse.li][pulse.k], b = pos[pulse.li + 1][pulse.j];
      const x = lerp(a.x, b.x, pulse.t), y = lerp(a.y, b.y, pulse.t);
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  el("netPulse").addEventListener("click", () => {
    const li = Math.floor(Math.random() * (net.sizes.length - 1));
    pulse = { li, j: Math.floor(Math.random() * net.sizes[li + 1]), k: Math.floor(Math.random() * net.sizes[li]), t: 0 };
    const iv = setInterval(() => {
      pulse.t += 0.04;
      drawStatic();
      if (pulse.t >= 1) { clearInterval(iv); pulse = null; drawStatic(); }
    }, 16);
  });
  el("netRandom").addEventListener("click", () => {
    net = makeNetwork(net.sizes, Math.floor(Math.random() * 10000));
    drawStatic();
  });

  drawStatic();
  new ResizeObserver(drawStatic).observe(canvas);
}

/* =========================================================
   SIGMOID — curve with draggable point
   ========================================================= */
function sigmoidAnimation() {
  const canvas = el("sigmoidCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const slider = el("sigX");
  const readout = el("sigReadout");

  function draw() {
    const x = +slider.value;
    const y = sigmoid(x);
    ctx.clearRect(0, 0, w, h);
    const pad = 40;
    const pw = w - pad * 2, ph = h - pad * 2;
    const ox = pad, oy = pad;

    // grid
    ctx.strokeStyle = "rgba(42,51,64,0.6)"; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const gy = oy + (ph * i) / 4;
      ctx.beginPath(); ctx.moveTo(ox, gy); ctx.lineTo(ox + pw, gy); ctx.stroke();
    }
    // axes
    ctx.strokeStyle = C.faint;
    ctx.beginPath(); ctx.moveTo(ox, oy + ph); ctx.lineTo(ox + pw, oy + ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy + ph); ctx.stroke();

    // sigmoid curve
    ctx.strokeStyle = C.blue; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= pw; i++) {
      const xv = (i / pw) * 12 - 6;
      const yv = oy + ph - sigmoid(xv) * ph;
      i === 0 ? ctx.moveTo(ox + i, yv) : ctx.lineTo(ox + i, yv);
    }
    ctx.stroke();

    // current point
    const sx = ox + ((x + 6) / 12) * pw;
    const sy = oy + ph - y * ph;
    ctx.strokeStyle = "rgba(255,204,0,0.35)"; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(ox, sy); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, oy + ph); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fillStyle = C.accent; ctx.fill();

    drawText(ctx, "x", ox + pw, oy + ph + 16, { color: C.faint, size: 12 });
    drawText(ctx, "σ(x)", ox - 20, oy + ph / 2, { color: C.faint, size: 12 });
    readout.textContent = `σ(${x.toFixed(2)}) = ${y.toFixed(3)}`;
  }

  slider.addEventListener("input", draw);
  draw();
  new ResizeObserver(draw).observe(canvas);
}

/* =========================================================
   FORWARD — animated forward pass
   ========================================================= */
function forwardAnimation() {
  const canvas = el("forwardCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const net = makeNetwork([3, 4, 2], 11);
  let pos = [];
  let acts = null;
  let animating = false;

  function relayout() { pos = layoutNet(net, w, h, 50); }
  relayout();
  new ResizeObserver(relayout).observe(canvas);

  function draw() {
    ctx.clearRect(0, 0, w, h);
    drawNetwork(ctx, net, pos, w, h, { acts, nodeR: 10 });
    const labels = ["input", "hidden", "output"];
    for (let i = 0; i < net.sizes.length; i++) drawText(ctx, labels[i], pos[i][0].x, h - 16, { color: C.faint, size: 11 });
  }

  el("fwdRun").addEventListener("click", () => {
    if (animating) return;
    animating = true;
    const input = net.sizes[0] ? Array.from({ length: net.sizes[0] }, () => Math.random()) : [];
    const result = forward(net, input);
    let layer = 0;
    const iv = setInterval(() => {
      acts = result.slice(0, layer + 1);
      draw();
      layer++;
      if (layer >= result.length) {
        clearInterval(iv);
        animating = false;
        const out = result[result.length - 1];
        el("fwdReadout").textContent = "output: [" + out.map(v => v.toFixed(2)).join(", ") + "]";
      }
    }, 450);
  });
  el("fwdReset").addEventListener("click", () => { acts = null; el("fwdReadout").textContent = "watch the signal propagate layer by layer"; draw(); });

  draw();
  new ResizeObserver(draw).observe(canvas);
}

/* =========================================================
   LOSS — MSE-style curve vs prediction
   ========================================================= */
function lossAnimation() {
  const canvas = el("lossCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const slider = el("lossPred");
  const readout = el("lossReadout");
  const target = 1;

  function draw() {
    const p = +slider.value;
    const loss = (p - target) ** 2;
    ctx.clearRect(0, 0, w, h);
    const pad = 40, pw = w - pad * 2, ph = h - pad * 2;
    const ox = pad, oy = pad;
    // axes
    ctx.strokeStyle = C.faint;
    ctx.beginPath(); ctx.moveTo(ox, oy + ph); ctx.lineTo(ox + pw, oy + ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy + ph); ctx.stroke();
    // curve (p^2 scaled)
    ctx.strokeStyle = C.red; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= pw; i++) {
      const pv = i / pw;
      const lv = (pv - target) ** 2;
      const y = oy + ph - lv * ph * 2.2;
      i === 0 ? ctx.moveTo(ox + i, y) : ctx.lineTo(ox + i, y);
    }
    ctx.stroke();
    // current point
    const sx = ox + p * pw;
    const sy = oy + ph - loss * ph * 2.2;
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fillStyle = C.accent; ctx.fill();
    ctx.strokeStyle = "rgba(255,204,0,0.35)"; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(ox, sy); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.setLineDash([]);
    drawText(ctx, "prediction", ox + pw / 2, oy + ph + 18, { color: C.faint, size: 12 });
    drawText(ctx, "loss", ox - 22, oy + ph / 2, { color: C.faint, size: 12 });
    readout.textContent = `prediction ${p.toFixed(2)} → loss ${loss.toFixed(3)}`;
  }
  slider.addEventListener("input", draw);
  draw();
  new ResizeObserver(draw).observe(canvas);
}

/* =========================================================
   GRADIENT DESCENT — ball rolling down a parabola
   ========================================================= */
function gradientAnimation() {
  const canvas = el("gradCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const runBtn = el("gradRun");
  const lrSlider = el("gradLR");
  let wVal = -2.2;      // current weight position (mapped to x-axis)
  let running = false;
  const minW = 0.6;      // the minimum of our loss parabola

  function lossFn(x) { return (x - minW) ** 2 * 0.5; }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const pad = 30;
    // draw loss parabola across width
    ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= w; i++) {
      const x = (i / w) * 6 - 3; // -3..3
      const y = h - pad - lossFn(x) * (h - pad * 2) * 0.9;
      i === 0 ? ctx.moveTo(i, y) : ctx.lineTo(i, y);
    }
    ctx.stroke();
    // fill under
    ctx.lineTo(w, h - pad); ctx.lineTo(0, h - pad); ctx.closePath();
    ctx.fillStyle = "rgba(79,195,247,0.06)"; ctx.fill();

    // ball
    const bx = ((wVal + 3) / 6) * w;
    const by = h - pad - lossFn(wVal) * (h - pad * 2) * 0.9;
    ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fillStyle = C.accent; ctx.fill();
    ctx.strokeStyle = "#14100a"; ctx.lineWidth = 2; ctx.stroke();

    // gradient arrow
    const grad = (wVal - minW);
    if (Math.abs(grad) > 0.02) {
      ctx.strokeStyle = C.red; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - grad * 30, by); ctx.stroke();
      // arrowhead
      const dir = -Math.sign(grad);
      ctx.beginPath();
      ctx.moveTo(bx - grad * 30, by);
      ctx.lineTo(bx - grad * 30 + dir * 8, by - 5);
      ctx.moveTo(bx - grad * 30, by);
      ctx.lineTo(bx - grad * 30 + dir * 8, by + 5);
      ctx.stroke();
    }
    drawText(ctx, "weight w", bx, by + 24, { color: C.dim, size: 11 });
    drawText(ctx, "loss", 16, 20, { color: C.faint, size: 12, align: "left" });
  }

  runBtn.addEventListener("click", () => {
    if (running) { running = false; runBtn.textContent = "▶ Start descent"; return; }
    running = true; runBtn.textContent = "⏸ Pause";
    const iv = setInterval(() => {
      if (!running) { clearInterval(iv); return; }
      const lr = +lrSlider.value;
      const grad = (wVal - minW);
      wVal -= lr * grad * 0.3;
      draw();
      if (Math.abs(wVal - minW) < 0.01) { running = false; runBtn.textContent = "▶ Start descent"; clearInterval(iv); }
    }, 30);
  });

  draw();
  new ResizeObserver(draw).observe(canvas);
}

/* =========================================================
   BACKPROP — error flowing backwards
   ========================================================= */
function backpropAnimation() {
  const canvas = el("backpropCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const net = makeNetwork([3, 4, 2], 5);
  let pos = [];
  let running = false;

  function relayout() { pos = layoutNet(net, w, h, 50); }
  relayout();
  new ResizeObserver(relayout).observe(canvas);

  function draw(hlLayer = -1) {
    ctx.clearRect(0, 0, w, h);
    drawNetwork(ctx, net, pos, w, h, { nodeR: 10 });
    const labels = ["input", "hidden", "output"];
    for (let i = 0; i < net.sizes.length; i++) drawText(ctx, labels[i], pos[i][0].x, h - 16, { color: C.faint, size: 11 });
    // highlight the layer being backpropped
    if (hlLayer >= 0 && hlLayer < pos.length) {
      ctx.strokeStyle = C.red; ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      const x = pos[hlLayer][0].x;
      ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, h - 30); ctx.stroke();
      ctx.setLineDash([]);
      drawText(ctx, "∂L/∂w", x, 14, { color: C.red, size: 11 });
    }
  }

  el("bpRun").addEventListener("click", () => {
    if (running) return;
    running = true;
    let layer = net.sizes.length - 1; // start at output
    const iv = setInterval(() => {
      draw(layer);
      layer--;
      if (layer < 0) { clearInterval(iv); running = false; setTimeout(() => draw(-1), 600); }
    }, 500);
  });

  draw();
  new ResizeObserver(draw).observe(canvas);
}

/* =========================================================
   TRAIN — simplified live training sim
   ========================================================= */
function trainAnimation() {
  const canvas = el("trainCanvas");
  const { ctx, w, h } = setupCanvas(canvas, null);
  const readout = el("trainReadout");
  let running = false;
  let step = 0;
  const history = [];

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const pad = 40, pw = w - pad * 2, ph = h - pad * 2;
    const ox = pad, oy = pad;
    // axes
    ctx.strokeStyle = C.faint;
    ctx.beginPath(); ctx.moveTo(ox, oy + ph); ctx.lineTo(ox + pw, oy + ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy + ph); ctx.stroke();
    // loss curve
    if (history.length > 1) {
      ctx.strokeStyle = C.green; ctx.lineWidth = 2;
      ctx.beginPath();
      const n = history.length;
      for (let i = 0; i < n; i++) {
        const x = ox + (i / (n - 1)) * pw;
        const y = oy + ph - clamp(history[i], 0, 1) * ph;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    drawText(ctx, "loss", ox - 20, oy + ph / 2, { color: C.faint, size: 12 });
    drawText(ctx, "training steps →", ox + pw / 2, oy + ph + 18, { color: C.faint, size: 11 });
  }

  function tick() {
    step++;
    // synthetic decreasing loss with noise
    const loss = 0.9 * Math.exp(-step / 40) + 0.05 + (Math.random() - 0.5) * 0.04;
    history.push(clamp(loss, 0, 1));
    if (history.length > 200) history.shift();
    readout.textContent = `step ${step} · loss ${loss.toFixed(3)}`;
    draw();
  }

  el("trainRun").addEventListener("click", () => {
    if (running) { running = false; el("trainRun").textContent = "▶ Train"; return; }
    running = true; el("trainRun").textContent = "⏸ Pause";
    const iv = setInterval(() => { if (running) tick(); else clearInterval(iv); }, 60);
  });
  el("trainStep").addEventListener("click", () => { if (!running) tick(); });
  el("trainReset").addEventListener("click", () => { step = 0; history.length = 0; running = false; el("trainRun").textContent = "▶ Train"; readout.textContent = "epoch 0 · loss –"; draw(); });

  draw();
  new ResizeObserver(draw).observe(canvas);
}

/* ---------- boot ---------- */
window.addEventListener("DOMContentLoaded", () => {
  heroAnimation();
  neuronAnimation();
  networkAnimation();
  sigmoidAnimation();
  forwardAnimation();
  lossAnimation();
  gradientAnimation();
  backpropAnimation();
  trainAnimation();
});
