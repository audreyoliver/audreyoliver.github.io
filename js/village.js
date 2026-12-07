/*
 * Village engine: draws the map, moves the walker, runs the toy dengue model.
 * Content lives in js/content.js; you shouldn't need to edit this file to
 * change what the site says.
 */
(() => {
  "use strict";

  const SITE = window.SITE;
  const NS = "http://www.w3.org/2000/svg";
  const W = 1200, H = 800;

  // ---------- Layout ----------
  const PLAZA = { x: 600, y: 410 };
  const PLAZA_R = 40;                       // radius of the walking ring in the square
  const PLAZA_STAND = { x: PLAZA.x, y: PLAZA.y + PLAZA_R };
  const SLOTS = [
    { x: 235, y: 210 }, { x: 600, y: 140 }, { x: 965, y: 210 },
    { x: 965, y: 605 }, { x: 600, y: 665 }, { x: 235, y: 605 },
  ];
  const LAND_RX = 165, LAND_RY = 118;
  const RING_RX = 104, RING_RY = 66;
  const PONDS = [{ x: 62, y: 410, rx: 46, ry: 30 }, { x: 1138, y: 410, rx: 46, ry: 30 }];
  const WALK_SPEED = 190; // px per second

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const COLORS = { S: "#f4f1de", E: "#f4a261", I: "#e63946", R: "#4f86c6" };
  const STATE_NAMES = { S: "Susceptible", E: "Exposed", I: "Infectious", R: "Recovered" };
  const WALLS = ["#fff4e0", "#fde2e4", "#e2ece9", "#fff1c1", "#e8e1f5", "#dff0ff", "#f9e0c7"];
  const SKIN = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];

  // ---------- Helpers ----------
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const srand = mulberry32(20261204);        // seeded: same layout every load
  const rr = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const stripTags = (s) => String(s == null ? "" : s).replace(/<[^>]*>/g, "");

  // ---------- SVG scaffolding ----------
  const svg = document.getElementById("map");
  const defs = el("defs", null, svg);
  const tufts = el("pattern", { id: "tufts", width: 70, height: 70, patternUnits: "userSpaceOnUse" }, defs);
  [[10, 14], [44, 30], [24, 54], [60, 62]].forEach(([x, y]) =>
    el("path", {
      d: `M${x - 3},${y} l3,-6 l3,6 M${x + 5},${y} l2,-4 l2,4`,
      stroke: "#86b86d", "stroke-width": 1.4, fill: "none", "stroke-linecap": "round", opacity: 0.7,
    }, tufts));
  const glow = el("radialGradient", { id: "glow" }, defs);
  el("stop", { offset: "0%", "stop-color": "#fff6a8", "stop-opacity": 0.95 }, glow);
  el("stop", { offset: "100%", "stop-color": "#fff6a8", "stop-opacity": 0 }, glow);

  const layer = {};
  ["ground", "roads", "decor", "buildings", "actors", "walker", "fx", "clouds", "ui"].forEach((n) => {
    layer[n] = el("g", { class: "layer-" + n }, svg);
  });
  ["actors", "walker", "fx", "clouds", "ui"].forEach((n) => layer[n].setAttribute("pointer-events", "none"));

  // grass (oversized so letterboxed edges are still grass)
  el("rect", { x: -1500, y: -1500, width: W + 3000, height: H + 3000, fill: "#a8d58f" }, layer.ground);
  el("rect", { x: -1500, y: -1500, width: W + 3000, height: H + 3000, fill: "url(#tufts)" }, layer.ground);

  // ---------- Build lands, roads, houses ----------
  const lands = SITE.lands.slice(0, SLOTS.length).map((data, i) => {
    const hub = { ...SLOTS[i] };
    const toPlaza = Math.atan2(PLAZA.y - hub.y, PLAZA.x - hub.x);
    const fromPlaza = toPlaza + Math.PI;
    const start = { x: PLAZA.x + Math.cos(fromPlaza) * PLAZA_R, y: PLAZA.y + Math.sin(fromPlaza) * PLAZA_R };
    const len = dist(start, hub);
    const bend = (i % 2 ? 1 : -1) * len * 0.14;
    const ctrl = {
      x: (start.x + hub.x) / 2 + Math.cos(toPlaza + Math.PI / 2) * bend,
      y: (start.y + hub.y) / 2 + Math.sin(toPlaza + Math.PI / 2) * bend,
    };
    const road = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24, u = 1 - t;
      road.push({
        x: u * u * start.x + 2 * u * t * ctrl.x + t * t * hub.x,
        y: u * u * start.y + 2 * u * t * ctrl.y + t * t * hub.y,
      });
    }
    const n = Math.max(1, data.items.length);
    const gap = 1.9; // radians left open where the road comes in
    const step = (Math.PI * 2 - gap) / n;
    const houses = data.items.map((item, j) => {
      const a = toPlaza + gap / 2 + (j + 0.5) * step;
      const extra = Math.max(0, n - 4); // spread out lands with many houses
      const pos = { x: hub.x + Math.cos(a) * (RING_RX + extra * 11), y: hub.y + Math.sin(a) * (RING_RY + extra * 6) + 18 };
      const ux = hub.x - pos.x, uy = hub.y - pos.y, ul = Math.hypot(ux, uy) || 1;
      // stand in front of the house, or above the roof if the hub is above it
      const off = 22 + (uy < 0 ? 50 * (-uy / ul) : 0);
      const stand = { x: pos.x + (ux / ul) * off, y: pos.y + (uy / ul) * off };
      return { j, data: item, a, pos, stand, g: null };
    });
    // where the walker stops for the land itself: just below the signpost so she doesn't cover it
    const stand = { x: hub.x, y: hub.y + 34 };
    return { i, data, hub, stand, toPlaza, start, road, houses, step, sign: null };
  });

  // land ground blobs
  lands.forEach((land) => {
    const pts = [];
    const p1 = srand() * 6, p2 = srand() * 6;
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      const wob = 1 + 0.05 * Math.sin(3 * a + p1) + 0.035 * Math.sin(5 * a + p2);
      pts.push(`${(land.hub.x + Math.cos(a) * LAND_RX * wob).toFixed(1)},${(land.hub.y + 8 + Math.sin(a) * LAND_RY * wob).toFixed(1)}`);
    }
    const g = el("g", { class: "land-ground" }, layer.ground);
    el("polygon", { points: pts.join(" "), fill: "rgba(0,0,0,.08)", transform: "translate(0,5)" }, g);
    el("polygon", {
      points: pts.join(" "), fill: land.data.color, stroke: "rgba(60,50,40,.25)",
      "stroke-width": 3, "stroke-linejoin": "round",
    }, g);
    g.addEventListener("click", () => navigate({ type: "land", L: land.i }));
  });

  // roads
  const roadPath = (pts) => "M" + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L");
  lands.forEach((land) => {
    const d = roadPath(land.road);
    el("path", { d, fill: "none", stroke: "#cfb27c", "stroke-width": 26, "stroke-linecap": "round", "stroke-linejoin": "round" }, layer.roads);
    el("path", { d, fill: "none", stroke: "#ecd9a8", "stroke-width": 19, "stroke-linecap": "round", "stroke-linejoin": "round" }, layer.roads);
    el("path", { d, fill: "none", stroke: "#f7ead0", "stroke-width": 2, "stroke-dasharray": "2 14", "stroke-linecap": "round" }, layer.roads);
    land.houses.forEach((h) => {
      const dd = `M${land.hub.x},${land.hub.y} L${h.stand.x.toFixed(1)},${h.stand.y.toFixed(1)}`;
      el("path", { d: dd, fill: "none", stroke: "#cfb27c", "stroke-width": 12, "stroke-linecap": "round" }, layer.roads);
      el("path", { d: dd, fill: "none", stroke: "#ecd9a8", "stroke-width": 7, "stroke-linecap": "round" }, layer.roads);
    });
  });

  // plaza
  const plaza = el("g", { class: "plaza", tabindex: 0, role: "button", "aria-label": "Village square: close panels and return to the start" }, layer.roads);
  el("circle", { cx: PLAZA.x, cy: PLAZA.y + 4, r: 60, fill: "rgba(0,0,0,.08)" }, plaza);
  el("circle", { class: "plaza-stone", cx: PLAZA.x, cy: PLAZA.y, r: 58, fill: "#ecdcb6", stroke: "#c9b183", "stroke-width": 3 }, plaza);
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    el("circle", { cx: PLAZA.x + Math.cos(a) * 48, cy: PLAZA.y + Math.sin(a) * 48, r: 2.2, fill: "#d6c294" }, plaza);
  }
  el("circle", { cx: PLAZA.x, cy: PLAZA.y, r: 17, fill: "#9fd3e6", stroke: "#8a9aa3", "stroke-width": 5 }, plaza);
  const fountainJet = el("circle", { cx: PLAZA.x, cy: PLAZA.y, r: 5, fill: "#e8f7fc" }, plaza);
  plaza.addEventListener("click", () => navigate({ type: "plaza" }));
  addKeyActivate(plaza);

  // ponds (breeding sites)
  PONDS.forEach((p) => {
    el("ellipse", { cx: p.x, cy: p.y + 3, rx: p.rx + 4, ry: p.ry + 4, fill: "#8fbf75" }, layer.decor);
    el("ellipse", { cx: p.x, cy: p.y, rx: p.rx, ry: p.ry, fill: "#7cc3dd", stroke: "#5ea4bf", "stroke-width": 3 }, layer.decor);
    el("ellipse", { cx: p.x - 12, cy: p.y - 8, rx: 12, ry: 4, fill: "rgba(255,255,255,.45)" }, layer.decor);
  });

  // water containers near houses (also breeding sites)
  const breeding = PONDS.map((p) => ({ x: p.x, y: p.y }));
  lands.forEach((land) => {
    land.houses.slice(0, 2).forEach((h) => {
      const a = h.a + land.step / 2;
      const p = { x: land.hub.x + Math.cos(a) * RING_RX * 1.32, y: land.hub.y + Math.sin(a) * RING_RY * 1.32 + 14 };
      const g = el("g", { transform: `translate(${p.x.toFixed(1)},${p.y.toFixed(1)})` }, layer.decor);
      el("ellipse", { cx: 0, cy: 6, rx: 8, ry: 3, fill: "rgba(0,0,0,.15)" }, g);
      el("path", { d: "M-6,-3 L-5,6 L5,6 L6,-3 Z", fill: "#8d99ae", stroke: "#4a5568", "stroke-width": 1 }, g);
      el("ellipse", { cx: 0, cy: -3, rx: 6, ry: 2.4, fill: "#6fb7d6", stroke: "#4a5568", "stroke-width": 1 }, g);
      breeding.push(p);
    });
  });

  // trees and flowers
  function isFree(p, margin) {
    if (p.x < 15 || p.x > W - 15 || p.y < 20 || p.y > H - 5) return false;
    for (const land of lands) {
      const dx = (p.x - land.hub.x) / (LAND_RX + margin), dy = (p.y - land.hub.y - 8) / (LAND_RY + margin);
      if (dx * dx + dy * dy < 1) return false;
      for (const q of land.road) if (dist(p, q) < 16 + margin) return false;
    }
    if (dist(p, PLAZA) < 66 + margin) return false;
    for (const pd of PONDS) if (dist(p, pd) < pd.rx + 8 + margin) return false;
    return true;
  }
  const trees = [];
  for (let tries = 0; tries < 900 && trees.length < 60; tries++) {
    const p = { x: srand() * W, y: srand() * H };
    if (isFree(p, 8) && trees.every((t) => dist(t, p) > 30)) trees.push(p);
  }
  trees.sort((a, b) => a.y - b.y).forEach((t) => {
    const s = 0.8 + srand() * 0.5;
    const g = el("g", { transform: `translate(${t.x.toFixed(1)},${t.y.toFixed(1)}) scale(${s.toFixed(2)})` }, layer.decor);
    el("ellipse", { cx: 0, cy: 0, rx: 11, ry: 3.5, fill: "rgba(0,0,0,.16)" }, g);
    el("rect", { x: -2.2, y: -11, width: 4.4, height: 11, rx: 1.5, fill: "#8b5e3c" }, g);
    const shade = pick(["#5a9e4b", "#4f8f42", "#67ad55"]);
    el("circle", { cx: -6, cy: -14, r: 7.5, fill: shade }, g);
    el("circle", { cx: 6, cy: -14, r: 7.5, fill: shade }, g);
    el("circle", { cx: 0, cy: -21, r: 9.5, fill: shade }, g);
    el("circle", { cx: -3, cy: -24, r: 3, fill: "rgba(255,255,255,.22)" }, g);
  });
  for (let k = 0, placed = 0; k < 600 && placed < 70; k++) {
    const p = { x: srand() * W, y: srand() * H };
    if (!isFree(p, 0)) continue;
    placed++;
    el("circle", { cx: p.x, cy: p.y, r: 2.2, fill: pick(["#fff", "#ffd6e0", "#ffe66d", "#cdb4db"]) }, layer.decor);
  }

  // houses (sorted top-to-bottom so nearer houses overlap farther ones)
  const allHouses = [];
  lands.forEach((land) => land.houses.forEach((h) => allHouses.push({ land, h })));
  allHouses.sort((a, b) => a.h.pos.y - b.h.pos.y).forEach(({ land, h }) => drawHouse(land, h));

  function drawHouse(land, h) {
    const g = el("g", {
      class: "house", tabindex: 0, role: "button",
      transform: `translate(${h.pos.x.toFixed(1)},${h.pos.y.toFixed(1)})`,
      "aria-label": `${stripTags(h.data.title)} (${land.data.name})`,
    }, layer.buildings);
    const w = 38 + Math.round(srand() * 8), hh = 25 + Math.round(srand() * 6);
    const wall = WALLS[(land.i * 3 + h.j) % WALLS.length];
    el("ellipse", { class: "house-glow", cx: 0, cy: -hh / 2, rx: w + 6, ry: hh + 14, fill: "url(#glow)" }, g);
    el("ellipse", { cx: 0, cy: 1, rx: w / 2 + 7, ry: 5, fill: "rgba(0,0,0,.18)" }, g);
    const inner = el("g", { class: "house-inner" }, g);
    if (srand() > 0.4) el("rect", { x: w / 4, y: -hh - 18, width: 6, height: 12, fill: "#8a5a44", stroke: "#5b4636", "stroke-width": 1.2 }, inner);
    el("rect", { x: -w / 2, y: -hh, width: w, height: hh, rx: 2, fill: wall, stroke: "#5b4636", "stroke-width": 1.5 }, inner);
    el("polygon", {
      points: `${-w / 2 - 6},${-hh + 2} 0,${-hh - 20} ${w / 2 + 6},${-hh + 2}`,
      fill: land.data.roof, stroke: "#5b4636", "stroke-width": 1.5, "stroke-linejoin": "round",
    }, inner);
    el("rect", { x: -5, y: -13, width: 10, height: 13, rx: 1.5, fill: "#7a4b2a" }, inner);
    el("circle", { cx: 2.5, cy: -6, r: 0.9, fill: "#f2d16b" }, inner);
    el("rect", { x: -w / 2 + 5, y: -hh + 6, width: 8, height: 8, fill: "#cfeaff", stroke: "#5b4636", "stroke-width": 1.2 }, inner);
    el("rect", { x: w / 2 - 13, y: -hh + 6, width: 8, height: 8, fill: "#cfeaff", stroke: "#5b4636", "stroke-width": 1.2 }, inner);
    if (h.data.icon) {
      const t = el("text", { class: "house-icon", x: 0, y: -hh - 24, "text-anchor": "middle" }, inner);
      t.textContent = h.data.icon;
    }
    h.g = g;
    h.top = -hh - 44;
    const node = { type: "house", L: land.i, j: h.j };
    g.addEventListener("click", (e) => { e.stopPropagation(); navigate(node); });
    g.addEventListener("mouseenter", () => showTip(stripTags(h.data.title), h.pos.x, h.pos.y + h.top));
    g.addEventListener("mouseleave", hideTip);
    g.addEventListener("focus", () => showTip(stripTags(h.data.title), h.pos.x, h.pos.y + h.top));
    g.addEventListener("blur", hideTip);
    addKeyActivate(g);
  }

  // signposts at each land's hub
  const signTexts = [];
  lands.forEach((land) => {
    const g = el("g", { class: "sign", tabindex: 0, role: "button", "aria-label": `${land.data.name} section` }, layer.buildings);
    const { x, y } = land.hub;
    el("rect", { x: x - 2, y: y - 30, width: 4, height: 30, fill: "#6d4c33" }, g);
    const board = el("rect", { class: "sign-board", x: x - 50, y: y - 50, width: 100, height: 26, rx: 7 }, g);
    const txt = el("text", { class: "sign-text", x, y: y - 32, "text-anchor": "middle" }, g);
    txt.textContent = `${land.data.emoji || ""} ${land.data.name}`.trim();
    signTexts.push({ board, txt, x });
    land.sign = g;
    g.addEventListener("click", (e) => { e.stopPropagation(); navigate({ type: "land", L: land.i }); });
    addKeyActivate(g);
  });
  function sizeSigns() {
    signTexts.forEach(({ board, txt, x }) => {
      let w = 100;
      try { w = txt.getComputedTextLength() + 26; } catch (_) { /* not rendered yet */ }
      board.setAttribute("x", x - w / 2);
      board.setAttribute("width", w);
    });
  }
  sizeSigns();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeSigns);

  function addKeyActivate(g) {
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); g.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
    });
  }

  // ---------- Tooltip & speech bubble ----------
  const tip = el("g", { visibility: "hidden" }, layer.ui);
  const tipBg = el("rect", { class: "tip-bg", rx: 8, height: 24 }, tip);
  const tipText = el("text", { class: "tip-text", "text-anchor": "middle", y: 16 }, tip);
  function showTip(text, x, y) {
    tipText.textContent = text.length > 58 ? text.slice(0, 55).trimEnd() + "…" : text;
    let w = text.length * 7 + 20;
    try { w = tipText.getComputedTextLength() + 20; } catch (_) {}
    tipBg.setAttribute("x", -w / 2); tipBg.setAttribute("width", w);
    const cx = Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, x));
    tip.setAttribute("transform", `translate(${cx.toFixed(1)},${(y - 26).toFixed(1)})`);
    tip.setAttribute("visibility", "visible");
  }
  function hideTip() { tip.setAttribute("visibility", "hidden"); }

  // ---------- The walker (you!) ----------
  const walkerG = el("g", null, layer.walker);
  el("ellipse", { cx: 0, cy: 0, rx: 9, ry: 3, fill: "rgba(0,0,0,.25)" }, walkerG);
  const walkerFlip = el("g", null, walkerG);
  const walkerBob = el("g", null, walkerFlip);
  const legL = el("line", { x1: -2.5, y1: -9, x2: -2.5, y2: -0.5, stroke: "#2d3a4a", "stroke-width": 2.6, "stroke-linecap": "round" }, walkerBob);
  const legR = el("line", { x1: 2.5, y1: -9, x2: 2.5, y2: -0.5, stroke: "#2d3a4a", "stroke-width": 2.6, "stroke-linecap": "round" }, walkerBob);
  el("path", { d: "M-7,-8 L-6,-20 Q0,-23 6,-20 L7,-8 Z", fill: "#ffffff", stroke: "#5c5c66", "stroke-width": 1.2 }, walkerBob); // lab coat
  el("path", { d: "M0,-21 L0,-9", stroke: "#c9c9d1", "stroke-width": 1 }, walkerBob);
  el("rect", { x: 2, y: -18, width: 3, height: 3, fill: "#e76f51" }, walkerBob); // pocket pen
  // long hair falling behind the head, past the shoulders
  el("path", { d: "M-7,-27 Q-8.5,-35.5 0,-35 Q8.5,-35.5 7,-27 L8,-15.5 Q5,-14 3.5,-17 L-3.5,-17 Q-5,-14 -8,-15.5 Z", fill: "#5a3825" }, walkerBob);
  el("circle", { cx: 0, cy: -26.5, r: 6, fill: "#e0ac69", stroke: "#5c4033", "stroke-width": 0.8 }, walkerBob);
  el("path", { d: "M-6.4,-25.5 Q-6.5,-34 0,-33.8 Q6.5,-34 6.4,-25.5 Q4.5,-30.5 0.5,-30.2 Q-3.5,-30 -6.4,-25.5 Z", fill: "#5a3825" }, walkerBob); // bangs
  el("circle", { cx: 5.2, cy: -31, r: 1.8, fill: "#e76f51", stroke: "#a63d2a", "stroke-width": 0.5 }, walkerBob); // hair clip
  el("circle", { cx: -3.6, cy: -24, r: 1.1, fill: "#f4a3a3", opacity: 0.7 }, walkerBob); // cheeks
  el("circle", { cx: 3.6, cy: -24, r: 1.1, fill: "#f4a3a3", opacity: 0.7 }, walkerBob);
  el("circle", { cx: 2.4, cy: -26.5, r: 1.8, fill: "none", stroke: "#2d2a32", "stroke-width": 0.8 }, walkerBob);
  el("circle", { cx: -2.4, cy: -26.5, r: 1.8, fill: "none", stroke: "#2d2a32", "stroke-width": 0.8 }, walkerBob);

  const walker = {
    x: PLAZA_STAND.x, y: PLAZA_STAND.y, facing: 1,
    node: { type: "plaza" }, path: [], target: null, moving: false, phase: 0,
  };

  // Route building: every route goes node → (plaza ring) → node, along roads.
  const nodeKey = (n) => n.type === "plaza" ? "plaza" : n.type === "land" ? `L${n.L}` : `H${n.L}.${n.j}`;
  function nodePoint(n) {
    if (n.type === "plaza") return PLAZA_STAND;
    const land = lands[n.L];
    return n.type === "land" ? land.stand : land.houses[n.j].stand;
  }
  function pathToPlaza(n) {
    if (n.type === "plaza") return [{ ...PLAZA_STAND, node: n }];
    const land = lands[n.L];
    const pts = land.road.slice().reverse().map((p) => ({ x: p.x, y: p.y }));
    pts[0].node = { type: "land", L: n.L };
    pts[pts.length - 1].node = { type: "plaza" };
    if (n.type === "house") pts.unshift({ ...land.houses[n.j].stand, node: n });
    else pts.unshift({ ...land.stand, node: n });
    return pts;
  }
  function plazaArc(p, q) {
    const a1 = Math.atan2(p.y - PLAZA.y, p.x - PLAZA.x);
    const a2 = Math.atan2(q.y - PLAZA.y, q.x - PLAZA.x);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const steps = Math.ceil(Math.abs(d) / 0.2);
    const out = [];
    for (let k = 1; k < steps; k++) {
      const a = a1 + (d * k) / steps;
      out.push({ x: PLAZA.x + Math.cos(a) * PLAZA_R, y: PLAZA.y + Math.sin(a) * PLAZA_R });
    }
    return out;
  }
  function route(a, b) {
    if (a.type !== "plaza" && b.type !== "plaza" && a.L === b.L) {
      const land = lands[a.L];
      const hubPt = { ...land.hub, node: { type: "land", L: a.L } };
      const out = [];
      if (a.type === "house") out.push({ ...land.houses[a.j].stand, node: a });
      else out.push({ ...land.stand, node: a });
      out.push(hubPt);
      if (b.type === "house") out.push({ ...land.houses[b.j].stand, node: b });
      else out.push({ ...land.stand, node: b });
      return out;
    }
    const p1 = pathToPlaza(a);
    const p2 = pathToPlaza(b).reverse();
    return p1.concat(plazaArc(p1[p1.length - 1], p2[0]), p2);
  }

  function goTo(node, instant) {
    endTour();
    hideTip();
    closePanel();
    setActive(null);
    const here = !walker.moving && nodeKey(walker.node) === nodeKey(node);
    if (instant || reduceMotion || here) {
      const p = nodePoint(node);
      walker.x = p.x; walker.y = p.y;
      walker.path = []; walker.target = null; walker.moving = false;
      arrive(node);
      return;
    }
    const r = route(walker.node, node);
    let best = 0, bd = Infinity;
    r.forEach((p, k) => { const d = dist(p, walker); if (d < bd) { bd = d; best = k; } });
    walker.path = r.slice(best);
    walker.target = node;
    walker.moving = true;
  }

  function stepWalker(dt) {
    if (!walker.path.length) return;
    let move = WALK_SPEED * dt;
    while (move > 0 && walker.path.length) {
      const p = walker.path[0];
      const dx = p.x - walker.x, dy = p.y - walker.y, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.3) walker.facing = dx > 0 ? 1 : -1;
      if (d <= move) {
        walker.x = p.x; walker.y = p.y; move -= d;
        if (p.node) walker.node = p.node;
        walker.path.shift();
      } else {
        walker.x += (dx / d) * move; walker.y += (dy / d) * move; move = 0;
      }
    }
    if (!walker.path.length) {
      walker.moving = false;
      if (walker.target) { const t = walker.target; walker.target = null; arrive(t); }
    }
  }

  function renderWalker(dt) {
    if (walker.moving) walker.phase += dt * 14;
    const s = walker.moving ? Math.sin(walker.phase) : 0;
    legL.setAttribute("x2", (-2.5 + s * 3).toFixed(2));
    legR.setAttribute("x2", (2.5 - s * 3).toFixed(2));
    walkerBob.setAttribute("transform", `translate(0,${(-Math.abs(s) * 1.6).toFixed(2)})`);
    walkerFlip.setAttribute("transform", `scale(${walker.facing},1)`);
    walkerG.setAttribute("transform", `translate(${walker.x.toFixed(1)},${walker.y.toFixed(1)}) scale(1.55)`);
  }

  // ---------- Panel ----------
  const panel = document.getElementById("panel");
  const panelBody = document.getElementById("panel-body");
  document.getElementById("panel-close").addEventListener("click", () => closePanel(true));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (tour.active) { endTour(); return; }
    closePanel(true);
  });

  function itemDetailHTML(item) {
    const tags = (item.tags || []).length ? `<ul class="tags">${item.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "";
    const links = (item.links || []).length
      ? `<div class="links">${item.links.map((l) => `<a href="${esc(l.url)}"${/^https?:|\.pdf$/i.test(l.url) ? ' target="_blank" rel="noopener"' : ""}>${esc(l.label)}</a>`).join("")}</div>`
      : "";
    return `${item.subtitle ? `<p class="subtitle">${item.subtitle}</p>` : ""}${tags}<div class="item-body">${item.body || ""}</div>${links}`;
  }

  function arrive(node) {
    walker.node = node;
    if (node.type === "plaza") { setNavCurrent(-1); return; }
    const land = lands[node.L];
    setNavCurrent(node.L);
    if (node.type === "land") {
      setActive(land.sign);
      panelBody.innerHTML = `
        <span class="kicker">Section</span>
        <h2 tabindex="-1">${esc(land.data.name)}</h2>
        <p>${land.data.blurb || ""}</p>
        <ul class="item-list">
          ${land.houses.map((h) => `
            <li><button class="item-btn" data-j="${h.j}">

              <span><span class="ib-title">${esc(stripTags(h.data.title))}</span>
              ${h.data.subtitle ? `<span class="ib-sub">${h.data.subtitle}</span>` : ""}</span>
            </button></li>`).join("")}
        </ul>`;
      panelBody.querySelectorAll(".item-btn").forEach((b) =>
        b.addEventListener("click", () => navigate({ type: "house", L: node.L, j: +b.dataset.j })));
    } else {
      const h = land.houses[node.j];
      setActive(h.g);
      panelBody.innerHTML = `
        <button class="kicker" id="back-to-land">← ${esc(land.data.name)}</button>
        ${h.data.icon ? `<div class="panel-icon" aria-hidden="true">${esc(h.data.icon)}</div>` : ""}
        <h2 tabindex="-1">${esc(stripTags(h.data.title))}</h2>
        ${itemDetailHTML(h.data)}`;
      document.getElementById("back-to-land").addEventListener("click", () => navigate({ type: "land", L: node.L }));
    }
    openPanel();
  }

  function openPanel() {
    panel.classList.add("open");
    panel.setAttribute("aria-hidden", "false");
    document.body.classList.add("panel-open");
    panelBody.scrollTop = 0; panel.scrollTop = 0;
    const h2 = panelBody.querySelector("h2");
    if (h2) h2.focus({ preventScroll: true });
  }
  function closePanel(userAction) {
    if (!panel.classList.contains("open")) return;
    panel.classList.remove("open");
    panel.setAttribute("aria-hidden", "true");
    document.body.classList.remove("panel-open");
    if (userAction) setActive(null);
  }
  let activeEl = null;
  function setActive(g) {
    if (activeEl) activeEl.classList.remove("active");
    activeEl = g;
    if (g) g.classList.add("active");
  }

  // ---------- Navigation (URL hash = shareable links like #/research/1) ----------
  function hashFor(n) {
    if (n.type === "plaza") return "#/";
    const id = lands[n.L].data.id;
    return n.type === "land" ? `#/${id}` : `#/${id}/${n.j}`;
  }
  function nodeFromHash() {
    const m = location.hash.match(/^#\/([\w-]+)(?:\/(\d+))?/);
    if (!m) return { type: "plaza" };
    const L = lands.findIndex((l) => l.data.id === m[1]);
    if (L < 0) return { type: "plaza" };
    if (m[2] != null && lands[L].houses[+m[2]]) return { type: "house", L, j: +m[2] };
    return { type: "land", L };
  }
  const isPlain = () => document.body.classList.contains("plain-mode");
  function navigate(node) {
    if (isPlain()) { scrollToPlain(node); return; } // stay in plain view
    const h = hashFor(node);
    if (location.hash === h || (h === "#/" && location.hash === "")) goTo(node);
    else location.hash = h; // triggers hashchange → goTo
  }
  window.addEventListener("hashchange", () => goTo(nodeFromHash()));

  // header
  document.getElementById("brand-name").textContent = SITE.name;
  document.getElementById("brand-tag").textContent = SITE.tagline;
  const nav = document.getElementById("nav");
  const navBtns = lands.map((land) => {
    const b = document.createElement("button");
    b.className = "nav-btn";
    b.textContent = `${land.data.emoji || ""} ${land.data.name}`.trim();
    b.addEventListener("click", () => navigate({ type: "land", L: land.i }));
    nav.appendChild(b);
    return b;
  });
  function setNavCurrent(L) { navBtns.forEach((b, k) => b.setAttribute("aria-current", k === L ? "true" : "false")); }
  // the name in the top-left: back to the square in the village, back to the top in plain view
  document.querySelector(".brand").addEventListener("click", (e) => {
    if (isPlain()) { e.preventDefault(); scrollToPlain({ type: "plaza" }); }
  });

  // ---------- Plain (text-only) view ----------
  const plain = document.getElementById("plain");
  const viewToggle = document.getElementById("view-toggle");
  plain.innerHTML = `
    <h1>${esc(SITE.name)}</h1>
    <p class="lede">${esc(SITE.tagline)}</p>
    ${lands.map((land) => `
      <section>
        <h2 id="plain-${esc(land.data.id)}">${esc(land.data.name)}</h2>
        <p>${land.data.blurb || ""}</p>
        ${land.houses.map((h) => `
          <article id="plain-${esc(land.data.id)}-${h.j}">
            <h3>${esc(stripTags(h.data.title))}</h3>
            ${itemDetailHTML(h.data)}
          </article>`).join("")}
      </section>`).join("")}`;
  function plainTarget(node) {
    if (node.type === "plaza") return plain.querySelector("h1");
    const id = lands[node.L].data.id;
    return document.getElementById(node.type === "house" ? `plain-${id}-${node.j}` : `plain-${id}`);
  }
  function scrollToPlain(node, instant) {
    const t = plainTarget(node);
    if (!t) return;
    if (node.type === "plaza") window.scrollTo({ top: 0, behavior: instant || reduceMotion ? "auto" : "smooth" });
    else t.scrollIntoView({ behavior: instant || reduceMotion ? "auto" : "smooth", block: "start" });
    t.setAttribute("tabindex", "-1");
    t.focus({ preventScroll: true });
    setNavCurrent(node.type === "plaza" ? -1 : node.L);
  }
  function setPlain(on) {
    endTour();
    document.body.classList.toggle("plain-mode", on);
    plain.hidden = !on;
    viewToggle.setAttribute("aria-pressed", String(on));
    viewToggle.textContent = on ? "Village view" : "Plain view";
    try { sessionStorage.setItem("viewMode", on ? "plain" : "village"); } catch (_) {}
    if (on) {
      closePanel();
      // open the plain page at whatever the walker was looking at
      window.scrollTo(0, 0);
      scrollToPlain(walker.node, true);
    } else {
      setNavCurrent(walker.node.type === "plaza" ? -1 : walker.node.L);
      if (walker.node.type !== "plaza") arrive(walker.node);
    }
  }
  viewToggle.addEventListener("click", () => setPlain(!isPlain()));
  document.getElementById("skip-link").addEventListener("click", (e) => { e.preventDefault(); setPlain(true); });
  // links inside the plain page like #/publications/0 scroll within the plain page
  plain.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    const m = (a.getAttribute("href") || "").match(/^#\/([\w-]+)(?:\/(\d+))?/);
    if (!m) return;
    e.preventDefault();
    const L = lands.findIndex((l) => l.data.id === m[1]);
    if (L < 0) return;
    scrollToPlain(m[2] != null && lands[L].houses[+m[2]] ? { type: "house", L, j: +m[2] } : { type: "land", L });
  });
  // highlight the tab for the section being read
  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver((entries) => {
      if (!isPlain()) return;
      entries.forEach((en) => {
        if (en.isIntersecting) setNavCurrent(lands.findIndex((l) => "plain-" + l.data.id === en.target.querySelector("h2").id));
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    lands.forEach((l) => { const h = document.getElementById("plain-" + l.data.id); if (h) spy.observe(h.parentElement); });
  }


  // ---------- Guided tour ----------
  // Steps come from SITE.tour in content.js. Shown once per visitor; the "Tour" button restarts it.
  const TOUR_KEY = "villageTourDone";
  const tourSteps = SITE.tour || [];
  const tour = { active: false, step: 0, highlighted: null };
  const tourEl = document.createElement("div");
  tourEl.className = "tour";
  tourEl.id = "tour";
  tourEl.setAttribute("role", "dialog");
  tourEl.setAttribute("aria-labelledby", "tour-title");
  tourEl.hidden = true;
  tourEl.innerHTML = `
    <div class="tour-arrow" aria-hidden="true"></div>
    <p class="tour-count" id="tour-count"></p>
    <h2 class="tour-title" id="tour-title"></h2>
    <p class="tour-text" id="tour-text"></p>
    <div class="tour-actions">
      <button class="tour-skip" id="tour-skip">Skip tour</button>
      <button class="tour-back" id="tour-back">Back</button>
      <button class="tour-next" id="tour-next">Next</button>
    </div>`;
  document.body.appendChild(tourEl);
  const tourArrow = tourEl.querySelector(".tour-arrow");
  const tourNext = document.getElementById("tour-next");
  const tourBack = document.getElementById("tour-back");

  // what each step points at
  function tourTarget(name) {
    if (name === "walker") {
      const ctm = svg.getScreenCTM();
      if (!ctm) return null;
      const pt = svg.createSVGPoint();
      pt.x = walker.x; pt.y = walker.y - 58;
      const p = pt.matrixTransform(ctm);
      return { el: null, rect: { left: p.x, right: p.x, top: p.y, bottom: p.y } };
    }
    const el = { tabs: nav, plain: viewToggle, monitor: document.getElementById("monitor") }[name];
    return el ? { el, rect: el.getBoundingClientRect() } : null;
  }

  function positionTour() {
    if (!tour.active) return;
    const t = tourTarget(tourSteps[tour.step].target);
    if (!t) return;
    const r = t.rect, gap = 14, margin = 12;
    const w = tourEl.offsetWidth, h = tourEl.offsetHeight;
    const cx = (r.left + r.right) / 2;
    const below = (r.top + r.bottom) / 2 < window.innerHeight / 2;
    const top = below ? r.bottom + gap : r.top - gap - h;
    const left = Math.min(window.innerWidth - w - margin, Math.max(margin, cx - w / 2));
    tourEl.classList.toggle("below", below);
    tourEl.classList.toggle("above", !below);
    tourEl.style.top = `${Math.max(margin, top)}px`;
    tourEl.style.left = `${left}px`;
    tourArrow.style.left = `${Math.min(w - 22, Math.max(8, cx - left - 7))}px`;
  }

  function showTourStep(i) {
    tour.step = i;
    const step = tourSteps[i];
    document.getElementById("tour-count").textContent = `Step ${i + 1} of ${tourSteps.length}`;
    document.getElementById("tour-title").textContent = step.title || "";
    document.getElementById("tour-text").innerHTML = step.text || "";
    tourBack.hidden = i === 0;
    tourNext.textContent = i === tourSteps.length - 1 ? "Start exploring" : "Next";
    if (tour.highlighted) tour.highlighted.classList.remove("tour-target");
    const t = tourTarget(step.target);
    tour.highlighted = t && t.el;
    if (tour.highlighted) tour.highlighted.classList.add("tour-target");
    positionTour();
    tourNext.focus({ preventScroll: true });
  }

  function startTour() {
    if (!tourSteps.length) return;
    if (document.body.classList.contains("plain-mode")) setPlain(false);
    closePanel(true);
    tour.active = true;
    tourEl.hidden = false;
    showTourStep(0);
  }
  function endTour() {
    if (!tour.active) return;
    tour.active = false;
    tourEl.hidden = true;
    if (tour.highlighted) tour.highlighted.classList.remove("tour-target");
    tour.highlighted = null;
    try { localStorage.setItem(TOUR_KEY, "1"); } catch (_) {}
  }

  tourNext.addEventListener("click", () => (tour.step < tourSteps.length - 1 ? showTourStep(tour.step + 1) : endTour()));
  tourBack.addEventListener("click", () => tour.step > 0 && showTourStep(tour.step - 1));
  document.getElementById("tour-skip").addEventListener("click", endTour);
  document.getElementById("tour-btn").addEventListener("click", startTour);
  // opening the monitor changes its size, so finish the tour there
  document.getElementById("monitor-toggle").addEventListener("click", endTour);
  window.addEventListener("resize", positionTour);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(positionTour);

  // =====================================================================
  //  Toy dengue model (agent-based, Ross–Macdonald flavour)
  //  Villagers: S → E → I → R → S (waning immunity keeps waves coming)
  //  Mosquitoes: S → E → I, die and are replaced by new susceptibles
  //  Transmission only happens through bites.
  //  For Rt, each second of animation is counted as one day.
  // =====================================================================
  const EPI = window.EPI;
  const P = {
    nVillagers: 40,
    nMosquitoes: 18,
    biteMult: 1,
    pMH: 0.75,          // P(mosquito → human) per infectious bite
    pHM: 0.75,          // P(human → mosquito) per bite on infectious human
    humanE: [3, 5], humanI: [8, 12], humanR: [25, 40],
    mosqE: [2.5, 4], mosqLife: [22, 40],
    biteCooldown: [3, 6],
    importAfter: 14,
  };
  // serial intervals for the Rt estimate (days), set by the sliders;
  // defaults are the RfRt analyses' values
  const SI = { hMean: 5, hSd: 4, mMean: 3, mSd: 3 };
  const RT_WINDOW = 35, RT_START_DAY = 8; // as in the RfRt analyses

  const sim = {
    paused: reduceMotion, villagers: [], mosquitoes: [], history: [], sampleT: 0, quietT: 0,
    t: 0, day: 0,
    onsets: [0],   // daily cases by symptom onset (index = day), imported cases included
    legH: [],      // observed human leg: source onset → mosquito infection
    legM: [],      // observed mosquito leg: mosquito infection → new case's onset
    rt: [],        // { day, mean, lo, hi } or { day } when not estimable
  };

  function randomSpot() {
    if (Math.random() < 0.18) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 46;
      return { x: PLAZA.x + Math.cos(a) * r, y: PLAZA.y + Math.sin(a) * r };
    }
    const land = pick(lands);
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random());
    return { x: land.hub.x + Math.cos(a) * r * (LAND_RX - 25), y: land.hub.y + 8 + Math.sin(a) * r * (LAND_RY - 20) };
  }

  function makeVillager() {
    const p = randomSpot();
    const g = el("g", null, layer.actors);
    el("ellipse", { cx: 0, cy: 0, rx: 4.5, ry: 1.7, fill: "rgba(0,0,0,.2)" }, g);
    const inner = el("g", null, g);
    const body = el("path", { d: "M-4.2,0 Q-4.4,-9.5 0,-9.5 Q4.4,-9.5 4.2,0 Z", stroke: "#3d3d3d", "stroke-width": 1 }, inner);
    el("circle", { cx: 0, cy: -12, r: 3.3, fill: pick(SKIN), stroke: "#3d3d3d", "stroke-width": 0.8 }, inner);
    const v = { x: p.x, y: p.y, t: randomSpot(), speed: rr(16, 28), wait: rr(0, 3), state: "S", timer: 0, onsetT: -1, srcMosqInfT: -1, g, inner, body, phase: Math.random() * 6 };
    setVState(v, "S");
    return v;
  }
  function setVState(v, s) {
    v.state = s;
    v.body.setAttribute("fill", COLORS[s]);
    if (s === "E") v.timer = rr(...P.humanE);
    else if (s === "I") v.timer = rr(...P.humanI);
    else if (s === "R") v.timer = rr(...P.humanR);
  }

  function makeMosquito() {
    const g = el("g", null, layer.actors);
    const wings = el("g", null, g);
    el("ellipse", { cx: -1.5, cy: -2.6, rx: 1.4, ry: 3, fill: "rgba(255,255,255,.85)", stroke: "#555", "stroke-width": 0.4, transform: "rotate(-25 -1.5 -2.6)" }, wings);
    el("ellipse", { cx: 1.5, cy: -2.6, rx: 1.4, ry: 3, fill: "rgba(255,255,255,.85)", stroke: "#555", "stroke-width": 0.4, transform: "rotate(25 1.5 -2.6)" }, wings);
    const body = el("ellipse", { cx: 0, cy: 0, rx: 3.4, ry: 1.3 }, g);
    const m = { g, wings, body, phase: Math.random() * 10 };
    spawnMosquito(m);
    return m;
  }
  function spawnMosquito(m) {
    const b = pick(breeding);
    m.x = b.x + rr(-8, 8); m.y = b.y + rr(-8, 8);
    m.vx = rr(-20, 20); m.vy = rr(-20, 20);
    m.life = rr(...P.mosqLife);
    m.cd = rr(0.5, 3);
    m.target = null;
    m.infT = -1;
    setMState(m, "S");
  }
  function setMState(m, s) {
    m.state = s;
    m.body.setAttribute("fill", s === "I" ? "#c1121f" : "#2b2b2b");
    if (s === "E") m.timer = rr(...P.mosqE);
  }

  function setMosquitoCount(n) {
    P.nMosquitoes = n;
    while (sim.mosquitoes.length < n) sim.mosquitoes.push(makeMosquito());
    while (sim.mosquitoes.length > n) sim.mosquitoes.pop().g.remove();
  }

  const fx = [];
  function ring(x, y, color) {
    if (fx.length > 40) return;
    const c = el("circle", { cx: x, cy: y, r: 3, fill: "none", stroke: color, "stroke-width": 2 }, layer.fx);
    fx.push({ c, t: 0 });
  }
  function stepFx(dt) {
    for (let k = fx.length - 1; k >= 0; k--) {
      const f = fx[k];
      f.t += dt;
      const u = f.t / 0.6;
      if (u >= 1) { f.c.remove(); fx.splice(k, 1); continue; }
      f.c.setAttribute("r", (3 + u * 13).toFixed(1));
      f.c.setAttribute("opacity", (1 - u).toFixed(2));
    }
  }

  const pushSample = (arr, x) => { arr.push(x); if (arr.length > 300) arr.shift(); };
  // a villager develops symptoms: this is what surveillance would count
  function recordOnset(v) {
    v.onsetT = sim.t;
    sim.onsets[sim.day] = (sim.onsets[sim.day] || 0) + 1;
    if (v.srcMosqInfT >= 0) { pushSample(sim.legM, sim.t - v.srcMosqInfT); v.srcMosqInfT = -1; }
  }

  function introduceCase(msg) {
    const sus = sim.villagers.filter((v) => v.state === "S");
    const v = sus.length ? pick(sus) : pick(sim.villagers);
    if (!v) return;
    setVState(v, "I");
    v.srcMosqInfT = -1;
    recordOnset(v); // imported cases are counted on their onset day, like any other case
    ring(v.x, v.y - 6, COLORS.I);
    if (msg !== null) setStatus(msg || "A new case arrived in the village.");
  }

  function resetSim() {
    sim.villagers.forEach((v) => { setVState(v, "S"); v.onsetT = -1; v.srcMosqInfT = -1; });
    sim.mosquitoes.forEach((m) => spawnMosquito(m));
    Object.assign(sim, { history: [], quietT: 0, t: 0, day: 0, onsets: [0], legH: [], legM: [], rt: [] });
    introduceCase(null);
    introduceCase("Reset: two people came home infected.");
    drawRt();
    updateSiUI();
  }

  // Rt kernel from the two gamma serial intervals (recomputed only when a slider moves)
  let kernelCache = { key: "", K: null };
  function currentKernel() {
    const key = [SI.hMean, SI.hSd, SI.mMean, SI.mSd].join();
    if (key !== kernelCache.key) {
      kernelCache = { key, K: EPI.vbKernel(EPI.serialInterval(SI.hMean, SI.hSd), EPI.serialInterval(SI.mMean, SI.mSd)) };
    }
    return kernelCache.K;
  }
  // re-estimate the whole visible Rt history (used when the serial interval changes)
  function recomputeRt() {
    const K = currentKernel();
    sim.rt = [];
    for (let tEnd = Math.max(RT_START_DAY, sim.day - RT_DAYS + 1); tEnd <= sim.day; tEnd++) {
      const est = EPI.vbRt(sim.onsets, K, tEnd, RT_WINDOW);
      sim.rt.push(est ? { day: tEnd, ...est } : { day: tEnd });
    }
    drawRt();
  }

  function endOfDay() {
    sim.day++;
    sim.onsets[sim.day] = sim.onsets[sim.day] || 0;
    const tEnd = sim.day; // days 0..day−1 are complete
    if (tEnd >= RT_START_DAY) {
      const est = EPI.vbRt(sim.onsets, currentKernel(), tEnd, RT_WINDOW);
      sim.rt.push(est ? { day: tEnd, ...est } : { day: tEnd });
      if (sim.rt.length > RT_DAYS) sim.rt.shift();
    }
    drawRt();
    updateSiUI();
  }

  function stepSim(dt) {
    const V = sim.villagers;
    sim.t += dt;
    for (const v of V) {
      if (v.state !== "S") {
        v.timer -= dt;
        if (v.timer <= 0) {
          const next = v.state === "E" ? "I" : v.state === "I" ? "R" : "S";
          setVState(v, next);
          if (next === "I") recordOnset(v);
        }
      }
      if (v.wait > 0) { v.wait -= dt; continue; }
      const dx = v.t.x - v.x, dy = v.t.y - v.y, d = Math.hypot(dx, dy);
      const sp = v.speed * (v.state === "I" ? 0.55 : 1); // sick people move slower
      if (d < 2) { v.wait = rr(0.5, 4); v.t = randomSpot(); }
      else { v.x += (dx / d) * sp * dt; v.y += (dy / d) * sp * dt; v.phase += dt * 10; }
    }

    for (const m of sim.mosquitoes) {
      m.life -= dt;
      if (m.life <= 0) { spawnMosquito(m); continue; }
      if (m.state === "E") { m.timer -= dt; if (m.timer <= 0) setMState(m, "I"); }
      if (!m.target || Math.random() < 0.15 * dt) {
        const near = V.filter((v) => dist(v, m) < 230);
        m.target = near.length ? pick(near) : pick(V);
      }
      const tx = m.target.x - m.x, ty = m.target.y - m.y, td = Math.hypot(tx, ty) || 1;
      const want = 58;
      m.vx += ((tx / td) * want - m.vx) * dt * 1.8 + rr(-160, 160) * dt;
      m.vy += ((ty / td) * want - m.vy) * dt * 1.8 + rr(-160, 160) * dt;
      m.x = Math.max(5, Math.min(W - 5, m.x + m.vx * dt));
      m.y = Math.max(10, Math.min(H - 5, m.y + m.vy * dt));
      m.cd -= dt * P.biteMult;
      if (m.cd <= 0 && td < 10) {
        const v = m.target;
        if (m.state === "I" && v.state === "S" && Math.random() < P.pMH) {
          setVState(v, "E");
          v.srcMosqInfT = m.infT;
          ring(v.x, v.y - 6, COLORS.E);
        } else if (m.state === "S" && v.state === "I" && Math.random() < P.pHM) {
          setMState(m, "E");
          m.infT = sim.t;
          if (v.onsetT >= 0) pushSample(sim.legH, sim.t - v.onsetT);
          ring(v.x, v.y - 6, "#7b2cbf");
        }
        m.cd = rr(...P.biteCooldown);
        m.target = null;
        m.vx *= -1; m.vy *= -1;
      }
    }

    // auto-import a case if the outbreak has died out for a while
    const active = V.some((v) => v.state === "E" || v.state === "I") || sim.mosquitoes.some((m) => m.state !== "S");
    if (!active) {
      sim.quietT += dt;
      seedBtn.classList.add("nudge");
      if (sim.quietT > P.importAfter) { sim.quietT = 0; introduceCase("A traveler brought dengue back to the village."); }
      else if (sim.quietT > 1 && sim.quietT < 1 + dt) setStatus("The outbreak has died out, for now.");
    } else { sim.quietT = 0; seedBtn.classList.remove("nudge"); }

    if (Math.floor(sim.t) > sim.day) endOfDay();
    sim.sampleT += dt;
    if (sim.sampleT >= 0.5) { sim.sampleT = 0; sample(); }
  }

  function renderSim(time) {
    for (const v of sim.villagers) {
      const bob = v.wait > 0 ? 0 : -Math.abs(Math.sin(v.phase)) * 1.2;
      v.g.setAttribute("transform", `translate(${v.x.toFixed(1)},${v.y.toFixed(1)})`);
      v.inner.setAttribute("transform", `translate(0,${bob.toFixed(2)})`);
    }
    for (const m of sim.mosquitoes) {
      const flap = 0.35 + 0.65 * Math.abs(Math.sin(time * 45 + m.phase));
      m.wings.setAttribute("transform", `scale(1,${flap.toFixed(2)})`);
      m.g.setAttribute("transform", `translate(${m.x.toFixed(1)},${(m.y - 13).toFixed(1)}) scale(1.25)`);
    }
  }

  // ---------- Monitor UI ----------
  const monitor = document.getElementById("monitor");
  const monitorToggle = document.getElementById("monitor-toggle");
  const mini = document.getElementById("monitor-mini");
  const legend = document.getElementById("legend");
  const statusEl = document.getElementById("monitor-status");
  const chart = document.getElementById("chart");
  const rtCv = document.getElementById("rtchart");
  const rtNow = document.getElementById("rt-now");
  const siObs = document.getElementById("si-observed");
  const seedBtn = document.getElementById("seed");
  const pauseBtn = document.getElementById("pause");
  const mosqIn = document.getElementById("mosq"), mosqOut = document.getElementById("mosq-out");
  const biteIn = document.getElementById("bite"), biteOut = document.getElementById("bite-out");
  const siMeanIn = document.getElementById("si-mean"), siMeanOut = document.getElementById("si-mean-out");
  const siSdIn = document.getElementById("si-sd"), siSdOut = document.getElementById("si-sd-out");
  const siHMeanIn = document.getElementById("si-hmean"), siHMeanOut = document.getElementById("si-hmean-out");
  const siHSdIn = document.getElementById("si-hsd"), siHSdOut = document.getElementById("si-hsd-out");
  const RT_DAYS = 120, RT_MAX = 3;

  const legendN = {};
  legend.innerHTML = "";
  ["S", "E", "I", "R"].forEach((s) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="dot" style="background:${COLORS[s]}"></span>${STATE_NAMES[s]}<span class="n">0</span>`;
    legendN[s] = li.querySelector(".n");
    legend.appendChild(li);
  });
  const mli = document.createElement("li");
  mli.style.gridColumn = "1 / -1";
  mli.innerHTML = `<span class="dot" style="background:#c1121f"></span>Infectious mosquitoes<span class="n">0</span>`;
  legendN.M = mli.querySelector(".n");
  legend.appendChild(mli);

  let statusTimer = null;
  function setStatus(msg) {
    statusEl.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => (statusEl.textContent = ""), 5000);
  }

  function counts() {
    const c = { S: 0, E: 0, I: 0, R: 0, M: 0 };
    sim.villagers.forEach((v) => c[v.state]++);
    sim.mosquitoes.forEach((m) => { if (m.state === "I") c.M++; });
    return c;
  }
  const MAX_HIST = 200;
  function sample() {
    const c = counts();
    sim.history.push(c);
    if (sim.history.length > MAX_HIST) sim.history.shift();
    ["S", "E", "I", "R", "M"].forEach((s) => (legendN[s].textContent = c[s]));
    const last = sim.rt[sim.rt.length - 1];
    mini.textContent = `${c.I} sick` + (last && last.mean != null ? ` · Rₜ ${last.mean.toFixed(1)}` : "");
    drawChart();
  }

  function fitCanvas(cv) {
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(1, cv.clientWidth * dpr);
    cv.height = Math.max(1, cv.clientHeight * dpr);
  }
  function sizeCharts() {
    [chart, rtCv].forEach(fitCanvas);
    drawChart(); drawRt();
  }
  function drawChart() {
    const ctx = chart.getContext("2d");
    const w = chart.width, h = chart.height;
    ctx.clearRect(0, 0, w, h);
    const hist = sim.history, n = hist.length;
    if (n < 2) return;
    const N = sim.villagers.length || 1;
    const x = (k) => ((k + MAX_HIST - n) / (MAX_HIST - 1)) * w;
    const base = new Array(n).fill(0);
    ["I", "E", "R", "S"].forEach((s) => {
      ctx.beginPath();
      for (let k = 0; k < n; k++) ctx.lineTo(x(k), h - ((base[k] + hist[k][s]) / N) * h);
      for (let k = n - 1; k >= 0; k--) ctx.lineTo(x(k), h - (base[k] / N) * h);
      ctx.closePath();
      ctx.fillStyle = COLORS[s];
      ctx.fill();
      for (let k = 0; k < n; k++) base[k] += hist[k][s];
    });
  }

  function drawRt() {
    const ctx = rtCv.getContext("2d");
    const w = rtCv.width, h = rtCv.height, dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, w, h);
    const X = (k) => ((k + RT_DAYS - sim.rt.length) / (RT_DAYS - 1)) * w;
    const Y = (r) => h - (Math.min(r, RT_MAX) / RT_MAX) * h;
    // threshold line at Rt = 1
    ctx.strokeStyle = "#9a948c"; ctx.lineWidth = 1 * dpr; ctx.setLineDash([4 * dpr, 3 * dpr]);
    ctx.beginPath(); ctx.moveTo(0, Y(1)); ctx.lineTo(w, Y(1)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#9a948c"; ctx.font = `${10 * dpr}px Nunito, sans-serif`;
    ctx.fillText("1", 3 * dpr, Y(1) - 3 * dpr);
    // confidence band and estimate, drawn in runs where the estimate exists
    const runs = [];
    let run = [];
    sim.rt.forEach((p, k) => { if (p.mean != null) run.push([k, p]); else if (run.length) { runs.push(run); run = []; } });
    if (run.length) runs.push(run);
    runs.forEach((r) => {
      ctx.beginPath();
      r.forEach(([k, p], i) => (i ? ctx.lineTo(X(k), Y(p.hi)) : ctx.moveTo(X(k), Y(p.hi))));
      for (let i = r.length - 1; i >= 0; i--) ctx.lineTo(X(r[i][0]), Y(r[i][1].lo));
      ctx.closePath(); ctx.fillStyle = "rgba(79,134,198,.22)"; ctx.fill();
      ctx.beginPath();
      r.forEach(([k, p], i) => (i ? ctx.lineTo(X(k), Y(p.mean)) : ctx.moveTo(X(k), Y(p.mean))));
      ctx.strokeStyle = "#2f5f9e"; ctx.lineWidth = 2 * dpr; ctx.stroke();
    });
    const last = sim.rt[sim.rt.length - 1];
    rtNow.textContent = last && last.mean != null
      ? `${last.mean.toFixed(2)} (95% CI ${last.lo.toFixed(1)}–${last.hi.toFixed(1)})`
      : "not enough cases";
  }

  // what the two legs actually look like in the village, to compare with the sliders
  const meanSd = (xs) => {
    if (!xs.length) return null;
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    return { m, sd: Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length), n: xs.length };
  };
  function updateSiUI() {
    if (!siObs) return;
    const H = meanSd(sim.legH), M = meanSd(sim.legM);
    const f = (o) => (o ? `mean ${o.m.toFixed(1)} (SD ${o.sd.toFixed(1)}, n = ${o.n})` : "none yet");
    siObs.innerHTML = `Observed in the village: mosquito leg ${f(M)}; human leg ${f(H)}.`;
  }

  monitorToggle.addEventListener("click", () => {
    const collapsed = monitor.classList.toggle("collapsed");
    monitorToggle.setAttribute("aria-expanded", String(!collapsed));
    if (!collapsed) sizeCharts();
  });
  // start collapsed so it doesn't cover the map; the header still shows a live summary
  monitor.classList.add("collapsed");
  monitorToggle.setAttribute("aria-expanded", "false");

  mosqIn.addEventListener("input", () => { setMosquitoCount(+mosqIn.value); mosqOut.textContent = mosqIn.value; });
  biteIn.addEventListener("input", () => { P.biteMult = +biteIn.value; biteOut.textContent = (+biteIn.value).toFixed(1) + "×"; });
  function readSiSliders() {
    SI.mMean = +siMeanIn.value; SI.mSd = +siSdIn.value;
    SI.hMean = +siHMeanIn.value; SI.hSd = +siHSdIn.value;
    siMeanOut.textContent = `${SI.mMean.toFixed(1)} d`;
    siSdOut.textContent = `${SI.mSd.toFixed(1)} d`;
    siHMeanOut.textContent = `${SI.hMean.toFixed(1)} d`;
    siHSdOut.textContent = `${SI.hSd.toFixed(1)} d`;
  }
  [siMeanIn, siSdIn, siHMeanIn, siHSdIn].forEach((inp) => inp.addEventListener("input", () => { readSiSliders(); recomputeRt(); }));
  seedBtn.addEventListener("click", () => introduceCase());
  pauseBtn.addEventListener("click", () => {
    sim.paused = !sim.paused;
    pauseBtn.textContent = sim.paused ? "Play" : "Pause";
  });
  document.getElementById("reset").addEventListener("click", resetSim);
  window.addEventListener("resize", sizeCharts);

  // ---------- Start ----------
  for (let k = 0; k < P.nVillagers; k++) sim.villagers.push(makeVillager());
  setMosquitoCount(+mosqIn.value);
  mosqOut.textContent = mosqIn.value;
  P.biteMult = +biteIn.value;
  biteOut.textContent = (+biteIn.value).toFixed(1) + "×";
  readSiSliders();
  introduceCase(null);
  introduceCase(null);
  if (sim.paused) { pauseBtn.textContent = "Play"; setStatus("Paused because your system prefers reduced motion. Press Play to run it."); }
  sizeCharts();
  sample();
  updateSiUI();
  // handle for testing from the browser console
  window.__village = { sim, P, SI, stepSim, setMosquitoCount, resetSim, introduceCase, recomputeRt };

  const startNode = nodeFromHash();
  if (startNode.type !== "plaza") goTo(startNode, true);
  renderWalker(0);
  let savedMode = null;
  try { savedMode = sessionStorage.getItem("viewMode"); } catch (_) {}
  if (savedMode === "plain") setPlain(true);
  // first visit, landing on the village square: start the tour
  let tourDone = false;
  try { tourDone = localStorage.getItem(TOUR_KEY) === "1"; } catch (_) {}
  if (!tourDone && startNode.type === "plaza" && savedMode !== "plain") startTour();

  let last = performance.now(), time = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; time += dt;
    stepWalker(dt);
    renderWalker(dt);
    if (!sim.paused) stepSim(dt);
    renderSim(time);
    stepFx(dt);
    fountainJet.setAttribute("r", (4.5 + Math.sin(time * 4) * 1.2).toFixed(2));
    stepClouds(dt);
    requestAnimationFrame(frame);
  }

  // drifting clouds (purely decorative)
  const clouds = [0, 1, 2].map((k) => {
    const g = el("g", { opacity: 0.55 }, layer.clouds);
    el("ellipse", { cx: 0, cy: 0, rx: 46, ry: 16, fill: "#fff" }, g);
    el("ellipse", { cx: -22, cy: -8, rx: 22, ry: 14, fill: "#fff" }, g);
    el("ellipse", { cx: 16, cy: -12, rx: 26, ry: 16, fill: "#fff" }, g);
    return { g, x: k * 470 + srand() * 200, y: 60 + k * 250 + srand() * 60, v: 6 + srand() * 6 };
  });
  function stepClouds(dt) {
    if (reduceMotion) dt = 0;
    clouds.forEach((c) => {
      c.x += c.v * dt;
      if (c.x > W + 120) c.x = -120;
      c.g.setAttribute("transform", `translate(${c.x.toFixed(1)},${c.y.toFixed(1)})`);
    });
  }

  requestAnimationFrame(frame);
})();
