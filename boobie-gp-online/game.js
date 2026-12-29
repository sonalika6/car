"use strict";
const $ = id => document.getElementById(id);
const cv = $("world"), g = cv.getContext("2d", { alpha: false });
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const TRACKS = [
  { sea: true, name: "Coast to Coast", bpm: 124, bars: 20, chords: ["A", "E", "F#m", "D"], pat: ["0-123-45", "5-432-10", "2-345-43", "3-210-12"],
    sky: ["#2b1470", "#6a3bc0", "#b583ea", "#f0cdf6"], far: "#7a4cc4", near: "#4b2a96", ground: "#352070", fog: "#d3a4ee", sun: "#ffffff", props: ["palm", "palm", "amp", "palm"] },
  { name: "Midnight Run", bpm: 96, bars: 16, chords: ["G", "D", "Em", "C"], pat: ["0-2-3-4-", "5-4-3-2-", "1-2-3-2-", "3-4-5-4-"],
    sky: ["#0d0624", "#2a1260", "#5b2ba6", "#a566dc"], far: "#3a1c74", near: "#1f0f47", ground: "#150b30", fog: "#7a42c0", sun: "#f1e2ff", props: ["tree", "tree", "amp", "tree"] }
];
// spare rainy city level: add CITY to TRACKS to use it
const CITY = { rain: true, name: "City Rain", bpm: 104, bars: 16, chords: ["Am", "F", "C", "G"], pat: ["0-234-3-", "5-432-1-", "1-2-345-", "4-3-2-34"],
    sky: ["#070314", "#140a34", "#2b1763", "#4d3296"], far: "#1d1048", near: "#0f0729", ground: "#0e0722", fog: "#432a86", sun: "", props: ["lamp", "block", "amp", "block"] };
const NIGHT = { sky: ["#070314", "#150a36", "#2c1866", "#4a2f8e"], far: "#1d1048", near: "#110830", ground: "#0c061e", fog: "#372070", sun: "", stars: true, props: ["tree"] };
const STRING_COL = ["#ec5a45", "#f2b33d", "#45b3e0", "#ff8f4a", "#74cf76", "#c79cf2"];
// name, body, highlight, shimmer, shadow
const PAINTS = [
  ["Pearl white", "#e6e4ee", "#ffffff", "#c9c2ee", "#8a84a8"], ["Midnight purple", "#4a2a8c", "#8257d6", "#4f86e0", "#24124a"],
  ["Cherry red", "#c92a2e", "#ff6a58", "#ff9a6a", "#6a1220"], ["Pearl yellow", "#f0b824", "#ffe27a", "#fff4b8", "#96600e"], ["Steel grey", "#6b7684", "#a9b6c4", "#d4dee8", "#333a46"]
];
const ZFAR = 30; let V = 7; // V: road speed

const KEY = "boobie-gp";
let save = { open: 0, picks: [], paint: 0 };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

var PX = 3, HS = 1, W, H, hor, carY, half, mode = "title", theme = TRACKS[TRACKS.length - 1], cur = 0;
let dist = 0, wall = 0, car = 0, lane = 2, tilt = 0, shake = 0, curve = 0, heading = 0;
let run = null, sparks = [], shots = [], firing = false, tapped = false, cool = 0, vib = [0, 0, 0, 0, 0, 0], flash = null;
const demo = location.hash === "#demo";

// The world is drawn tiny and scaled up, so every pixel is a real pixel.
function resize() {
  PX = innerWidth < 600 || innerHeight < 480 ? 1.5 : Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / 330));
  PX *= [0, 1, 1.4, 1.8][detail];
  W = Math.ceil(innerWidth / PX); H = Math.ceil(innerHeight / PX);
  HS = Math.max(1, Math.round(Math.min(W, H) / 210));
  cv.width = W; cv.height = H; bloom.width = W >> 2; bloom.height = H >> 2; g.imageSmoothingEnabled = false;
  hor = Math.round(H * .43); carY = Math.round(H * (mode === "title" ? .67 : .87));
  half = Math.min(W * .43, H * .52);
}
const bloom = document.createElement("canvas"), bg = bloom.getContext("2d");
function glow() { // bright things bleed light, like an old arcade screen
  const w = bloom.width, h = bloom.height;
  bg.globalCompositeOperation = "copy"; bg.drawImage(cv, 0, 0, w, h);
  bg.globalCompositeOperation = "multiply"; bg.drawImage(bloom, 0, 0); bg.drawImage(bloom, 0, 0);
  g.globalCompositeOperation = "lighter"; g.imageSmoothingEnabled = true; g.globalAlpha = .42;
  g.drawImage(bloom, 0, 0, W, H); g.globalAlpha = .2; g.drawImage(bloom, -W * .015, -H * .015, W * 1.03, H * 1.03);
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.imageSmoothingEnabled = false;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const grain = (() => { // 16-bit style dither texture
  const c = document.createElement("canvas"); c.width = c.height = 4; const k = c.getContext("2d");
  BAYER.forEach((v, i) => { const a = v / 15 - .5; k.fillStyle = a > 0 ? `rgba(255,235,255,${a * .09})` : `rgba(0,0,10,${-a * .3})`; k.fillRect(i % 4, i >> 2, 1, 1); });
  return g.createPattern(c, "repeat");
})();
function crunch() {
  g.fillStyle = grain; g.fillRect(0, 0, W, H);
  const q = run ? run.gloom * .92 : 0;
  if (q > .01) { // colour drains away as the words land
    g.globalCompositeOperation = "saturation"; g.globalAlpha = q; g.fillStyle = "#808080"; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = q * .32; g.fillStyle = "#05050c"; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  }
}
// if a device can't keep up, use bigger pixels and then drop the glow
let detail = 1, slow = 0, seen = 0;
function watchSpeed(ms) {
  if (mode !== "play" || ms > 200) return;
  seen++; if (ms > 24) slow++;
  if (seen >= 90) { if (slow > 45 && detail < 3) { detail++; resize(); } seen = slow = 0; }
}
// 3x5 pixel lettering for number plates and billboards
const FONT = { A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "111101101101111", P: "110101110100100", Q: "010101101111011", R: "110101110101101", S: "011100010001110", T: "111010010010010", U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010", Z: "111001010100111", 0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110", 4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001110", "!": "010010010000010", "?": "110001010000010", ".": "000000000000010", ":": "000010000010000", "-": "000000111000000", "'": "010010000000000", "&": "010101010101011" };
function tiny(c, text, x, y, col) { // centred on x
  text = text.toUpperCase(); x = Math.round(x - (text.length * 4 - 1) / 2); c.fillStyle = col;
  [...text].forEach((ch, i) => [...(FONT[ch] || "")].forEach((b, k) => { if (b === "1") c.fillRect(x + i * 4 + k % 3, y + (k / 3 | 0), 1, 1); }));
}
addEventListener("resize", resize);

const laneX = s => (s - 2.5) / 2.5 * .8;
function proj(X, z) {
  const p = 1 / z, dz = z - 1;
  return [W / 2 + X * half * p + curve * W * .006 * dz * Math.abs(dz) * p, hor + (carY - hor) * p, p];
}

/* ---------- scenery ---------- */
const puffs = [...Array(9)].map((_, i) => ({ x: hash(i + 5) * 1.4, y: .12 + hash(i + 60) * .62, w: .12 + hash(i + 20) * .2, v: .002 + hash(i + 9) * .004 }));
function drawSky() {
  const gr = g.createLinearGradient(0, 0, 0, hor), px = -heading * 20 * HS;
  theme.sky.forEach((c, i) => gr.addColorStop(i / 3, c));
  g.fillStyle = gr; g.fillRect(0, 0, W, hor + 1);
  // a soft band of galaxy across the sky
  for (let i = 0; i < 7; i++) {
    const x = W * (i / 6), y = hor * (.62 - i * .085), r = W * .17;
    const n = g.createRadialGradient(x, y, 0, x, y, r); n.addColorStop(0, i % 2 ? "#c46bff24" : "#5a7bff24"); n.addColorStop(1, "#5a7bff00");
    g.fillStyle = n; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 150; i++) {
    const y = hash(i + 300) * hor * .9; g.globalAlpha = (.25 + .7 * Math.abs(Math.sin(wall * (.4 + hash(i) * .9) + i))) * (1 - y / hor * .8);
    const x = (hash(i) * W + px * .1 + W * 9) % W | 0, big = hash(i + 900) < .07;
    g.fillStyle = i % 5 ? "#fff" : "#c9a6ff"; g.fillRect(x, y | 0, 1, 1);
    if (big) { g.fillRect(x - 1, y | 0, 3, 1); g.fillRect(x, (y | 0) - 1, 1, 3); }
  }
  g.globalAlpha = 1;
  const st = wall % 7; // shooting star
  if (st < .7 && !calm) { const k = Math.floor(wall / 7), x = W * (.15 + hash(k) * .6) + st * W * .32, y = hor * (.08 + hash(k + 3) * .25) + st * hor * .3; g.strokeStyle = "#fff"; g.globalAlpha = 1 - st / .7; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - W * .06, y - hor * .056); g.stroke(); g.globalAlpha = 1; }
  if (theme.sun) {
    const x = W / 2 + px * .3, y = hor - H * .13, r = Math.min(W, H) * .135;
    const gl = g.createRadialGradient(x, y, r * .6, x, y, r * 3.6);
    gl.addColorStop(0, "#e3b8ff88"); gl.addColorStop(.35, "#a566dc40"); gl.addColorStop(1, "#a566dc00");
    g.fillStyle = gl; g.fillRect(0, 0, W, hor);
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    const m = g.createLinearGradient(x - r, y - r, x + r, y + r); m.addColorStop(0, "#efe2ff"); m.addColorStop(.6, "#c3a4ea"); m.addColorStop(1, "#8058bd");
    g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2);
    for (const [a, b, q] of [[-.35, -.3, .2], [.25, -.45, .12], [.4, .1, .24], [-.15, .3, .15], [-.6, .15, .1], [.05, -.05, .08], [.1, .62, .13]]) {
      g.fillStyle = "#6d45a866"; g.beginPath(); g.arc(x + a * r, y + b * r, q * r, 0, TAU); g.fill();
      g.fillStyle = "#ffffff30"; g.beginPath(); g.arc(x + a * r + q * r * .22, y + b * r + q * r * .22, q * r * .8, 0, TAU); g.fill();
    }
    g.restore();
  }
  for (const c of puffs) { // drifting clouds, lit from the moon side
    const x = ((c.x + wall * c.v) % 1.4 - .2) * W + px * .2, y = hor * c.y, w = W * c.w, h = Math.max(2, H * .009);
    g.globalAlpha = .34;
    for (let k = 0; k < 4; k++) { g.fillStyle = k ? theme.sky[2] : theme.sky[3]; g.fillRect(x + w * hash(k + c.w * 99) * .4, y + k * h, w * (.5 + hash(k * 3 + c.x * 50) * .5), h); }
    g.globalAlpha = 1;
  }
  peaks(theme.far, px * .35, H * .15, 1.1, theme.sky[3]); peaks(theme.near, px * .6, H * .075, 4.3, theme.sky[2]);
  for (let i = 0; i < 90; i++) { // a far-off town along the horizon
    const x = (hash(i + 70) * W * 1.4 + px * .8 + W * 14) % (W * 1.4), cl = Math.sin(hash(i + 70) * 14) > -.1; if (!cl) continue;
    g.fillStyle = ["#ffcf7a", "#ff8fd0", "#9ff3ff"][i % 3]; g.globalAlpha = .55 + .4 * Math.sin(wall * 2 + i); g.fillRect(x | 0, hor - 1 - (hash(i) * H * .016 | 0), 1, 1);
  }
  g.globalAlpha = 1;
}
function peaks(col, off, h, seed, rim) {
  const top = x => { const u = (x - off) / W * 5 + seed * 7; let v = 0, a = .5, q = 1; for (let k = 0; k < 4; k++) { const n = u * q, i = Math.floor(n), t = n - i; v += a * (hash(i + seed * 40 + k * 99) * (1 - t) + hash(i + 1 + seed * 40 + k * 99) * t); a *= .5; q *= 2.3; } return Math.round(hor - h * (.25 + v)); };
  const ys = []; for (let x = 0; x <= W + 2; x += 2) ys.push(top(x));
  g.fillStyle = col; g.beginPath(); g.moveTo(0, hor + 1); ys.forEach((y, n) => { g.lineTo(n * 2, y); g.lineTo(n * 2 + 2, y); }); g.lineTo(W + 4, hor + 1); g.fill();
  g.strokeStyle = rim; g.globalAlpha = .4; g.lineWidth = HS; g.beginPath(); ys.forEach((y, n) => { n ? g.lineTo(n * 2, y) : g.moveTo(0, y); g.lineTo(n * 2 + 2, y); }); g.stroke(); g.globalAlpha = 1;
}
function drawGround() {
  const gr = g.createLinearGradient(0, hor, 0, H);
  gr.addColorStop(0, theme.fog); gr.addColorStop(.13, theme.ground); gr.addColorStop(1, theme.ground);
  g.fillStyle = gr; g.fillRect(0, hor, W, H - hor);
  if (theme.sea) { // the sea, on the left
    const zn = (carY - hor) / (H - hor + 10), sea = g.createLinearGradient(0, hor, 0, H);
    sea.addColorStop(0, "#c9a0f0"); sea.addColorStop(.12, "#5a4fc4"); sea.addColorStop(.5, "#2b2a86"); sea.addColorStop(1, "#191a5c");
    band(-60, -2.1, zn, sea);
    const lap = Math.sin(wall * 1.3) * .06; g.globalAlpha = .8; band(-2.2 + lap, -2.08, zn, "#efe8ff"); g.globalAlpha = .3; band(-2.55 - lap, -2.42, zn, "#cdb8f5"); g.globalAlpha = 1;
    for (let i = 0; i < 110; i++) {
      const q = Math.pow(hash(i + 31), 2.2), y = hor + 2 + q * (H - hor), edge = proj(-2.6, Math.max(1.02 * zn, (carY - hor) / (y - hor)))[0], x = edge - hash(i + 77) * (W * .55) - 2;
      g.globalAlpha = Math.max(0, Math.sin(wall * 2.2 + i * 1.7)) * .75; g.fillStyle = i % 3 ? "#e6d4ff" : "#9ff3ff"; g.fillRect(x | 0, y | 0, 2 + q * 16 * HS | 0, Math.max(1, q * 3 | 0));
    }
    g.globalAlpha = 1;
  }
  for (let i = Math.floor((dist + 12) / .22); i * .22 - dist + 1 > .7; i--) { // grass and pebbles
    const z = i * .22 - dist + 1, side = theme.sea ? 1 : i % 2 ? 1 : -1, [x, y, p] = proj(side * (1.2 + hash(i) * 2.6), z), u = half * p * .05;
    g.globalAlpha = clamp((12 - z) / 5, 0, .8); g.fillStyle = hash(i + 7) > .5 ? "#6b45b5" : "#44267f";
    if (theme.sea) g.fillRect(x, y, u * 1.3, Math.max(1, u * .4)); else for (let k = -1; k < 2; k++) g.fillRect(x + k * u * .5, y - u * (1.6 - Math.abs(k) * .6), Math.max(1, u * .28), u * (1.6 - Math.abs(k) * .6));
  }
  g.globalAlpha = 1;
}

/* ---------- the fretboard road ---------- */
function band(x0, x1, zn, col) {
  g.fillStyle = col; g.beginPath();
  const zs = []; for (let i = 0; i <= 26; i++) zs.push(zn * Math.pow(ZFAR / zn, i / 26));
  zs.forEach((z, i) => { const [x, y] = proj(x0, z); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  zs.reverse().forEach(z => { const [x, y] = proj(x1, z); g.lineTo(x, y); });
  g.fill();
}
function drawRoad() {
  const zn = (carY - hor) / (H - hor + 10);
  g.globalAlpha = .16; band(-1.32, 1.32, zn, "#a45cff"); g.globalAlpha = .28; band(-1.18, 1.18, zn, "#b87bff"); g.globalAlpha = 1;
  band(-1.07, 1.07, zn, "#efe8ff");
  const wood = g.createLinearGradient(0, hor, 0, H);
  wood.addColorStop(0, "#4d2c8e"); wood.addColorStop(.3, "#2a1658"); wood.addColorStop(1, "#190c38");
  band(-1, 1, zn, wood);
  g.globalAlpha = .13;
  for (let i = 0; i < 5; i++) band(-.9 + i * .4, -.86 + i * .4 + hash(i) * .08, zn, i % 2 ? "#000" : "#8f5fe0");
  g.globalAlpha = 1;

  if (theme.sun) for (let i = 0; i < 4; i++) { g.globalAlpha = .07; band(-.12 - i * .1, .12 + i * .1, zn, "#e9ccff"); }
  g.globalAlpha = 1;
  for (let i = Math.floor((dist + 24) / 1); i - dist + 1 > zn; i--) for (const e of [-1.035, 1.035]) {
    const [x, y, p] = proj(e, i - dist + 1), r = half * .03 * p; g.fillStyle = i % 2 ? "#ff5fc4" : "#59d8f0"; g.fillRect(x - r, y - r * .6, Math.max(1, r * 2), Math.max(1, r * 1.2));
  }
  const gap = 2;
  for (let i = Math.ceil((dist + ZFAR) / gap); i * gap - dist + 1 > zn; i--) {
    const z = i * gap - dist + 1; if (z > ZFAR) continue;
    const [a, y, p] = proj(-1, z), [b] = proj(1, z);
    g.globalAlpha = clamp((ZFAR - z) / 8, 0, 1);
    g.fillStyle = "#4b3a78"; g.fillRect(a, y, b - a, 7 * p + .5);
    g.fillStyle = "#cfc2ee"; g.fillRect(a, y - 2 * p, b - a, 5 * p + .4);
    const f = ((i % 12) + 12) % 12, zi = z + gap / 2;
    if ([3, 5, 7, 9, 0].includes(f)) for (const X of f ? [0] : [-.32, .32]) {
      const [x, yy, q] = proj(X, zi);
      g.fillStyle = "#efe9dc"; g.beginPath(); g.ellipse(x, yy, half * .085 * q, half * .034 * q, 0, 0, TAU); g.fill();
      g.fillStyle = "#b9dcd6"; g.beginPath(); g.ellipse(x - half * .02 * q, yy, half * .045 * q, half * .018 * q, 0, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  for (let s = 0; s < 6; s++) {
    const w = .014 - s * .0015, v = vib[s];
    if (v > .02) { g.globalAlpha = v * .55; band(laneX(s) - .035, laneX(s) + .035, zn, STRING_COL[s]); g.globalAlpha = 1; }
    const o = v * .012 * Math.sin(wall * 90);
    band(laneX(s) - w + o, laneX(s) + w + o, zn, s < 3 ? "#a58fd6" : "#e6e2f4");
  }
}

/* ---------- roadside ---------- */
function drawProps() {
  const gap = 2.6;
  for (let i = Math.floor((dist + ZFAR) / gap); i * gap - dist + 1 > .5; i--) {
    const z = i * gap - dist + 1; if (z > ZFAR) continue;
    const side = i % 2 ? 1 : -1, sign = i % 9 === 0;
    const [x, y, p] = proj(side * (sign ? 1.75 : theme.sea && side < 0 ? 1.42 + hash(i) * .3 : 1.4 + hash(i) * 1.1), z), u = half * p;
    g.globalAlpha = clamp((ZFAR - z) / 6, 0, 1);
    if (sign) billboard(x, y, u, CONTENT.billboards[Math.abs(i / 9) % CONTENT.billboards.length]);
    else prop(theme.props[Math.abs(i * 7) % theme.props.length], x, y, u, i, side);
    g.globalAlpha = 1;
  }
}
function prop(k, x, y, u, i, side) {
  const r = hash(i + 40);
  if (k === "tree") {
    const h = u * (1 + r * .7), L = 6;
    g.fillStyle = "#150a30"; g.fillRect(x - u * .035, y - h * .2, u * .07, h * .2);
    for (let n = 0; n < L; n++) {
      const w = u * .36 * (1 - n / L * .8), yb = y - h * (.12 + n * .135), yt = yb - h * .24;
      g.fillStyle = r > .5 ? "#24114f" : "#2c175c"; g.beginPath(); g.moveTo(x, yt); g.lineTo(x - w, yb); g.lineTo(x - w * .5, yb - h * .025); g.lineTo(x, yb + h * .012); g.lineTo(x + w * .5, yb - h * .025); g.lineTo(x + w, yb); g.fill();
      g.fillStyle = "#7a4fc9"; g.beginPath(); g.moveTo(x, yt); g.lineTo(x - side * w, yb); g.lineTo(x - side * w * .62, yb - h * .02); g.fill();
    }
  } else if (k === "palm") {
    const h = u * (1.3 + r * .5), tx = x - side * u * .22, ty = y - h;
    for (let n = 0; n < 12; n++) { const t = n / 12, bx = x + (tx - x) * t * t, w = u * (.055 - t * .02); g.fillStyle = n % 2 ? "#3a2070" : "#4d2f8c"; g.fillRect(bx - w, y - h * (t + .09), w * 2, h * .092); g.fillStyle = "#9a72e0"; g.fillRect(side > 0 ? bx - w : bx + w * .5, y - h * (t + .09), w * .5, h * .092); }
    const sway = calm ? 0 : Math.sin(wall * 1.6 + i) * .06;
    for (let n = 0; n < 9; n++) {
      const a = Math.PI * (1.02 + n * .12) + sway, ex = tx + Math.cos(a) * u * .6, ey = ty + Math.sin(a) * u * .28 + u * .2, mx = tx + Math.cos(a) * u * .34, my = ty + Math.sin(a) * u * .36 - u * .06;
      g.fillStyle = n % 2 ? "#2b1660" : "#1f0e45"; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(mx, my - u * .06, ex, ey); g.quadraticCurveTo(mx, my + u * .12, tx, ty + u * .04); g.fill();
      g.strokeStyle = "#8f63dc"; g.lineWidth = Math.max(.6, u * .012); g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(mx, my - u * .06, ex, ey); g.stroke();
    }
    g.fillStyle = "#150a30"; g.beginPath(); g.arc(tx - u * .04, ty + u * .05, u * .045, 0, TAU); g.arc(tx + u * .05, ty + u * .06, u * .045, 0, TAU); g.fill();
  } else if (k === "lamp") {
    const h = u * 1.6, lx = x - side * u * .4;
    g.strokeStyle = "#6a52a6"; g.lineWidth = Math.max(1, u * .035);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.lineTo(lx, y - h); g.stroke();
    const gl = g.createRadialGradient(lx, y - h, 0, lx, y - h, u * .5 + 1);
    gl.addColorStop(0, "#ffd98acc"); gl.addColorStop(1, "#ffd98a00");
    g.fillStyle = gl; g.fillRect(lx - u, y - h - u, u * 2, u * 2);
  } else if (k === "block") {
    const h = u * (1.5 + r * 1.6), w = u * .8, bx = side > 0 ? x + u * .15 : x - u * .15 - w;
    g.fillStyle = r > .5 ? "#21124e" : "#2a1960"; g.fillRect(bx, y - h, w, h);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 6; b++) if (hash(i * 31 + a * 7 + b) > .45) {
      g.fillStyle = hash(i + a + b * 3) > .5 ? "#f2c464" : "#a88be0";
      g.fillRect(bx + w * (.1 + a * .22), y - h * (.95 - b * .14), w * .13, h * .07);
    }
  } else { // amp stack
    const w = u * .56, h = u * .95, bx = x - w / 2, sd = side > 0 ? bx - w * .14 : bx + w;
    const thump = run ? Math.pow(1 - (run.t / run.beat % 1 + 1) % 1, 3) : 0;
    g.fillStyle = "#0a0616"; g.fillRect(sd, y - h * .97, w * .14, h * .97);
    g.fillStyle = "#1c1330"; g.fillRect(bx, y - h, w, h); g.fillStyle = "#6a4fa8"; g.fillRect(bx, y - h, w, Math.max(1, h * .012));
    g.fillStyle = "#e8d9ff"; g.fillRect(bx + w * .05, y - h * .965, w * .9, h * .1); g.fillStyle = "#3b1f78";
    for (let n = 0; n < 6; n++) g.fillRect(bx + w * (.12 + n * .11), y - h * .935, w * .05, h * .045);
    g.fillStyle = thump > .3 ? "#ff5fc4" : "#8a3a78"; g.fillRect(bx + w * .84, y - h * .935, w * .05, h * .04);
    g.fillStyle = "#2b2142"; g.fillRect(bx + w * .05, y - h * .83, w * .9, h * .79);
    for (const [a, b] of [[.28, .62], [.72, .62], [.28, .24], [.72, .24]]) {
      const X = bx + w * a, Y = y - h * b, q = w * (.18 + thump * .02);
      g.fillStyle = "#6a4fa8"; g.beginPath(); g.arc(X, Y, q * 1.08, 0, TAU); g.fill(); g.fillStyle = "#0d0818"; g.beginPath(); g.arc(X, Y, q, 0, TAU); g.fill();
      g.fillStyle = "#30224f"; g.beginPath(); g.arc(X, Y, q * .72, 0, TAU); g.fill(); g.fillStyle = thump > .3 ? "#c08bff" : "#15101f"; g.beginPath(); g.arc(X, Y, q * .32, 0, TAU); g.fill();
    }
  }
}
const signs = {};
function sign(text) {
  if (signs[text]) return signs[text];
  const c = document.createElement("canvas"); c.width = 52; c.height = 25; const k = c.getContext("2d"), lines = [""];
  k.fillStyle = "#f3ecff"; k.fillRect(0, 0, 52, 25); k.fillStyle = "#3b1f78"; k.fillRect(1, 1, 50, 23);
  text.split(" ").forEach(q => { const L = lines[lines.length - 1]; if (L && (L + " " + q).length > 11) lines.push(q); else lines[lines.length - 1] = L ? L + " " + q : q; });
  lines.slice(0, 3).forEach((l, i, a) => tiny(k, l, 26, 10 + Math.round((i - (a.length - 1) / 2) * 7), i % 2 ? "#ffcb4d" : "#fff"));
  return signs[text] = c;
}
function billboard(x, y, u, text) {
  const w = u * 1.35, h = w * 25 / 52, b = y - u * .55;
  g.fillStyle = "#1a1412"; g.fillRect(x - w * .35, b, u * .06, y - b); g.fillRect(x + w * .3, b, u * .06, y - b);
  g.drawImage(sign(text), Math.round(x - w / 2), Math.round(b - h), Math.round(w), Math.round(h));
}

/* ---------- car ---------- */
function shade(hex, k) { return "#" + [1, 3, 5].map(i => clamp(Math.round(parseInt(hex.substr(i, 2), 16) * k), 0, 255).toString(16).padStart(2, "0")).join(""); }
// Lexus LFA from behind, built from mirrored panels
const cars = {};
function carSprite(i) {
  if (cars[i]) return cars[i];
  const [, body, hi, shim, dark] = PAINTS[i], c = document.createElement("canvas"); c.width = 132; c.height = 80;
  const k = c.getContext("2d"); k.translate(66, 2);
  const poly = (pts, col) => { k.fillStyle = col; for (const m of [1, -1]) { k.beginPath(); pts.forEach(([x, y], n) => n ? k.lineTo(x * m, y) : k.moveTo(x * m, y)); k.fill(); } };
  const whole = (pts, col) => { k.fillStyle = col; k.beginPath(); pts.forEach(([x, y], n) => n ? k.lineTo(x, y) : k.moveTo(x, y)); [...pts].reverse().forEach(([x, y]) => k.lineTo(-x, y)); k.fill(); };
  const grad = (y0, y1, ...cs) => { const q = k.createLinearGradient(0, y0, 0, y1); cs.forEach((v, n) => q.addColorStop(n / (cs.length - 1), v)); return q; };
  poly([[43, 48], [63, 48], [63, 74], [60, 76], [46, 76], [43, 74]], "#0b0812");                       // tyres
  for (let y = 54; y < 76; y += 3) poly([[45, y], [61, y], [61, y + 1], [45, y + 1]], "#2b2438");
  whole([[0, 1], [15, 1], [22, 4], [30, 13], [40, 27], [0, 27]], grad(0, 27, hi, body, dark));          // roof and pillars
  whole([[0, 5], [16, 5], [21, 8], [32, 25], [0, 25]], grad(5, 25, "#5b7fae", "#22305a", "#0e1024"));    // rear glass
  k.fillStyle = "#cfe3ff66"; k.beginPath(); k.moveTo(-14, 5); k.lineTo(-7, 5); k.lineTo(-19, 25); k.lineTo(-29, 25); k.fill(); k.beginPath(); k.moveTo(-3, 5); k.lineTo(-1, 5); k.lineTo(-10, 25); k.lineTo(-13, 25); k.fill();
  whole([[0, 25], [36, 24], [50, 25], [59, 29], [64, 36], [65, 46], [62, 56], [56, 62], [0, 62]], grad(24, 62, hi, body, body, dark)); // wide hips
  poly([[37, 25], [50, 26], [59, 30], [63, 36], [58, 32], [48, 28]], hi); poly([[0, 28], [40, 27.5], [55, 31], [40, 29.5], [0, 30]], shim);
  poly([[56, 40], [64, 38], [65, 46], [62, 56], [58, 60]], dark + "88");
  poly([[38, 13], [41, 13], [44, 27], [40, 27]], "#1a1428");                                            // raised wing
  whole([[0, 9], [44, 9], [53, 11], [54, 16], [46, 15], [0, 14]], grad(9, 16, hi, shim, dark)); whole([[0, 14], [46, 15], [46, 16.5], [0, 16]], "#1a1428");
  poly([[31, 33], [58, 34], [61, 39], [34, 38.5]], "#1a0710"); poly([[33, 34.5], [57, 35.3], [59, 37.8], [35, 37.4]], "#ff2f35"); // slim tail lights
  poly([[36, 35.2], [43, 35.4], [43, 37], [37, 37]], "#ffd0b8"); poly([[49, 35.6], [55, 35.8], [56, 37.2], [49, 37.1]], "#ff9a86");
  poly([[34, 42], [60, 42], [59, 52], [54, 57], [38, 57]], "#08060e");                                   // corner vents
  k.fillStyle = "#4a4260"; for (let y = 43; y < 56; y += 3) for (let x = 37 + (y % 2); x < 58 - Math.max(0, y - 51); x += 4) { k.fillRect(x, y, 2, 1); k.fillRect(-x - 2, y, 2, 1); }
  poly([[60, 42], [61.5, 42], [60.5, 53], [59, 52]], hi);
  whole([[0, 36], [30, 36], [33, 55], [0, 55]], dark); whole([[0, 38], [29, 38], [29, 53], [0, 53]], "#8a6a10"); whole([[0, 39], [28, 39], [28, 52], [0, 52]], grad(39, 52, "#ffe680", "#ffc93a"));
  k.save(); k.scale(2, 2); tiny(k, CONTENT.numberPlate.slice(0, 7), 0, 20, "#1a1030"); k.restore();
  k.strokeStyle = "#8a84a8"; k.lineWidth = 1.2; k.beginPath(); k.ellipse(0, 32.5, 4.5, 2.4, 0, 0, TAU); k.stroke(); // badge
  whole([[0, 58], [50, 58], [46, 71], [0, 73]], grad(58, 73, "#1c172a", "#07050c"));                     // diffuser
  for (const x of [17, 25, 33, 41]) poly([[x, 60], [x + 1.6, 60], [x + .6, 72], [x - 1, 72]], "#5a5072");
  poly([[47, 58.5], [54, 58], [53, 60], [47, 60.5]], "#ff3b40");
  for (const [x, y] of [[-7.5, 61], [7.5, 61], [0, 69]]) { // the three stacked pipes
    k.fillStyle = "#f4f2fb"; k.beginPath(); k.arc(x, y, 6, 0, TAU); k.fill(); k.fillStyle = "#8a84a0"; k.beginPath(); k.arc(x + .6, y + .8, 5, 0, TAU); k.fill(); k.fillStyle = "#0c0914"; k.beginPath(); k.arc(x, y, 4.1, 0, TAU); k.fill();
  }
  return cars[i] = c;
}
const isHot = () => !!run && (run.streak >= 16 || run.turbo > run.t);
function drawBeams() { // headlights sweeping the road ahead
  const p1 = proj(car, 1.15), p2 = proj(car + tilt * .25, 4.2), w = half * .3, gr = g.createLinearGradient(0, p1[1], 0, p2[1]);
  gr.addColorStop(0, "#fff2d024"); gr.addColorStop(1, "#fff2d000"); g.globalCompositeOperation = "lighter"; g.fillStyle = gr;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(p1[0] + s * w * .5, p1[1]); g.lineTo(p1[0] + s * w * 1.1, p1[1]); g.lineTo(p2[0] + s * w * .9, p2[1]); g.lineTo(p2[0] - s * w * .25, p2[1]); g.fill(); }
  g.globalCompositeOperation = "source-over";
}
function drawCar() {
  const [x, y] = proj(car, 1), k = half * .7 / 132, sp = carSprite(save.paint), bob = calm ? 0 : Math.floor(wall * 11) % 2 * .7, hot = isHot();
  drawBeams();
  const ug = g.createRadialGradient(0, 0, 0, 0, 0, half * .52); ug.addColorStop(0, hot ? "#ff5fc4cc" : "#9a4dffcc"); ug.addColorStop(1, "#9a4dff00"); // underglow
  g.save(); g.translate(x, y); g.scale(1, .24); g.fillStyle = ug; g.fillRect(-half, -half, half * 2, half * 2); g.restore();
  g.fillStyle = "#04020acc"; g.beginPath(); g.ellipse(x, y, half * .34, half * .035, 0, 0, TAU); g.fill();
  g.save(); g.transform(1, tilt * .05, -tilt * .22, 1, x, y - bob); g.imageSmoothingEnabled = true;
  g.drawImage(sp, -66 * k, -75 * k, 132 * k, 80 * k); g.imageSmoothingEnabled = false;
  g.globalCompositeOperation = "lighter";
  for (const s of [-1, 1]) { const q = 17 * k, lx = s * 46 * k, ly = -37 * k, r = g.createRadialGradient(lx, ly, 0, lx, ly, q); r.addColorStop(0, "#ff304088"); r.addColorStop(1, "#ff304000"); g.fillStyle = r; g.fillRect(lx - q, ly - q, q * 2, q * 2); }
  g.globalCompositeOperation = "source-over";
  if (hot) for (const [px, py] of [[-7.5, -12], [7.5, -12], [0, -4]]) {
    const f = (13 + Math.random() * 18) * k; let n = 0;
    for (const [col, w, l] of [["#7a5cff", 5, 1], ["#ff7ad0", 3.6, .8], ["#fff6c8", 2, .5]]) { g.fillStyle = col; g.beginPath(); g.moveTo((px - w) * k, py * k); g.quadraticCurveTo((px - w * .6) * k, py * k + f * l * .6, px * k, py * k + f * l); g.quadraticCurveTo((px + w * .6) * k, py * k + f * l * .6, (px + w) * k, py * k); g.fill(); n++; }
  }
  g.restore();
}

/* ---------- notes, words, picks ---------- */
function pickShape(x, y, r) { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * .5, y + r * .7, x - r * 1.1, y - r * .3, x - r * .85, y - r * .7); g.quadraticCurveTo(x, y - r * 1.1, x + r * .85, y - r * .7); g.bezierCurveTo(x + r * 1.1, y - r * .3, x + r * .5, y + r * .7, x, y + r); g.fill(); }
function drawItems(front) {
  if (!run) return;
  for (let i = run.items.length - 1; i >= 0; i--) {
    const n = run.items[i], z = 1 + (n.t - run.t) * V;
    if (n.got || z > ZFAR || z < .6 || (z < 1) !== front) continue;
    const [x, y, p] = proj(laneX(n.s), z), u = half * p;
    g.globalAlpha = clamp((ZFAR - z) / 5, 0, 1) * (n.done ? .35 : 1);
    if (n.kind === "note") {
      const c = STRING_COL[n.s], r = u * .125;
      const hl = g.createLinearGradient(0, y - r * 3.2, 0, y); hl.addColorStop(0, c + "00"); hl.addColorStop(1, c + "66"); g.fillStyle = hl; g.fillRect(x - r * .8, y - r * 3.2, r * 1.6, r * 3.2);
      g.fillStyle = "#0007"; g.beginPath(); g.ellipse(x, y + r * .15, r * 1.1, r * .45, 0, 0, TAU); g.fill();
      g.fillStyle = shade(c, .6); g.beginPath(); g.ellipse(x, y - r * .1, r, r * .46, 0, 0, TAU); g.fill();
      g.fillStyle = c; g.beginPath(); g.ellipse(x, y - r * .32, r, r * .46, 0, 0, TAU); g.fill();
      g.fillStyle = "#fffb"; g.beginPath(); g.ellipse(x, y - r * .36, r * .5, r * .2, 0, 0, TAU); g.fill();
    } else if (n.kind === "word") {
      const c = slab(n.text), w = wordWidth(n, z), h = w * c.height / c.width, j = calm ? 0 : Math.sin(wall * 14 + n.t * 9) * u * .012;
      g.fillStyle = "#0008"; g.fillRect(x - w / 2, y - 1, w, Math.max(1, u * .05));
      g.drawImage(c, Math.round(x - w / 2 + j), Math.round(y - h - u * .05), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    } else if (n.kind === "box") {
      const r = Math.max(2, u * .15), yy = y - r * 2.3 + Math.sin(wall * 5) * r * .2;
      g.fillStyle = "#0007"; g.fillRect(x - r, y - 1, r * 2, 2);
      g.fillStyle = "#fff"; g.fillRect(x - r, yy, r * 2, r * 2);
      g.fillStyle = `hsl(${(wall * 200) % 360} 75% 55%)`; g.fillRect(x - r * .82, yy + r * .18, r * 1.64, r * 1.64);
      g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x + r * .25, yy + r * .3); g.lineTo(x - r * .5, yy + r * 1.15); g.lineTo(x - r * .02, yy + r * 1.1); g.lineTo(x - r * .25, yy + r * 1.75); g.lineTo(x + r * .5, yy + r * .85); g.lineTo(x + r * .05, yy + r * .9); g.fill();
    } else {
      const r = u * .17, yy = y - r * 1.5 + Math.sin(wall * 5) * r * .15;
      const gl = g.createRadialGradient(x, yy, 0, x, yy, r * 3 + 1); gl.addColorStop(0, "#ffe08acc"); gl.addColorStop(1, "#ffe08a00");
      g.fillStyle = gl; g.fillRect(x - r * 3, yy - r * 3, r * 6, r * 6);
      g.save(); g.translate(x, yy); g.scale(calm ? 1 : Math.cos(wall * 3) * .35 + .65, 1);
      g.fillStyle = "#b57912"; pickShape(r * .08, r * .08, r); g.fillStyle = "#ffcb4d"; pickShape(0, 0, r); g.restore();
    }
    g.globalAlpha = 1;
  }
}
// a discouraging word, as a cracked stone slab
const slabs = {};
function slab(text) {
  if (slabs[text]) return slabs[text];
  const c = document.createElement("canvas"), lines = text.toUpperCase().split(" "), w = Math.max(...lines.map(l => l.length)) * 4 + 7;
  c.width = w; c.height = lines.length * 7 + 6; const k = c.getContext("2d");
  k.fillStyle = "#0b0910"; k.fillRect(1, 0, w - 2, c.height); k.fillRect(0, 1, w, c.height - 2);
  k.fillStyle = "#4c4757"; k.fillRect(1, 1, w - 2, c.height - 2); k.fillStyle = "#6d6779"; k.fillRect(1, 1, w - 2, 1); k.fillStyle = "#2c2836"; k.fillRect(1, c.height - 3, w - 2, 2);
  lines.forEach((l, i) => tiny(k, l, w / 2, 4 + i * 7, "#ff7a6a"));
  return slabs[text] = c;
}
const WARN = 4.6, warned = () => !!run && !!run.boss && !run.boss.dead && run.t > run.boss.t - WARN && run.t < run.boss.t;
const bossUp = () => !!run && !!run.boss && !run.boss.dead && run.boss.in >= 1;
function hurtBoss(n) {
  const B = run.boss, [x, y] = proj(B.x, BOSS_Z); B.hp -= n; B.hurt = .09; run.score += 50 * n;
  shatter(x + (Math.random() - .5) * half * .6, y - half * (.3 + Math.random() * .3), 5); Sound.thud();
}
function shoot() {
  tapped = false;
  shots.push({ k: 0, s: lane, x: laneX(lane), x0: laneX(lane), z: 1.4, home: bossUp() }); cool = .16;
  if (isChug()) Sound.pew(); else Sound.zap(chordNow(run.T.chords[Math.max(0, run.sched >> 3) % 4]), lane);
}
function breakWord(n, z) {
  const [x, y] = proj(laneX(n.s), z);
  n.got = n.done = true; run.broken++; run.score += 300; run.gloom = Math.max(0, run.gloom - .2);
  shatter(x, y - half * .1 / z, 16); Sound.smash();
  showKind(CONTENT.kindWords[cur][run.kindAt++ % CONTENT.kindWords[cur].length], x);
}
function shatter(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (20 + Math.random() * 80) * HS; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: .7, col: i % 3 ? "#ffcb4d" : "#a88be0" }); } }
const BOSS_Z = 7;
const wordZ = n => 1 + (n.t - run.t) * V;
function wordWidth(n, z) { const c = slab(n.text); return Math.max(half / z * Math.max(.42, c.width / 92), HS * (z < 10 ? c.width : c.width * 10 / z)); }
function aimAt(h) { // within two strings, or anywhere the sign itself covers
  return run.items.find(n => { if (n.kind !== "word" || n.done) return false; const z = wordZ(n); return z > h.z - .6 && z < 18 && Math.abs(laneX(n.s) - h.x) < Math.max(.66, wordWidth(n, z) / 2 / (half / z) + .1); });
}
function stepShots(dt) {
  cool -= dt;
  if ((firing || tapped || demo) && cool <= 0 && run.t > 1) shoot();
  const B = run.boss;
  if (warned()) { const k = Math.floor((run.t - B.t + WARN) / .77); if (k !== B.siren) { B.siren = k; Sound.siren(k % 2); } }
  if (B && !B.dead && run.t > B.t) {
    if (!B.in) say("SHOOT IT!", 1.8); B.in = Math.min(1, B.in + dt); B.x = Math.sin((run.t - B.t) * .9) * .55; B.hurt -= dt;
    if (B.hp <= 0 || run.t >= run.last - .05) {
      B.dead = true; run.gloom = 0; run.score += 5000; shake = 1.5;
      const [x, y] = proj(B.x, BOSS_Z); shatter(x, y - half * .3, 70); Sound.smash(); Sound.strum(chordNow("A"), false, true); vib.fill(1); say(CONTENT.bossBeaten, 3);
    }
  }
  for (const h of shots) {
    const from = h.z; h.z += 24 * dt;
    if (h.home && B && !B.dead) { // every shot curves up into the boss
      h.k = clamp((h.z - 1.4) / (BOSS_Z - 1.4), 0, 1); h.x = h.x0 + (B.x - h.x0) * h.k * h.k;
      if (h.z >= BOSS_Z) { hurtBoss(2); h.gone = true; continue; }
    }
    // steer into the nearest word he is aiming at, and hit it for certain
    if (!h.aim || h.aim.done) { h.aim = aimAt(h); h.xa = h.x; h.za = h.z; }
    if (h.aim) {
      const z = wordZ(h.aim), tx = laneX(h.aim.s);
      if (!h.home) h.x = h.xa + (tx - h.xa) * clamp((h.z - h.za) / Math.max(.5, z - h.za), 0, 1);
      if (h.z >= z) { breakWord(h.aim, Math.max(1, z)); if (!h.home) h.gone = true; }
    }
  }
  shots = shots.filter(h => !h.gone && h.z < 19);
}
function drawShots() {
  for (const h of shots) {
    const [x, y0, p] = proj(h.x, h.z), y = y0 - (h.home ? half * .42 * h.k * h.k : 0), r = Math.max(h.home ? half * .06 : 1.5, half * .13 * p);
    g.lineWidth = Math.max(1, 3 * p);
    for (let i = 0; i < 3; i++) { g.strokeStyle = ["#fff", "#9ff3ff", "#59b8f0"][i]; g.beginPath(); g.arc(x, y - half * .12 * p + i * r * .45, r, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  }
}
function drawBoss() {
  const B = run && run.boss; if (!B || B.dead || run.t < B.t) return;
  const [x, y] = proj(B.x, BOSS_Z), c = slab(CONTENT.bossWord), w = Math.round(half * .8 * B.in), h = Math.round(w * c.height / c.width), by = Math.round(y - h - half * .2 + (calm ? 0 : Math.sin(wall * 3) * 3));
  if (w < 4) return;
  g.fillStyle = "#0008"; g.fillRect(x - w * .4, y, w * .8, 2);
  g.drawImage(c, Math.round(x - w / 2 + (B.hurt > 0 ? Math.random() * 4 - 2 : 0)), by, w, h);
  if (B.hurt > 0) { g.fillStyle = "#fff6"; g.fillRect(Math.round(x - w / 2), by, w, h); }
  const left = clamp(B.hp / B.max, 0, 1), hb = 5 * HS;
  g.strokeStyle = "#ffcb4d"; g.lineWidth = HS; // it cracks as he wins
  for (let i = 0; i < 9; i++) if (1 - left > i / 9) { let cx = x + (hash(i) - .5) * w * .9, cy = by + (i % 2 ? 0 : h); g.beginPath(); g.moveTo(cx, cy); for (let k = 0; k < 4; k++) { cx += (hash(i * 7 + k) - .5) * w * .16; cy += (i % 2 ? 1 : -1) * h * .14; g.lineTo(cx, cy); } g.stroke(); }
  g.fillStyle = "#f3ecff"; g.fillRect(x - w / 2 - HS, by - hb - 4 * HS, w + 2 * HS, hb + 2 * HS); g.fillStyle = "#0b0910"; g.fillRect(x - w / 2, by - hb - 3 * HS, w, hb); g.fillStyle = "#ff4a3a"; g.fillRect(x - w / 2, by - hb - 3 * HS, w * left, hb);
}
function showKind(text, x) { // a small tag that floats up in the sky
  const box = $("kinds"), el = document.createElement("span"); el.textContent = text;
  while (box.children.length > 1) box.firstChild.remove();
  for (const o of box.children) { o.up = (o.up || 0) + 38; o.style.translate = "0 " + -o.up + "px"; } // older tags make room
  box.append(el); const w = el.offsetWidth / 2 + 8;
  // in the sky, on the side the word was: never over the road
  el.style.left = clamp(innerWidth * (x < W / 2 ? .3 : .7), w, innerWidth < 700 ? innerWidth - w : (W - 55 * HS) * PX - w - 8) + "px"; el.style.top = innerHeight * (innerWidth < 700 ? .285 : .345) + "px";
  setTimeout(() => el.remove(), 1500);
}
function drawFinish(front) {
  if (!run) return;
  const z = 1 + (run.finish - run.t) * V; if (z > ZFAR || z < .45 || (z < 1) !== front) return;
  g.globalAlpha = clamp((ZFAR - z) / 6, 0, 1);
  if (!front) for (let r = 0; r < 3; r++) for (let c = 0; c < 14; c++) { // chequered strip on the road
    const z0 = z + r * .22, z1 = z0 + .22, x0 = -1 + c / 7, x1 = x0 + 1 / 7, a = proj(x0, z0), b = proj(x1, z0), d = proj(x1, z1), e = proj(x0, z1);
    g.fillStyle = (r + c) % 2 ? "#fff" : "#12091f"; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.lineTo(e[0], e[1]); g.fill();
  }
  const [xl, y, p] = proj(-1.22, z), [xr] = proj(1.22, z), u = half * p, w = xr - xl, top = y - u * 1.42, h = u * .46, q = w / 24;
  for (const x of [xl, xr]) { g.fillStyle = "#efe8ff"; g.fillRect(x - u * .05, top, u * .1, y - top); g.fillStyle = "#7a45d8"; for (let k = 0; k < 6; k++) g.fillRect(x - u * .05, top + (y - top) * (k * 2 + 1) / 12, u * .1, (y - top) / 12); }
  g.fillStyle = "#3b1f78"; g.fillRect(xl - u * .08, top, w + u * .16, h);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 24; c++) { g.fillStyle = (r + c) % 2 ? "#fff" : "#12091f"; g.fillRect(xl + c * q, top + (r ? h - q * .8 : 0), q + .5, q * .8); }
  const t = finishSign(); g.drawImage(t, xl + w * .27, top + h * .27, w * .46, h * .46);
  for (const x of [xl, xr]) { g.fillStyle = "#ffcb4d"; g.beginPath(); g.arc(x, top, u * .08, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
let fSign = null;
function finishSign() { if (!fSign) { fSign = document.createElement("canvas"); fSign.width = 25; fSign.height = 5; tiny(fSign.getContext("2d"), "FINISH", 12.5, 0, "#ffcb4d"); } return fSign; }
function confetti() {
  for (let i = 0; i < 140; i++) { const L = i % 2, a = L ? -.4 - Math.random() * 1.1 : Math.PI + .4 + Math.random() * 1.1, v = (90 + Math.random() * 190) * HS; sparks.push({ x: L ? W * .06 : W * .94, y: H * .72, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.2 + Math.random() * .6, col: ["#ffcb4d", "#ff5fc4", "#59d8f0", "#fff", "#a45cff"][i % 5] }); }
}
function burst(X, col, n) {
  const [x, y] = proj(X, 1);
  for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(), v = (40 + Math.random() * 110) * HS; sparks.push({ x, y: y - half * .15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .6, col }); }
}

/* ---------- HUD ---------- */
function drawHud() {
  if (mode !== "play" || !run) return;
  g.save(); g.scale(HS, HS);
  const r = 25, x = W / HS - r - 5, y = r + 5, k = clamp(run.needle, 0, 1), a0 = Math.PI * .75, a1 = Math.PI * 2.05;
  g.fillStyle = "#f3ecff"; g.beginPath(); g.arc(x, y, r + 1, 0, TAU); g.fill();
  g.fillStyle = "#160c2c"; g.beginPath(); g.arc(x, y, r - 1, 0, TAU); g.fill();
  for (let i = 0; i <= 9; i++) { // 0 to 9,000 rpm
    const a = a0 + (a1 - a0) * i / 9;
    g.fillStyle = i > 7 ? "#ff4a3a" : "#f3ecff"; g.fillRect(Math.round(x + Math.cos(a) * (r - 4)) - 1, Math.round(y + Math.sin(a) * (r - 4)) - 1, 2, 2);
    if (i % 3 === 0) tiny(g, "" + i, x + Math.cos(a) * (r - 10), Math.round(y + Math.sin(a) * (r - 10)) - 2, g.fillStyle);
  }
  const a = a0 + (a1 - a0) * k; g.fillStyle = "#ff6a4a";
  for (let q = 2; q < r - 6; q++) g.fillRect(Math.round(x + Math.cos(a) * q) - 1, Math.round(y + Math.sin(a) * q) - 1, 2, 2);
  tiny(g, "" + run.streak, x, y + 9, "#ffcb4d"); tiny(g, "RPM", x, y + 16, "#a88be0");
  g.fillStyle = "#160c2c"; g.fillRect(0, 0, W, 2); g.fillStyle = "#ffcb4d"; g.fillRect(0, 0, W / HS * clamp(run.t / run.end, 0, 1), 2); g.restore();
}
const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
function domHud() {
  const on = mode === "play" && !!run; $("hud").hidden = !on; if (!on) return;
  put("hudTrack", TRACKS[cur].name); put("hudScore", String(run.score).padStart(6, "0"));
  [...$("hudPicks").children].forEach((e, i) => e.classList.toggle("got", save.picks.includes(cur * 3 + i)));
  const left = Math.ceil(Math.max(run.turbo, run.magnet) - run.t);
  put("hudItem", left > 0 ? (run.turbo > run.t ? "TURBO " : "MAGNET ") + left : "");
  const touch = matchMedia("(pointer: coarse)").matches, B = run.boss;
  put("hudHint", cur === 0 && run.t < run.lead + 3 ? (matchMedia("(pointer: coarse)").matches ? "Slide your finger to steer. Hold to shoot." : "Steer: mouse or arrow keys. Shoot: hold click or space.") : B && !B.dead && run.t > B.t && run.t < B.t + 5 ? (touch ? "Hold your finger down. Every shot hits!" : "Hold click or space. Every shot hits!") : "");
  const w = warned(); $("warn").hidden = !w; $("kinds").hidden = w; if (w) put("warnText", CONTENT.bossWord + " is coming. Get ready to shoot!");
  put("flash", !w && flash && flash.life > 0 ? flash.text : "");
}
const say = (text, life = 1.2) => { flash = { text, life }; };

/* ---------- the songs: one per level ---------- */
const Song = {
  all: [], el: null, now: null, ok: false, from: 0,
  load() {
    this.all = (CONTENT.songs || []).map(m => {
      const t = { ...m, failed: !m.file, el: m.file ? new Audio(m.file) : new Audio() }; t.el.loop = true; t.el.preload = "auto";
      t.el.addEventListener("error", () => { t.failed = true; if (this.now === t) this.ok = false; });
      return t;
    });
  },
  start(i) {
    this.hold(); const t = this.all[i]; this.now = t; this.ok = !!t && !t.failed; if (!this.ok) return;
    this.el = t.el; this.from = t.start;
    const seek = () => { t.el.currentTime = t.start; };
    if (t.el.readyState) seek(); else t.el.addEventListener("loadedmetadata", seek, { once: true }); // the level waits for the song
    // his notes use only the root and fifth of the song's key, so they fit over it
    const root = Math.max(0, ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].indexOf(t.key));
    CHORDS.SONG = OPEN.map(m => { let f = 0; while (![0, 7].includes((m + f - root + 120) % 12)) f++; return f; });
    Sound.root = root; this.play();
  },
  time() { return Math.max(0, this.el.currentTime - this.from); },
  play() {
    if (!this.ok) return;
    this.el.volume = .75; this.el.play().catch(() => { this.ok = false; });
  },
  letter() { // the letter song, from the top, softly
    this.start(CONTENT.letterSong - 1); if (!this.ok) return false;
    this.el.volume = .5;
    if (this.el.paused || !navigator.userActivation || !navigator.userActivation.hasBeenActive) addEventListener("pointerdown", () => { if (mode === "ending" && this.el.paused) { this.ok = true; this.play(); this.el.volume = .5; } }, { once: true });
    return true;
  },
  duck() { // step back while he strums
    if (mode === "ending") Lullaby.duck();
    if (!this.ok || mode !== "ending") return;
    this.el.volume = .18; clearTimeout(this.back); this.back = setTimeout(() => { if (mode === "ending") this.el.volume = .5; }, 2600);
  },
  mute(m) { for (const t of this.all) t.el.muted = m; },
  hold() { if (this.el) this.el.pause(); }
};
Song.load();
const isChug = () => (CONTENT.songs[cur] || {}).style === "chug";
const chordNow = c => Song.ok ? "SONG" : c;

/* ---------- a run through one track ---------- */
// six-count patterns, used when a song's timing is filled in
const BEAT_PATS = ["0-1-2-3-", "5-4-3-2-", "1-2-4-3-", "4-3-1-2-"];
const SONG_PATS = [["0-23-4", "5-43-2", "1-23-4", "5-42-1"], ["0-1-2-345---", "5-4-3-210---", "2-3-4-543---", "3-2-1-012---"]];
function buildRun(i) {
  const T = TRACKS[i], m = Song.now, sync = Song.ok && m.bar > 0, bar = sync ? m.bar : 0, pats = sync && m.beats === 6 ? SONG_PATS[i] : sync || isChug() ? BEAT_PATS : T.pat, n = pats[0].length;
  const e8 = sync ? bar / n : 30 / T.bpm, items = [];
  let lead = 4.2;
  if (sync) { const at = m.start, first = m.firstBar; lead = first + Math.ceil((at + 3.8 - first) / bar) * bar - at; } // start on a real bar line
  // shorten the level if the recording is shorter, so the song never restarts mid-drive
  const room = sync ? Math.floor((m.length - m.start - lead - 1.8) / bar) : 99, bars = Math.max(10, Math.min(m && m.bars || T.bars, room));
  const bossBar = bars > 18 ? bars - 8 : Math.round(bars * .55); // the last stretch
  const rare = sync && m.beats === 6 ? [.4, .8][i] : sync || isChug() ? .52 : i ? .68 : .55;
  let prev = 2, picks = 0, boxes = i, words = i * 3;
  for (let b = 0; b < bars; b++) {
    const pat = pats[b % 4], chord = T.chords[b % 4], next = pats[(b + 1) % 4];
    const pickBar = b === (bars >> 2) + 1 || b === (bars >> 1) - 1 || b === bars - 4;
    const boxBar = b === 2 || b === (bars >> 1) + 1; let placed = false;
    for (let e = 0; e < n; e++) {
      const t = lead + (b * n + e) * e8;
      if (pat[e] !== "-") { prev = +pat[e]; items.push({ kind: "note", t, s: prev, chord }); continue; }
      const nx = +(pat.slice(e + 1) + next).match(/\d/)[0];
      if (pickBar && !placed && e >= 1) { items.push({ kind: "pick", t, s: clamp(prev + (prev < 3 ? 1 : -1), 0, 5), id: i * 3 + picks++ }); placed = true; }
      else if (boxBar && !placed && e >= 1) { items.push({ kind: "box", t, s: clamp(prev + (prev < 3 ? 1 : -1), 0, 5), id: boxes++ }); placed = true; }
      else if (b > 1 && hash(b * 8 + e + i * 99) > rare) {
        const opts = [0, 1, 2, 3, 4, 5].filter(s => s !== prev && s !== nx && Math.abs(s - prev) < 3);
        items.push({ kind: "word", t, s: opts[Math.floor(hash(b + e * 5) * opts.length)], text: CONTENT.badWords[words++ % CONTENT.badWords.length] });
      }
    }
  }
  const bossAt = i === TRACKS.length - 1 ? lead + bossBar * n * e8 : 1e9; let nth = 0;
  for (let k = items.length - 1; k >= 0; k--) if (items[k].kind === "word" && items[k].t > bossAt && nth++ % 2) items.splice(k, 1); // fewer words in the way
  const last = lead + bars * n * e8;
  return { T, e8, sync, bars, beat: sync ? bar / m.beats : e8 * 2, lead, items, t: 0, t0: Sound.ctx.currentTime, sched: 0, end: last + 1.7, last, finish: last + .55, crossed: false, streak: 0, best: 0, score: 0, hit: 0, total: items.filter(n => n.kind === "note").length, needle: 0, finale: false, turbo: 0, magnet: 0, count: 4, gloom: 0, broken: 0, kindAt: 0, boss: i === TRACKS.length - 1 ? { t: lead + bossBar * n * e8, in: 0, x: 0, hp: 110, max: 110, hurt: 0, dead: false } : null };
}
function startTrack(i) {
  Sound.init(); Sound.rev(); Song.start(i);
  cur = i; theme = TRACKS[i]; V = (CONTENT.songs[i] || {}).speed || 7; lane = 2; sparks = []; shots = []; $("kinds").replaceChildren(); uncheer(); cheerer.n = 0; firing = tapped = false;
  show(null); mode = "play"; resize();
  for (const c of theme.chords) for (let s = 0; s < 6; s++) Sound.string(OPEN[s] + CHORDS[c][s]);
  run = buildRun(i);
  $("pauseBtn").hidden = false;
}
function stepRun(dt) {
  let ac = Sound.ctx.currentTime - run.t0;
  if (run.sync && Song.ok) { ac = Song.time(); run.t0 = Sound.ctx.currentTime - ac; } // follow the song itself
  run.t += dt; const err = ac - run.t;
  run.t = Math.abs(err) > .15 ? ac : run.t + err * .1;
  const total = run.T.bars * 8;
  while (run.sched < total && run.lead + run.sched * run.e8 < ac + .15) {
    const when = run.t0 + run.lead + run.sched * run.e8;
    if (!Song.ok && when > Sound.ctx.currentTime - .05) Sound[isChug() ? "drift" : "soft"](run.sched, run.T.chords[(run.sched >> 3) % 4], Math.max(when, Sound.ctx.currentTime));
    run.sched++;
  }
  const c = Math.ceil((run.lead - run.t) / run.beat);
  if (c < run.count && c >= 0) { run.count = c; say(c ? "" + c : "GO!", .55); Sound.beep(!c); }
  if (demo) { const n = run.items.find(n => !n.done && n.kind !== "word"); if (n && n.t - run.t < .3) lane = n.s; }
  stepShots(dt);
  for (const n of run.items) {
    if (n.done) continue;
    if (n.t > run.t) break;
    n.done = true;
    const near = lane === n.s || Math.abs(car - laneX(n.s)) < .18;
    if (n.kind === "note") {
      if (near || run.magnet > run.t) {
        n.got = true; run.hit++; run.streak++; run.gloom = Math.max(0, run.gloom - .02); run.best = Math.max(run.best, run.streak);
        const hot = isHot(); run.score += hot ? 200 : 100;
        if (isChug()) { if (!Song.ok) Sound.root = ROOTS[n.chord] % 12; Sound.chug(n.s); } else Sound.pluck(chordNow(n.chord), n.s, { vol: Song.ok ? .45 : .7, drive: hot }); vib[n.s] = 1; burst(laneX(n.s), STRING_COL[n.s], 7); if (bossUp()) hurtBoss(1);
        if (run.streak === 16) { say("REDLINE!"); Sound.rev(); }
        else if (run.streak % 40 === 0) say("SHREDDING!");
      } else run.streak = 0;
    } else if (n.kind === "word") {
      if (Math.abs(car - laneX(n.s)) < .24) { n.got = true; run.streak = 0; run.gloom = Math.min(1, run.gloom + .34); shake = 1; Sound.crash(); cheer(); burst(laneX(n.s), "#6d6779", 14); }
    } else if (n.kind === "box") {
      if (near) { n.got = true; Sound.sparkle(); burst(laneX(n.s), "#ffffff", 20); if (n.id % 2) { run.magnet = run.t + 6; say("MAGNET!"); } else { run.turbo = run.t + 6; say("TURBO!"); Sound.rev(); } }
    } else if (near) {
      n.got = true; run.score += 1000; Sound.sparkle(); burst(laneX(n.s), "#ffcb4d", 34); say("GOLDEN PICK!");
      if (!save.picks.includes(n.id)) { save.picks.push(n.id); store(); }
    }
  }
  run.needle += (Math.min(1, .08 + Math.min(1, isHot() ? 1 : run.streak / 16) * .8 + (isHot() ? Math.sin(wall * 40) * .02 + .08 : 0)) - run.needle) * Math.min(1, dt * 7);
  if (!run.finale && run.t > run.last) { run.finale = true; if (isChug()) Sound.chug(0); else Sound.strum(chordNow(run.T.chords[0]), false, isHot()); vib.fill(1); }
  if (!run.crossed && run.t >= run.finish) { run.crossed = true; say("YOU WON!", 1.6); confetti(); Sound.sparkle(); }
  if (run.t > run.end) finish();
}
function finish() {
  save.open = Math.max(save.open, cur + 1); store();
  $("pauseBtn").hidden = true; mode = "pit";
  $("pitTitle").textContent = "YOU WON!"; // always, however it went
  $("pitStats").textContent = `${TRACKS[cur].name} complete! ` + (run.broken ? `You broke ${run.broken} bad word${run.broken > 1 ? "s" : ""} and scored ${run.score.toLocaleString()} points.` : "You made it all the way to the finish line.");
  fillPicks($("pitPicks"), [cur * 3, cur * 3 + 1, cur * 3 + 2]);
  $("nextBtn").textContent = cur < TRACKS.length - 1 ? "Next: " + TRACKS[cur + 1].name : "Finish line";
  run = null; show("pit"); $("pitTitle").focus();
}
function fillPicks(el, ids) {
  el.replaceChildren(...ids.map(id => {
    const d = document.createElement("div"), m = CONTENT.picks[id], got = save.picks.includes(id);
    d.className = got ? "pick" : "pick locked";
    if (got && m.photo) { const im = new Image(); im.src = m.photo; im.alt = ""; d.append(im); }
    d.append(got ? m.text : `You missed a golden pick on ${TRACKS[Math.floor(id / 3)].name}. It's still out there.`);
    return d;
  }));
}

/* ---------- screens ---------- */
function show(id) { for (const s of ["title", "intro", "pit", "paused", "ending"]) $(s).hidden = s !== id; }
function toTitle() {
  run = null; mode = "title"; theme = TRACKS[TRACKS.length - 1]; car = 0; lane = 2; $("pauseBtn").hidden = true; show("title"); resize();
  $("startBtn").textContent = save.open ? "Play again" : "Press start";
}
function pause() { if (mode !== "play") return; mode = "paused"; Sound.ctx.suspend(); Song.hold(); show("paused"); $("resumeBtn").focus(); }
function resume() { if (mode !== "paused") return; Sound.ctx.resume(); Song.play(); mode = "play"; show(null); }
function ending() {
  mode = "ending"; run = null; const music = Song.letter(); theme = NIGHT; resize(); show("ending");
  $("ending").scrollTop = 0; fillPicks($("endPicks"), [0, 1, 2, 3, 4, 5]);
  if (!music) Lullaby.start(); sizeGuitar(); $("greeting").focus({ preventScroll: true });
}

$("heroName").textContent = CONTENT.gameName; $("player").textContent = "Player 1: " + CONTENT.name; document.title = CONTENT.gameName;
$("greeting").textContent = CONTENT.letter.greeting; $("signoff").textContent = CONTENT.letter.signoff;
$("paras").append(...CONTENT.letter.paragraphs.map(t => { const p = document.createElement("p"); p.textContent = t; return p; }));
PAINTS.forEach(([n, c], i) => {
  const b = document.createElement("button"); b.style.setProperty("--c", c); b.setAttribute("aria-label", n); b.title = n;
  b.setAttribute("aria-pressed", i === save.paint);
  b.onclick = () => { save.paint = i; store(); [...$("paints").children].forEach((k, j) => k.setAttribute("aria-pressed", j === i)); };
  $("paints").append(b);
});
TRACKS.forEach((T, i) => { const b = document.createElement("button"); b.className = "plain"; b.textContent = "Replay " + T.name; b.onclick = () => startTrack(i); $("replays").append(b); });
$("startBtn").onclick = openGuide;
$("againBtn").onclick = () => startTrack(cur);
$("nextBtn").onclick = () => cur < TRACKS.length - 1 ? startTrack(cur + 1) : ending();
$("pauseBtn").onclick = pause; $("resumeBtn").onclick = resume;
$("quitBtn").onclick = () => { Sound.ctx.resume(); toTitle(); };
$("muteBtn").onclick = () => { const m = !Sound.muted; Sound.setMuted(m); Song.mute(m); $("muteBtn").textContent = m ? "Sound off" : "Sound on"; $("muteBtn").setAttribute("aria-pressed", m); };
document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); Song.hold(); } else if (mode === "pit") Song.play(); else if (mode === "ending") { Song.play(); if (Song.el) Song.el.volume = .5; } });

/* ---------- the guide: she explains the rules ---------- */
const guide = { i: 0, n: 0, full: "", timer: 0 };
const CURLS = [[7, 2], [12, 0], [17, 0], [21, 3], [4, 6], [24, 7], [2, 11], [26, 12], [3, 16], [25, 17], [2, 21], [26, 22], [5, 24], [23, 25]];
function curl(p, x, y, H, hi) { p(x, y + 1, 5, 3, H); p(x + 1, y, 3, 5, H); p(x + 1, y + 1, 2, 1, hi); p(x + 1, y + 2, 1, 1, hi); }
function drawMe(talk, blink, on = "me") {
  const k = $(on).getContext("2d"), m = CONTENT.me, H = m.hairColour, S = m.skin, sd = shade(S, .82), hh = shade(H, 1.7), p = (x, y, w, h, col) => { k.fillStyle = col; k.fillRect(x, y, w, h); };
  p(0, 0, 32, 32, "#5a34a8"); for (let i = 0; i < 9; i++) p(hash(i) * 32 | 0, hash(i + 40) * 20 | 0, 1, 1, "#cdb8f5");
  if (m.hair === "long") { p(7, 4, 18, 24, H); p(6, 7, 20, 20, H); p(5, 11, 22, 15, H); }
  else if (m.hair === "curly") { p(7, 4, 18, 18, H); for (const [x, y] of CURLS) curl(p, x, y, H, hh); }
  else { p(8, 4, 16, 10, H); p(7, 6, 18, 9, H); if (m.hair === "bun") { p(12, 0, 8, 4, H); p(13, 0, 3, 1, hh); } }
  p(13, 19, 6, 5, sd); p(7, 25, 18, 7, m.top); p(5, 27, 22, 5, m.top); p(11, 23, 10, 2, shade(m.top, 1.35)); p(12, 25, 1, 4, "#fff"); p(19, 25, 1, 4, "#fff");
  p(14, 28, 2, 2, "#ffd3df"); p(16, 28, 2, 2, "#ffd3df"); p(15, 30, 2, 1, "#ffd3df");
  p(9, 7, 14, 12, S); p(10, 19, 12, 1, S); p(8, 12, 1, 4, sd); p(23, 12, 1, 4, sd); p(11, 20, 10, 1, sd);
  p(8, 4, 16, 4, H); p(8, 8, 3, 4, H); p(21, 8, 3, 4, H); p(11, 8, 6, 1, H); p(11, 5, 7, 1, hh);
  if (m.hair === "curly") for (const [x, y] of [[8, 4], [12, 5], [16, 4], [20, 5], [7, 8], [21, 9]]) curl(p, x, y, H, hh);
  p(11, 11, 3, 1, H); p(18, 11, 3, 1, H);
  for (const x of [12, 18]) if (blink) p(x, 15, 2, 1, "#1a1030"); else { p(x, 13, 2, 3, "#1a1030"); p(x, 13, 1, 1, "#fff"); }
  if (m.glasses) for (const x of [10, 17]) { p(x, 12, 5, 1, "#1a1030"); p(x, 16, 5, 1, "#1a1030"); p(x, 12, 1, 5, "#1a1030"); p(x + 4, 12, 1, 5, "#1a1030"); } 
  if (m.glasses) p(15, 13, 2, 1, "#1a1030");
  p(10, 17, 2, 1, "#ff8fa0"); p(20, 17, 2, 1, "#ff8fa0");
  if (talk) { p(14, 17, 4, 2, "#7a1f35"); p(15, 18, 2, 1, "#ff8fa0"); } else { p(14, 18, 4, 1, "#7a1f35"); p(13, 17, 1, 1, "#7a1f35"); p(18, 17, 1, 1, "#7a1f35"); }
}
const cheerer = { n: 0, timer: 0, left: 0 };
function cheer() { // she pops up when a sad word gets him
  if (!CONTENT.cheers || !CONTENT.cheers.length || warned()) return;
  const el = $("cheer");
  if (!el.classList.contains("on")) { $("cheerText").textContent = CONTENT.cheers[cheerer.n++ % CONTENT.cheers.length]; el.classList.add("on"); }
  cheerer.left = 26; clearInterval(cheerer.timer);
  const step = () => { cheerer.left--; drawMe(cheerer.left > 8 && cheerer.left % 2 === 0, cheerer.left === 4, "meSmall"); if (cheerer.left <= 0 || mode === "pit" || warned()) uncheer(); };
  step(); cheerer.timer = setInterval(step, 100);
}
function uncheer() { clearInterval(cheerer.timer); $("cheer").classList.remove("on"); }
function openGuide() {
  if (!CONTENT.guide || !CONTENT.guide.length) return startTrack(0);
  Sound.init(); show("intro"); $("meName").textContent = CONTENT.me.name; sayLine(0); $("sayBox").focus();
}
function sayLine(i) {
  const L = CONTENT.guide[i]; guide.i = i; guide.n = 0;
  guide.full = matchMedia("(pointer: coarse)").matches && L.touch || L.text;
  $("sayText").textContent = ""; $("sayNext").textContent = ""; clearInterval(guide.timer);
  let tick = 0;
  guide.timer = setInterval(() => {
    tick++; const typing = guide.n < guide.full.length;
    if (typing) { guide.n = calm ? guide.full.length : guide.n + 1; $("sayText").textContent = guide.full.slice(0, guide.n); if (guide.n % 3 === 1 && guide.full[guide.n - 1] !== " ") Sound.blip(); }
    $("sayNext").textContent = typing ? "" : guide.i < CONTENT.guide.length - 1 ? "NEXT" : "LET'S GO!";
    drawMe(typing && tick % 6 < 3, tick % 90 > 85);
  }, 34);
}
function endGuide() { clearInterval(guide.timer); startTrack(0); }
$("sayBox").onclick = () => {
  if (guide.n < guide.full.length) { guide.n = guide.full.length; $("sayText").textContent = guide.full; } // first tap finishes the line
  else if (guide.i < CONTENT.guide.length - 1) sayLine(guide.i + 1);
  else endGuide();
};
$("skipBtn").onclick = endGuide;

/* ---------- steering ---------- */
function steer(e) { if (mode === "play") lane = clamp(Math.round(((e.clientX / PX - W / 2) / half) / .8 * 2.5 + 2.5), 0, 5); }
cv.addEventListener("pointerdown", e => { steer(e); firing = tapped = true; });
for (const ev of ["pointerup", "pointercancel", "blur"]) addEventListener(ev, () => { firing = false; });
addEventListener("keyup", e => { if (e.key === " ") firing = false; });
 cv.addEventListener("pointermove", steer);
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "escape" || k === "p") { mode === "paused" ? resume() : pause(); return; }
  if (mode !== "play") return;
  if (k === "arrowleft" || k === "a") lane = Math.max(0, lane - 1);
  else if (k === "arrowright" || k === "d") lane = Math.min(5, lane + 1);
  else if (k >= "1" && k <= "6") lane = +k - 1;
  else if (k === " ") { firing = true; if (!e.repeat) tapped = true; }
  else if (k === "h" && !e.repeat) Sound.horn();
  else return;
  e.preventDefault();
});

/* ---------- soft guitar under the letter ---------- */
const Lullaby = {
  timer: 0, next: 0, step: 0, vol: .26,
  start() {
    clearInterval(this.timer); this.step = 0; this.next = 0; this.vol = .26;
    if (!Sound.ctx) addEventListener("pointerdown", () => Sound.init(), { once: true });
    this.timer = setInterval(() => {
      if (mode !== "ending") return clearInterval(this.timer);
      if (!Sound.ctx || Sound.ctx.state !== "running") return;
      const now = Sound.ctx.currentTime; if (this.next < now) this.next = now + .1;
      while (this.next < now + .4) { this.play(this.step++, this.next); this.next += .33; }
    }, 120);
  },
  play(n, when) { // a slow fingerpicked pattern, eight to a bar
    const ch = ["G", "Em", "C", "D", "G", "C", "Am", "D"][(n >> 3) % 8], s = [0, 3, 4, 5, 2, 4, 3, 4][n % 8];
    Sound.pluck(ch, s, { when, vol: this.vol }); if (n % 8 === 0) Sound.pad(ch, when, 2.8, this.vol * .16);
  },
  duck() { this.vol = .06; clearTimeout(this.back); this.back = setTimeout(() => { this.vol = .26; }, 2600); }
};

/* ---------- encore guitar ---------- */
const gc = $("guitar"), gg = gc.getContext("2d"), gv = [0, 0, 0, 0, 0, 0];
let chord = "G", lastY = null, GW = 0; const GH = 270, sy = s => 45 + s * 36;
["G", "D", "Em", "C", "Am", "F", "A", "E"].forEach(c => {
  const b = document.createElement("button"); b.textContent = c; b.setAttribute("aria-pressed", c === chord);
  b.onclick = () => { chord = c; [...$("chords").children].forEach(k => k.setAttribute("aria-pressed", k.textContent === c)); Sound.init(); Song.duck(); Sound.strum(c); gv.fill(1); };
  $("chords").append(b);
});
function sizeGuitar() { const d = Math.min(devicePixelRatio || 1, 2); GW = gc.clientWidth; gc.width = GW * d; gc.height = GH * d; gg.setTransform(d, 0, 0, d, 0, 0); }
addEventListener("resize", () => { if (mode === "ending") sizeGuitar(); });
const twang = s => { Sound.init(); Song.duck(); Sound.pluck(chord, s, { vol: .6 }); gv[s] = 1; };
gc.addEventListener("pointerdown", e => { gc.setPointerCapture(e.pointerId); lastY = e.offsetY; for (let s = 0; s < 6; s++) if (Math.abs(sy(s) - lastY) < 14) twang(s); });
gc.addEventListener("pointermove", e => {
  if (lastY === null) return; const y = e.offsetY;
  const hit = [0, 1, 2, 3, 4, 5].filter(s => (sy(s) > lastY && sy(s) <= y) || (sy(s) < lastY && sy(s) >= y));
  hit.forEach(twang); lastY = y;
});
for (const ev of ["pointerup", "pointercancel"]) gc.addEventListener(ev, () => { lastY = null; });
gc.addEventListener("keydown", e => {
  if (e.key === " ") { e.preventDefault(); Sound.init(); Song.duck(); Sound.strum(chord); gv.fill(1); }
  else if (e.key >= "1" && e.key <= "6") twang(+e.key - 1);
});
function drawGuitar(dt) {
  gg.fillStyle = "#4a2a8c"; gg.fillRect(0, 0, GW, GH);
  gg.strokeStyle = "#7a52c866"; gg.lineWidth = 2; for (let i = 0; i < 14; i++) { gg.beginPath(); gg.moveTo(0, i * 21 + 6); gg.bezierCurveTo(GW * .3, i * 21 - 6, GW * .6, i * 21 + 20, GW, i * 21 + 4); gg.stroke(); }
  const cx = GW / 2, cy = GH / 2;
  gg.fillStyle = "#f3ecff"; gg.beginPath(); gg.arc(cx, cy, 118, 0, TAU); gg.fill();
  gg.fillStyle = "#8257d6"; gg.beginPath(); gg.arc(cx, cy, 113, 0, TAU); gg.fill();
  gg.fillStyle = "#f3ecff"; gg.beginPath(); gg.arc(cx, cy, 104, 0, TAU); gg.fill();
  gg.fillStyle = "#1a0e0a"; gg.beginPath(); gg.arc(cx, cy, 101, 0, TAU); gg.fill();
  for (let s = 0; s < 6; s++) {
    gv[s] *= Math.exp(-dt * 2.6);
    gg.strokeStyle = s < 3 ? "#cdb8f5" : "#ffffff"; gg.lineWidth = 4.4 - s * .55;
    gg.beginPath(); gg.moveTo(0, sy(s)); gg.quadraticCurveTo(cx, sy(s) + Math.sin(wall * (60 + s * 9)) * gv[s] * 15, GW, sy(s)); gg.stroke();
  }
}

/* ---------- main loop ---------- */
let then = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - then) / 1000); watchSpeed(now - then); then = now;
  if (mode === "paused") return;
  wall += dt;
  const moving = mode === "play" ? V : mode === "ending" ? 0 : 2.4;
  dist += moving * dt;
  curve = Math.sin(dist * .021) * .7 + Math.sin(dist * .047) * .3; heading += curve * moving * dt * .05;
  if (mode === "play") stepRun(dt); else car = mode === "title" ? Math.sin(wall * .5) * .25 : car;
  if (mode === "play") { const d = laneX(lane) - car; car += d * Math.min(1, dt * 15); tilt += (clamp(d * 2, -1, 1) - tilt) * Math.min(1, dt * 12); }
  else tilt *= .9;
  for (let s = 0; s < 6; s++) vib[s] *= Math.exp(-dt * 5);
  shake *= Math.exp(-dt * 7); if (flash) flash.life -= dt;

  g.save();
  if (!calm && shake > .02) g.translate((Math.random() - .5) * 6 * shake, (Math.random() - .5) * 5 * shake);
  drawSky(); drawGround(); drawRoad(); drawProps(); drawFinish(false); drawItems(false); drawBoss(); drawShots(); drawCar(); drawItems(true); drawFinish(true);
  for (const p of sparks) { p.life -= dt; p.vy += 240 * HS * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = clamp(p.life * 2, 0, 1); g.fillStyle = p.col; g.fillRect(p.x | 0, p.y | 0, 2 * HS, 2 * HS); }
  g.globalAlpha = 1; sparks = sparks.filter(p => p.life > 0);
  if (theme.rain) {
    g.strokeStyle = "#bfe0e64d"; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < (calm ? 25 : 110); i++) { const x = hash(i) * (W + 10), y = (hash(i + 50) * H + wall * (240 + hash(i) * 130)) % H; g.moveTo(x, y); g.lineTo(x - 2, y + 7); }
    g.stroke();
  }
  if (!calm && isHot()) {
    g.strokeStyle = "#fff2c866"; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = Math.max(W, H) * (.42 + Math.random() * .2), l = 16 + Math.random() * 30; g.moveTo(W / 2 + Math.cos(a) * r, hor + Math.sin(a) * r); g.lineTo(W / 2 + Math.cos(a) * (r + l), hor + Math.sin(a) * (r + l)); }
    g.stroke();
  }
  g.restore();
  if (detail < 3) glow(); crunch(); drawHud(); domHud();
  if (mode === "ending") drawGuitar(dt);
}
if (location.hash === "#new") { save.open = 0; save.picks = []; store(); } // a fresh game, with every pick hidden again
resize(); toTitle();
if (location.hash === "#ending") ending();
requestAnimationFrame(frame);
