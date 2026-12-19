'use strict';
/* ====== Tông Môn Tu Tiên — Vẽ & Camera ====== */
const cv = $('#game'), ctx = cv.getContext('2d');
const cam = { s: 1, x: 0, y: 0 };
const worldW = () => IMG.map.ok ? IMG.map.naturalWidth : 640;
const worldH = () => IMG.map.ok ? IMG.map.naturalHeight : 640;
const tile = () => worldW() / G;
let dpr = 1;

function resize() {
  dpr = window.devicePixelRatio || 1;
  const r = cv.getBoundingClientRect();
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  fitCam();
}
function fitCam() {
  const r = cv.getBoundingClientRect();
  cam.s = Math.min(r.width / worldW(), r.height / worldH());
  cam.x = (r.width - worldW() * cam.s) / 2;
  cam.y = (r.height - worldH() * cam.s) / 2;
}
const toWorld = (px, py) => [(px - cam.x) / cam.s, (py - cam.y) / cam.s];
function ptr(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
const anchor = def => [S.hover[0] - (def.w >> 1), S.hover[1] - (def.h >> 1)];

function drawSprite(d, T) {
  const img = IMG[d.gender], px = d.x * T, py = d.y * T, h = T * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(px, py, T * .3, T * .12, 0, 0, 7); ctx.fill();
  if (img.ok) {
    const sw = img.naturalWidth / SHEET_COLS, sh = img.naturalHeight / SHEET_ROWS, w = h * sw / sh;
    const bob = d.state === 'walk' ? Math.abs(Math.sin(d.anim * 8)) * T * .05 : 0;
    ctx.drawImage(img, Math.floor(d.frame) * sw, d.rank * sh, sw, sh, px - w / 2, py - h - bob + T * .1, w, h);
  } else {
    ctx.fillStyle = ['#999', '#4a4', '#eec', '#a6c'][d.rank];
    ctx.fillRect(px - T * .2, py - T * .8, T * .4, T * .8);
  }
  if (S.selected === d) {
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py, T * .38, T * .16, 0, 0, 7); ctx.stroke();
  }
}

function drawBuilding(b, T) {
  const x = b.x * T, y = b.y * T, w = b.def.w * T, h = b.def.h * T;
  if (b.def.img.ok) ctx.drawImage(b.def.img, x, y, w, h);
  else {
    ctx.fillStyle = b.def.color; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = '#fff'; ctx.font = `${T * .3}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(b.def.name, x + w / 2, y + h / 2, w - 6);
  }
  if (b.def.res && S.selected && S.selected.home === b) {
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
}

function draw() {
  const T = tile();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0b1511'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * cam.x, dpr * cam.y);

  if (IMG.map.ok) ctx.drawImage(IMG.map, 0, 0, worldW(), worldH());
  else {
    for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
      ctx.fillStyle = fixed[r][c] ? '#b9ad8c' : (r + c) % 2 ? '#5d9a4a' : '#63a24e';
      ctx.fillRect(c * T, r * T, T, T);
    }
  }

  if (S.build) {
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1 / cam.s; ctx.beginPath();
    for (let i = 0; i <= G; i++) {
      ctx.moveTo(i * T, 0); ctx.lineTo(i * T, G * T);
      ctx.moveTo(0, i * T); ctx.lineTo(G * T, i * T);
    }
    ctx.stroke();
    if (S.hover) {
      const [x, y] = anchor(S.build), ok = canPlace(S.build, x, y) && S.stone >= S.build.cost;
      ctx.globalAlpha = .55; if (S.build.img.ok) ctx.drawImage(S.build.img, x * T, y * T, S.build.w * T, S.build.h * T);
      ctx.globalAlpha = .45; ctx.fillStyle = ok ? '#3cff7a' : '#ff3c3c'; ctx.fillRect(x * T, y * T, S.build.w * T, S.build.h * T);
      ctx.globalAlpha = 1;
    }
  }

  const items = [
    ...S.buildings.map(b => ({ y: b.y + b.def.h - .01, f: () => drawBuilding(b, T) })),
    ...S.disciples.map(d => ({ y: d.y, f: () => drawSprite(d, T) })),
  ];
  items.sort((a, b) => a.y - b.y).forEach(i => i.f());

  for (const f of S.fx) {
    const r = f.t * T * 1.6; ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.d.x * T, (f.d.y - .6) * T, r, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.textAlign = 'center'; ctx.font = `bold ${Math.max(10, T * .3)}px "Be Vietnam Pro", sans-serif`;
  ctx.lineWidth = 3; ctx.strokeStyle = '#0b1511';
  for (const f of S.floats) {
    if (f.t < 0) continue; ctx.globalAlpha = Math.min(1, 2 - f.t * 1.6);
    const x = f.d.x * T, y = (f.d.y - 1.5) * T - f.t * T * .9;
    ctx.strokeText(f.text, x, y); ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;

  if (S.selected) {
    const d = S.selected; ctx.fillStyle = '#fff';
    ctx.strokeText(d.name, d.x * T, (d.y - 1.7) * T); ctx.fillText(d.name, d.x * T, (d.y - 1.7) * T);
  }
}