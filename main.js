// main.js
'use strict';
/* ====== Tông Môn Tu Tiên — Logic & Vòng lặp ====== */
const ACT = {
  tang_kinh_cac: { f: 7, t: 5, fn: d => { gw(d, 5); gx(d, 15); } },
  luyen_dan_phong: { f: 8, t: 5, fn: d => { gs(d, 20); workshop(d, 'luyen_dan_phong'); } },
  tu_linh_tran: { f: 7, t: 4, fn: d => gx(d, 20) },
  luyen_khi_dien: { f: 8, t: 5, fn: d => { if (!workshop(d, 'luyen_khi_dien')) forge(d); } },
  dien_vo_truong: { f: 8, t: 5, fn: d => gp(d, 3) },
  linh_duoc_vien: { f: 8, t: 4, fn: d => { bagStone(d, 12); rollLoot(d, 'linh_duoc_vien'); } },
  linh_thu_uyen: { f: 8, t: 4, fn: d => { gp(d, 2); gx(d, 5); bagStone(d, 8); rollLoot(d, 'linh_thu_uyen'); } },
  dong_phu: { f: 7, t: 7, fn: d => gx(d, 30) },
  linh_khi_dinh: { f: 7, t: 3, fn: d => rest(d, 25) },
  dao_hoa_vien: { f: 7, t: 3, fn: d => { gx(d, 5); rest(d, 10); } },
  linh_tuyen: { f: 7, t: 3, fn: d => rest(d, 50) },
  tran_phap_bia: { f: 8, t: 3, fn: d => gw(d, 2) },
  linh_moc_kieu: { f: 0, t: 2, fn: d => rest(d, 5) },
};

// Nghỉ tại nhà của mình: hồi thể lực + Tu Vi nhẹ (tăng theo cấp nhà)
RESIDENCE_TIERS.forEach(t => ACT[t.id] = { f: 7, t: 4, fn: d => homeRest(d) });
function homeRest(d) { rest(d, 20); gx(d, 4 + d.rank * 2); }

const S = {
  stone: 600, speed: 1, day: 0, dayT: 0, rep: 0, nextId: 1,
  disciples: [], buildings: [], floats: [], fx: [], inv: { 'Kiếm gỗ': 2, 'Ngọc bội': 1 }, materials: {},
  potions: {}, craftQueue: [], craftSeq: 1, lastFundWarn: -999,
  sales: { luyen_dan_phong: { n: 0, revenue: 0 }, luyen_khi_dien: { n: 0, revenue: 0 } },
  build: null, hover: null, selected: null,
  assemblyReady: true, nextAssemblyDay: ASSEMBLY_DAYS, candidates: [],
};
const fixed = Array.from({ length: G }, () => Array(G).fill(false));
const block = Array.from({ length: G }, () => Array(G).fill(false));
const occ = Array.from({ length: G }, () => Array(G).fill(null));
function fillRect(arr, r0, r1, c0, c1, v) { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) arr[r][c] = v; }
fillRect(fixed, 18, 19, 9, 10, true);
fillRect(fixed, 1, 17, 9, 10, true);
fillRect(fixed, 9, 11, 9, 11, true);
fillRect(fixed, 1, 2, 9, 11, true);
fillRect(block, 1, 2, 9, 11, true);

const rnd = a => a[Math.floor(Math.random() * a.length)];
const rollStat = () => 20 + Math.floor(Math.random() * 51);
const dateStr = () => { const d = S.day; return `Tháng ${Math.floor(d % YEAR_DAYS / 30) + 1} · Năm ${Math.floor(d / YEAR_DAYS) + 1}`; };
const byId = id => S.disciples.find(d => d.id === id);

function log(msg, cls = '') {
  const el = $('#log'), p = document.createElement('p');
  p.innerHTML = `<span class="t">[${dateStr().replace('Tháng ', 'T').replace(' · Năm ', '/N')}]</span> <span class="${cls}">${msg}</span>`;
  el.appendChild(p); while (el.children.length > 60) el.firstChild.remove(); el.scrollTop = el.scrollHeight;
}
function floatText(d, text, color = '#ffe27a') {
  const n = S.floats.filter(f => f.d === d).length;
  S.floats.push({ d, text, color, t: 0, delay: n * .35 });
}
const totalP = d => d.power + Object.values(d.equip).reduce((s, n) => s + (n ? EQUIP[n].p : 0), 0);
const totalW = d => d.wu + Object.values(d.equip).reduce((s, n) => s + (n ? EQUIP[n].w : 0), 0);
const near = (d, id, r = 4) => S.buildings.some(b => b.def.id === id && Math.hypot(b.x + b.def.w / 2 - d.x, b.y + b.def.h / 2 - d.y) <= r);

function revealHiddenTrait(d, source) {
  if (!d.hiddenTrait || d.hiddenRevealed) return;
  d.hiddenRevealed = true;
  const ht = d.hiddenTrait;
  d.power = Math.max(0, d.power + (ht.power || 0));
  d.wu = Math.max(0, d.wu + (ht.wu || 0));
  log(`Đệ tử <b>${d.name}</b> ${source} lộ thuộc tính ẩn: <b>${ht.name}</b> (${ht.desc}).`, ht.kind === 'curse' ? '' : 'g');
}

function inspectDisciple(id) {
  const d = byId(id);
  if (!d || !d.hiddenTrait || d.hiddenRevealed) return;
  if (S.stone < INSPECT_STONE_COST || d.wu < INSPECT_WU_COST) {
    return log(`Cần ${INSPECT_STONE_COST} Linh Thạch và ${INSPECT_WU_COST} Ngộ Tính để giám định.`);
  }
  S.stone -= INSPECT_STONE_COST;
  d.wu -= INSPECT_WU_COST;
  revealHiddenTrait(d, 'được giám định và');
  openDisciple(d);
  refreshRoster(true);
}

function gx(d, v) {
  const m = 1 + (near(d, 'tu_linh_tran') ? .2 : 0) + (near(d, 'dao_hoa_vien') ? .1 : 0);
  const tm = (d.talent ? d.talent.expMult : 1) * (d.hiddenRevealed && d.hiddenTrait ? d.hiddenTrait.expMult : 1);
  v = Math.max(1, Math.round(v * m * tm)); d.exp += v; floatText(d, `+${v} Tu Vi`, '#9fe8ff');
  if (d.exp >= d.expMax) {
    if (d.realm < 3) {
      d.realm++; d.exp = 0; d.expMax = Math.round(d.expMax * 2.2);
      const targetRank = Math.min(RANKS.length - 1, d.realm);
if (targetRank > d.rank) { d.rank = targetRank; log(`<b>${d.name}</b> tự thăng lên <b>${RANKS[d.rank]}</b>!`, 'g'); }
      d.lifespanMax += REALM_LIFESPAN[d.realm] - REALM_LIFESPAN[d.realm - 1];
      ['str', 'agi', 'intel', 'root'].forEach(k => d[k] = Math.min(100, d[k] + 3));
      S.fx.push({ d, t: 0 }); log(`Đệ tử <b>${d.name}</b> đột phá <b>${REALMS[d.realm]}</b>! Thọ nguyên tăng lên ${d.lifespanMax} năm.`, 'g');
      if (!d.hiddenRevealed && d.hiddenTrait) revealHiddenTrait(d, 'đột phá và');
    } else d.exp = d.expMax;
  }
}
function gw(d, v) { d.wu = Math.max(0, d.wu + v); floatText(d, `+${v} Ngộ Tính`, '#d7a8ff'); }
function gp(d, v) { d.power = Math.max(0, d.power + v); floatText(d, `+${v} Chiến Lực`, '#ff9a8a'); }
function gs(d, v) { S.stone += v; floatText(d, `+${v} Linh Thạch`, '#ffe27a'); }
function rest(d, v) { d.stamina = Math.min(100, d.stamina + v); floatText(d, 'Thư thái', '#b6f2c8'); }
function forge(d) {
  const pool = Object.keys(EQUIP).flatMap(n => Array(EQUIP[n].rate).fill(n)), it = rnd(pool);
  S.inv[it] = (S.inv[it] || 0) + 1; floatText(d, `+1 ${it}`, '#ffd08a'); log(`Luyện Khí Điện chế ra <b>${it}</b>.`);
}

function createCandidate() {
  const gender = Math.random() < .5 ? 'male' : 'female';
  const talent = rnd(TALENTS);
  const hiddenTrait = Math.random() < .8 ? rnd(HIDDEN_TRAITS) : null;
  const d = {
    id: S.nextId++, gender, name: `${rnd(SURNAMES)} ${rnd(gender === 'male' ? NAMES_M : NAMES_F)}`,
    rank: 0, realm: 0, exp: 0, expMax: 100,
    wu: 10 + Math.floor(Math.random() * 10) + (talent.wu || 0),
    power: 5 + Math.floor(Math.random() * 6) + (talent.power || 0),
    stamina: 100, equip: { weapon: null, treasure: null },
    str: rollStat(), agi: rollStat(), intel: rollStat(), root: rollStat(),
    talent, hiddenTrait, hiddenRevealed: false, home: null,
    age: 16 + Math.floor(Math.random() * 10), lifespanMax: REALM_LIFESPAN[0],
    bag: { stone: 0, materials: {} },
    x: 9.5 + Math.round(Math.random()), y: 19.5, state: 'idle', timer: .5, path: [], target: null, dir: 'down', frame: 0, anim: 0,
  };
  for (const [k, v] of Object.entries(talent.statBonus || {})) d[k] = Math.min(100, d[k] + v);
  return d;
}

function triggerAssembly() {
  S.candidates = [createCandidate(), createCandidate(), createCandidate()];
  S.assemblyReady = true;
  log('<b>Đại Hội Tuyển Chọn</b> đã mở! Có 3 ứng viên đang chờ thu nhận.', 'g');
}

function acceptCandidate(idx) {
  if (!S.assemblyReady || !S.candidates[idx]) return;
  const chosen = S.candidates[idx];
  chosen.x = 9.5 + Math.round(Math.random());
  chosen.y = 19.5;
  chosen.state = 'idle';
  chosen.timer = .5;
  chosen.path = [];
  chosen.target = null;
  chosen.rank = 0; chosen.home = null;
  S.disciples.push(chosen);
  S.candidates = [];
  S.assemblyReady = false;
  S.nextAssemblyDay = S.day + ASSEMBLY_DAYS;
  closeModal();
  refreshRoster(true);
  log(`Đệ tử <b>${chosen.name}</b> (${chosen.talent.name}) được thu nhận vào tông môn. Đại hội tiếp theo sau 5 năm.`, 'g');
  assignHomes();
  if (!chosen.home) {
    log(S.buildings.some(b => b.def.res)
      ? `Chưa còn <b>Nhà Gỗ</b> trống cho <b>${chosen.name}</b> — hãy xây thêm.`
      : 'Tông môn chưa có <b>Nhà Gỗ</b> nào — hãy xây để đệ tử có chỗ ở và tu luyện.');
  }
}

/* ---------- Túi đồ cá nhân ---------- */
function bagStone(d, v) { d.bag.stone += v; floatText(d, `+${v} Linh Thạch (túi)`, '#ffe27a'); }
function rollLoot(d, buildingId) {
  for (const it of LOOT_ITEMS[buildingId] || []) {
    if (Math.random() >= it.chance) continue;
    const q = it.min + Math.floor(Math.random() * (it.max - it.min + 1));
    d.bag.materials[it.name] = (d.bag.materials[it.name] || 0) + q;
    floatText(d, `+${q} ${it.name}`, '#b6f2c8');
  }
}
function moveBagToSect(d) {
  d.bag = d.bag || { stone: 0, materials: {} };
  const stone = d.bag.stone, mats = Object.entries(d.bag.materials).filter(([, n]) => n > 0);
  S.stone += stone;
  mats.forEach(([n, q]) => S.materials[n] = (S.materials[n] || 0) + q);
  d.bag.stone = 0; d.bag.materials = {};
  return { stone, mats };
}
function transferBagToSect(id) {
  const d = byId(id); if (!d) return;
  const { stone, mats } = moveBagToSect(d);
  if (!stone && !mats.length) return log(`Túi đồ của <b>${d.name}</b> đang trống.`);
  const parts = [stone ? `${stone} Linh Thạch` : '', mats.length ? mats.map(([n, q]) => `${n} ×${q}`).join(', ') : ''].filter(Boolean);
  log(`<b>${d.name}</b> nộp về tông môn ${parts.join(' và ')}.`, 'g');
  if ($('#m-live') && S.selected === d) liveDisciple(d);
}
function inheritEstate(d) {                   // đệ tử tọa hóa: túi đồ và trang bị về kho tông môn
  const { stone, mats } = moveBagToSect(d);
  let eq = 0;
  for (const k of Object.keys(d.equip)) { const n = d.equip[k]; if (n) { S.inv[n] = (S.inv[n] || 0) + 1; d.equip[k] = null; eq++; } }
  if (stone || mats.length || eq) log(`Di vật của <b>${d.name}</b> được thu về kho tông môn.`);
}

/* ---------- Thu mua nguyên liệu — Chế tác — Bán lại ---------- */
const hasMats = inputs => Object.entries(inputs).every(([n, q]) => (S.materials[n] || 0) >= q);

// Đệ tử bán nguyên liệu dư trong túi cho tông môn (trừ S.stone, cộng vào S.materials); thiếu tiền thì bỏ qua
function sellMaterials(d) {
  if (!d.bag) return;
  let earned = 0, blocked = false; const sold = [];
  for (const [n, q] of Object.entries(d.bag.materials)) {
    const p = matPrice(n); let k = 0;
    while (k < q && S.stone >= p) { S.stone -= p; k++; }
    if (k < q) blocked = true;
    if (k) { d.bag.materials[n] -= k; S.materials[n] = (S.materials[n] || 0) + k; d.bag.stone += k * p; earned += k * p; sold.push(`${n} ×${k}`); }
  }
  if (earned) { floatText(d, `Bán +${earned} 💎`, '#ffe27a'); log(`<b>${d.name}</b> bán nguyên liệu cho tông môn (${sold.join(', ')}), nhận ${earned} 💎.`); }
  if (blocked && S.day - S.lastFundWarn >= 30) { S.lastFundWarn = S.day; log('Tông môn thiếu Linh Thạch, bỏ qua một phần thu mua nguyên liệu.'); }
}
function startOrder(bid) {
  const ok = RECIPES[bid].filter(r => hasMats(r.inputs));
  if (!ok.length) return null;
  const r = rnd(ok);
  for (const [n, q] of Object.entries(r.inputs)) S.materials[n] -= q;      // trừ ngay, không bao giờ âm
  const o = { orderId: S.craftSeq++, building: bid, recipeId: r.id, progress: 0, need: r.work };
  S.craftQueue.push(o);
  log(`Xưởng bắt đầu chế tác <b>${r.name}</b> (đơn #${o.orderId}).`);
  return o;
}
function completeOrder(o) {
  const r = RECIPE_BY_ID[o.recipeId];
  S.craftQueue = S.craftQueue.filter(x => x !== o);
  if (r.kind === 'pill') S.potions[r.id] = (S.potions[r.id] || 0) + 1; else S.inv[r.item] = (S.inv[r.item] || 0) + 1;
  log(`Đơn #${o.orderId}: <b>${r.name}</b> đã chế tác xong.`, 'g');
}
// Một lượt làm việc tại xưởng: bán NL dư → chế tác → có thể mua lại thành phẩm. Trả về true nếu có chế tác.
function workshop(d, bid) {
  sellMaterials(d);
  const cap = Math.max(1, S.buildings.filter(b => b.def.id === bid).length);
  if (S.craftQueue.filter(o => o.building === bid).length < cap) startOrder(bid);
  const o = S.craftQueue.find(x => x.building === bid);
  let crafted = false;
  if (o) {
    o.progress++; crafted = true;
    floatText(d, `Chế tác ${o.progress}/${o.need}`, '#ffd08a');
    if (o.progress >= o.need) completeOrder(o);
  }
  if (Math.random() < .5) shopBuy(d, bid);
  return crafted;
}
function payToSect(d, price) {        // trả bằng Linh Thạch cá nhân, thiếu thì quy đổi nguyên liệu trong túi
  const mats = Object.entries(d.bag.materials).filter(([, n]) => n > 0).sort((a, b) => matPrice(a[0]) - matPrice(b[0]));
  const worth = mats.reduce((s, [n, q]) => s + matPrice(n) * q, 0);
  if (d.bag.stone + worth < price) return false;
  let need = price; const take = Math.min(d.bag.stone, need); d.bag.stone -= take; need -= take;
  for (const [n, q] of mats) {
    if (need <= 0) break;
    const p = matPrice(n), k = Math.min(q, Math.ceil(need / p));
    d.bag.materials[n] -= k; S.materials[n] = (S.materials[n] || 0) + k; need -= k * p;
  }
  S.stone += price; return true;
}
const gearScore = n => EQUIP[n].p + EQUIP[n].w;
function wantsPill(d, r) {
  const e = r.effect;
  if (e.exp) return d.realm < 3 && d.exp < d.expMax * .9;
  if (e.stamina) return d.stamina < 60;
  if (e.life) return d.lifespanMax - d.age <= 40;
  if (e.wu) return d.wu < 60;
  return false;
}
function wantsGear(d, r) { const cur = d.equip[EQUIP[r.item].kind]; return !cur || gearScore(r.item) > gearScore(cur); }
function usePill(d, r) {
  const e = r.effect;
  if (e.exp) gx(d, e.exp);
  if (e.stamina) { d.stamina = Math.min(100, d.stamina + e.stamina); floatText(d, `+${e.stamina} Thể lực`, '#b6f2c8'); }
  if (e.life) { d.lifespanMax += e.life; floatText(d, `+${e.life} Thọ nguyên`, '#ffd08a'); }
  if (e.wu) gw(d, e.wu);
}
function shopBuy(d, bid) {
  if (!d.bag) return false;
  const cand = RECIPES[bid].filter(r => r.kind === 'pill'
    ? (S.potions[r.id] || 0) > 0 && wantsPill(d, r)
    : (S.inv[r.item] || 0) > 0 && wantsGear(d, r));
  if (!cand.length) return false;
  const r = rnd(cand);
  if (!payToSect(d, r.price)) return false;
  S.sales[bid].n++; S.sales[bid].revenue += r.price;
  if (r.kind === 'pill') {
    S.potions[r.id]--; usePill(d, r);
    log(`<b>${d.name}</b> mua và dùng <b>${r.name}</b> (${r.price} 💎).`);
  } else {
    const kind = EQUIP[r.item].kind, cur = d.equip[kind];
    S.inv[r.item]--; if (cur) S.inv[cur] = (S.inv[cur] || 0) + 1;
    d.equip[kind] = r.item;
    log(`<b>${d.name}</b> mua và trang bị <b>${r.item}</b> (${r.price} 💎).`);
  }
  return true;
}
// Đi ngang xưởng: thỉnh thoảng ghé mua thành phẩm
function passBy(d, dt) {
  if (d.state === 'act' || !d.bag || !S.buildings.length) return;
  if ((d.shopT = (d.shopT || 0) - dt) > 0) return;
  d.shopT = 3 + Math.random() * 3;
  const b = S.buildings.find(x => RECIPES[x.def.id] && Math.hypot(x.x + x.def.w / 2 - d.x, x.y + x.def.h / 2 - d.y) <= x.def.w / 2 + 2);
  if (b && Math.random() < .4) shopBuy(d, b.def.id);
}

/* ---------- Thọ nguyên & tử vong ---------- */
function passAway(d) {
  inheritEstate(d);
  S.disciples = S.disciples.filter(x => x !== d);
  if (d.home) { d.home.owner = null; d.home = null; }
  if (S.selected === d) {
    if (!$('#modal').classList.contains('hidden') && $('#m-live')) closeModal();
    S.selected = null;
  }
  log(`Đệ tử <b>${d.name}</b> (${REALMS[d.realm]}) đã tọa hóa, hưởng thọ ${d.age} tuổi.`);
  assignHomes();
  refreshRoster(true);
}
function yearlyAging() {
  for (const d of [...S.disciples]) {
    d.age++;
    if (d.age >= d.lifespanMax) passAway(d);
    else if (d.lifespanMax - d.age === LIFESPAN_WARN_YEARS) log(`Thọ nguyên của <b>${d.name}</b> chỉ còn ${LIFESPAN_WARN_YEARS} năm.`);
  }
}

/* ---------- Nhà ở theo cấp ---------- */
function setFootprint(b, on) {
  for (let r = b.y; r < b.y + b.def.h; r++) for (let c = b.x; c < b.x + b.def.w; c++) { occ[r][c] = on ? b : null; block[r][c] = on; }
}
function assignHomes() {
  for (const d of S.disciples) {
    if (d.home) continue;
    const b = S.buildings.find(x => x.def.res && !x.owner);
    if (!b) break;
    b.owner = d; d.home = b;
    log(`<b>${d.name}</b> nhận <b>${b.def.name}</b> làm chỗ ở.`);
    upgradeResidence(d, true);
  }
}
function upgradeResidence(d, quiet) {
  const b = d.home; if (!b) return;
  const def = RESIDENCE_TIERS[d.rank], old = b.def;
  if (def === old) return;
  const resized = def.w !== old.w || def.h !== old.h;
  let spot = [b.x, b.y];
  if (resized) {
    setFootprint(b, false);
    const dw = def.w - old.w, dh = def.h - old.h;
    spot = [[b.x, b.y], [b.x - (dw >> 1), b.y - dh], [b.x - dw, b.y - dh], [b.x - dw, b.y], [b.x, b.y - dh]]
      .find(([x, y]) => canPlace(def, x, y)) || null;
    if (!spot) setFootprint(b, true);            // không đủ chỗ: trả lại ô cũ
  }
  if (!spot) {
    if (!quiet) log(`Không đủ chỗ trống để nâng cấp nhà của <b>${d.name}</b> thành ${def.name}.`);
    return;
  }
  b.def = def; b.x = spot[0]; b.y = spot[1];
  if (resized) setFootprint(b, true);
  log(`Nhà của <b>${d.name}</b> được nâng cấp thành <b>${def.name}</b>.`, 'g');
}
function monthlyHousing() {
  S.disciples.forEach(d => { if (d.home && d.home.def !== RESIDENCE_TIERS[d.rank]) upgradeResidence(d, true); });
  const homeless = S.disciples.filter(d => !d.home);
  if (!homeless.length) return;
  log(S.buildings.some(b => b.def.res)
    ? `Có ${homeless.length} đệ tử chưa có chỗ ở — hãy xây thêm <b>Nhà Gỗ</b>.`
    : 'Tông môn chưa có <b>Nhà Gỗ</b> nào — hãy xây để đệ tử có chỗ ở và tu luyện.');
}

function bfs(sx, sy, goals) {
  const prev = new Map(), key = (x, y) => y * G + x, q = [[sx, sy]]; prev.set(key(sx, sy), null);
  const gset = new Set(goals.map(g => key(g[0], g[1])));
  while (q.length) {
    const [x, y] = q.shift();
    if (gset.has(key(x, y))) {
      const p = []; let k = key(x, y);
      while (k !== null) { p.unshift([k % G + .5, Math.floor(k / G) + .5]); k = prev.get(k); }
      return p.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= G || ny >= G || block[ny][nx] || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]);
    }
  }
  return null;
}
function edgeCells(b) {
  const out = [];
  for (let i = -1; i <= b.def.w; i++) for (let j = -1; j <= b.def.h; j++) {
    if (i >= 0 && i < b.def.w && j >= 0 && j < b.def.h) continue;
    const x = b.x + i, y = b.y + j;
    if (x >= 0 && y >= 0 && x < G && y < G && !block[y][x] && (i === -1 || i === b.def.w || j === -1 || j === b.def.h) && !((i === -1 || i === b.def.w) && (j === -1 || j === b.def.h))) out.push([x, y]);
  }
  return out;
}
function goTo(d, b) {
  const p = bfs(Math.floor(d.x), Math.floor(d.y), edgeCells(b));
  if (!p) return false; d.path = p; d.target = b; d.state = 'walk'; return true;
}
function wander(d) {
  for (let k = 0; k < 8; k++) {
    const x = Math.floor(Math.random() * G), y = 3 + Math.floor(Math.random() * 17);
    if (block[y][x]) continue; const p = bfs(Math.floor(d.x), Math.floor(d.y), [[x, y]]);
    if (p && p.length < 14) { d.path = p; d.target = null; d.state = 'walk'; return; }
  }
  d.timer = 1.5;
}
function think(d) {
  if (d.home && (d.stamina < 30 || Math.random() < .2) && goTo(d, d.home)) return;
  let pool = S.buildings.filter(b => !b.def.res);
  if (!pool.length) return wander(d);
  if (d.stamina < 30) { const r = pool.filter(b => ['linh_tuyen', 'linh_khi_dinh'].includes(b.def.id)); if (r.length) pool = r; }
  if (Math.random() < .15 || !goTo(d, rnd(pool))) wander(d);
}
function updateDisciple(d, dt) {
  d.anim += dt; passBy(d, dt);
  if (d.state === 'idle') { d.frame = 0; d.dir = 'down'; if ((d.timer -= dt) <= 0) think(d); }
  else if (d.state === 'walk') {
    const n = d.path[0];
    if (!n) { if (d.target) { d.state = 'act'; d.timer = ACT[d.target.def.id].t; } else { d.state = 'idle'; d.timer = 1 + Math.random() * 2; } return; }
    const dx = n[0] - d.x, dy = n[1] - d.y, dist = Math.hypot(dx, dy), step = 2.2 * dt;
    if (Math.abs(dx) > Math.abs(dy)) d.dir = dx < 0 ? 'left' : 'right'; else d.dir = dy < 0 ? 'up' : 'down';
    if (dist <= step) { d.x = n[0]; d.y = n[1]; d.path.shift(); } else { d.x += dx / dist * step; d.y += dy / dist * step; }
    const t = Math.floor(d.anim * 4) % 2;
    d.frame = d.dir === 'down' ? 1 + t : d.dir === 'up' ? 5 + t : d.dir === 'left' ? 3 : 4;
  } else if (d.state === 'act') {
    d.dir = 'down'; d.frame = ACT[d.target.def.id].f;
    if ((d.timer -= dt) <= 0) {
      ACT[d.target.def.id].fn(d); d.stamina = Math.max(0, d.stamina - 8);
      d.state = 'idle'; d.timer = 1 + Math.random() * 2;
    }
  }
}

function canPlace(def, x, y) {
  if (x < 0 || y < 0 || x + def.w > G || y + def.h > G) return false;
  for (let r = y; r < y + def.h; r++) for (let c = x; c < x + def.w; c++) if (fixed[r][c] || occ[r][c]) return false;
  return true;
}
function place(def, x, y) {
  if (S.stone < def.cost) return log('Không đủ Linh Thạch.');
  if (!canPlace(def, x, y)) return;
  S.stone -= def.cost; const b = { def, x, y, owner: null }; S.buildings.push(b);
  for (let r = y; r < y + def.h; r++) for (let c = x; c < x + def.w; c++) { occ[r][c] = b; block[r][c] = true; }
  log(`Đã xây <b>${def.name}</b>.`, 'g');
  if (def.res) assignHomes();
  if (S.stone < def.cost) setBuild(null);
}
function setBuild(def) {
  S.build = def; cv.classList.toggle('building', !!def);
  const h = $('#hint'); h.style.display = def ? 'flex' : 'none';
  if (def) {
    h.innerHTML = `<span>Đang xây: <b>${def.name}</b> — chạm bản đồ để đặt</span><button type="button" id="hint-cancel">Hủy</button>`;
    $('#hint-cancel').onclick = () => setBuild(null);
  }
}

function setRank(id, r) { const d = byId(id); d.rank = r; log(`<b>${d.name}</b> được phong ${RANKS[r]}.`); upgradeResidence(d); liveDisciple(d); }
function equip(id, kind, name) {
  const d = byId(id); if (!d) return;
  const cur = d.equip[kind] || null; name = name || null;
  if (name === cur) return openDisciple(d);
  if (name) {                                   // lấy đồ mới từ kho trước, rồi mới trả đồ cũ
    if (!EQUIP[name] || EQUIP[name].kind !== kind || !(S.inv[name] > 0)) { log('Trang bị này không còn trong kho.'); return openDisciple(d); }
    S.inv[name]--;
  }
  if (cur) S.inv[cur] = (S.inv[cur] || 0) + 1;
  d.equip[kind] = name; openDisciple(d);
}

/* ---------- Con trỏ: chuột + cảm ứng (kéo, chạm, pinch zoom) ---------- */
const pointers = new Map();                       // pointerId -> [x, y]
let drag = null, pinch = null;
const dragThreshold = e => e.pointerType === 'touch' ? 8 : 5;
const setHover = (px, py) => { const [wx, wy] = toWorld(px, py), T = tile(); S.hover = [Math.floor(wx / T), Math.floor(wy / T)]; };
const pinchInfo = () => { const [a, b] = [...pointers.values()]; return { dist: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; };
cv.addEventListener('pointerdown', e => {
  if (e.button === 2) return;
  const [px, py] = ptr(e); pointers.set(e.pointerId, [px, py]); cv.setPointerCapture(e.pointerId);
  if (pointers.size >= 2) {                        // hai ngón: zoom/di chuyển bản đồ, không tính là chạm
    const p = pinchInfo(); pinch = { dist: p.dist, s: cam.s, w: toWorld(p.mx, p.my) }; drag = null; return;
  }
  drag = { px, py, cx: cam.x, cy: cam.y, moved: false }; setHover(px, py);
});
cv.addEventListener('pointermove', e => {
  const [px, py] = ptr(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [px, py]);
  if (pinch && pointers.size >= 2) {
    const p = pinchInfo(); cam.s = Math.min(5, Math.max(.3, pinch.s * p.dist / pinch.dist));
    cam.x = p.mx - pinch.w[0] * cam.s; cam.y = p.my - pinch.w[1] * cam.s; return;
  }
  if (drag) {
    if (Math.hypot(px - drag.px, py - drag.py) > dragThreshold(e)) drag.moved = true;
    if (drag.moved) { cam.x = drag.cx + px - drag.px; cam.y = drag.cy + py - drag.py; }
  }
  setHover(px, py);
});
function endPointer(e, cancelled) {
  pointers.delete(e.pointerId);
  if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
  const wasDrag = !drag || drag.moved; drag = null;
  if (cancelled || wasDrag) return;
  const [px, py] = ptr(e), [wx, wy] = toWorld(px, py), T = tile();
  setHover(px, py);                                // chạm không có pointermove vẫn đặt đúng ô
  if (S.build) { const [x, y] = anchor(S.build); place(S.build, x, y); return; }
  const reach = e.pointerType === 'touch' ? 1 : .7;   // ngón tay to hơn con trỏ chuột
  let best = null, bd = 1e9;
  for (const d of S.disciples) { const dx = wx / T - d.x, dy = wy / T - (d.y - .5); const dist = Math.hypot(dx, dy); if (dist < reach && dist < bd) { best = d; bd = dist; } }
  S.selected = best;
  if (best) return openDisciple(best);
  const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
  const bd2 = tx >= 0 && ty >= 0 && tx < G && ty < G ? occ[ty][tx] : null;
  if (bd2 && RECIPES[bd2.def.id]) openWorkshop(bd2.def.id);
}
cv.addEventListener('pointerup', e => endPointer(e, false));
cv.addEventListener('pointercancel', e => endPointer(e, true));
cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') S.hover = null; });
cv.addEventListener('contextmenu', e => { e.preventDefault(); setBuild(null); });
cv.addEventListener('wheel', e => {
  e.preventDefault(); const [px, py] = ptr(e), [wx, wy] = toWorld(px, py);
  cam.s = Math.min(5, Math.max(.3, cam.s * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); cam.x = px - wx * cam.s; cam.y = py - wy * cam.s;
}, { passive: false });
addEventListener('keydown', e => { if (e.key === 'Escape') { setBuild(null); closeModal(); toggleRoster(false); } });
addEventListener('resize', resize);

let last = performance.now(), uiT = 0;
function loop(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  const sdt = dt * S.speed;
  if (sdt > 0) {
    S.dayT += sdt;
    if (S.dayT >= DAY_SECONDS) {
      S.dayT -= DAY_SECONDS; S.day++;
      if (S.day % YEAR_DAYS === 0 && S.day > 0) yearlyAging();
      if (S.day % 30 === 0) monthlyHousing();
      if (!S.assemblyReady && S.day >= S.nextAssemblyDay) triggerAssembly();
    }
    S.disciples.forEach(d => { updateDisciple(d, sdt); if (d.state === 'idle') d.stamina = Math.min(100, d.stamina + sdt * 1.5); });
    S.floats.forEach(f => { f.delay -= sdt; if (f.delay <= 0) f.t += sdt; else f.t = -1; }); S.floats = S.floats.filter(f => f.t < 1.25);
    S.fx.forEach(f => f.t += sdt); S.fx = S.fx.filter(f => f.t < 1.2);
  }
  draw();
  if ((uiT += dt) > .25) { uiT = 0; updateUI(); }
  requestAnimationFrame(loop);
}

bindUI(); buildMenu(); resize();
IMG.map.addEventListener('load', fitCam);
S.candidates = [createCandidate(), createCandidate(), createCandidate()];
log('Chào mừng Tông Chủ! Đại hội tuyển chọn năm đầu đã mở — hãy chọn 1 trong 3 ứng viên.', 'g');
openAssemblyModal();
requestAnimationFrame(loop);