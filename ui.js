// ui.js
'use strict';
/* ====== Tông Môn Tu Tiên — Giao diện & Bảng Đệ Tử ====== */
const avgStat = d => Math.floor(STAT_DEFS.reduce((s, [k]) => s + d[k], 0) / STAT_DEFS.length);
const gradeOf = d => { const a = avgStat(d); return GRADES.find(g => a >= g[0])[1]; };
const initials = name => { const p = name.trim().split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
function avatarFail(im) { const p = document.createElement('div'); p.className = 'r-av ph'; p.textContent = im.alt; im.replaceWith(p); }

/* ---------- Pop-up Công trình (nút #btn-build) ---------- */
function buildMenu() { const b = $('#btn-build'); if (b) b.onclick = openBuildMenu; }
function buildImgFail(im) { const p = document.createElement('div'); p.className = 'bm-ph'; p.textContent = im.alt; im.replaceWith(p); }
function openBuildMenu() {
  const items = BUILDINGS.map(b => `<div class="bm-item">
      <img class="bm-img" src="${b.file}" alt="${b.name[0]}" onerror="buildImgFail(this)">
      <div><div class="bm-name">${b.name}<span class="bm-size">${b.w}×${b.h} ô</span></div><div class="bm-desc">${b.desc}</div></div>
      <button type="button" class="bm-pick" data-id="${b.id}" onclick="pickBuilding('${b.id}')"${S.stone >= b.cost ? '' : ' disabled'}>${b.cost} 💎</button>
    </div>`).join('');
  openModal(`<h2>Công trình</h2><div class="sub">Linh Thạch: <b id="bm-stone">${S.stone}</b> 💎 — chọn công trình, rồi chạm vào bản đồ để đặt.</div><div id="bm-list">${items}</div>`);
}
function pickBuilding(id) {
  const b = BMAP[id];
  if (!b || S.stone < b.cost) return;
  closeModal(); setBuild(b);
}

function openModal(html) {
  $('#modal-box').innerHTML = `<button class="close" onclick="closeModal()" aria-label="Đóng">✕</button>${html}`;
  $('#modal').classList.remove('hidden');
}
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });

function hiddenTraitLabel(d) {
  if (!d.hiddenTrait) return 'Không có';
  if (!d.hiddenRevealed) return '???';
  return `${d.hiddenTrait.name} — ${d.hiddenTrait.desc}`;
}

function ageHTML(d) {
  const left = d.lifespanMax - d.age;
  return `${d.age} / ${d.lifespanMax} năm` + (left < LIFESPAN_WARN_YEARS ? ` <span style="color:#ff6b5a">⚠ còn ${left} năm</span>` : '');
}

function homeLabel(d) {
  if (!d.home) return 'Chưa có nhà';
  return d.home.def.name + (d.home.def !== RESIDENCE_TIERS[d.rank] ? ' (chờ nâng cấp)' : '');
}

function openDisciple(d) {
  S.selected = d;
  const opts = kind => {
    const cur = d.equip[kind], list = Object.keys(EQUIP).filter(n => EQUIP[n].kind === kind && (S.inv[n] > 0 || n === cur));
    return `<option value="">— Không —</option>` + list.map(n =>
      `<option ${n === cur ? 'selected' : ''} value="${n}">${n} (+${EQUIP[n].p} CL${EQUIP[n].w ? ', +' + EQUIP[n].w + ' NT' : ''})${n === cur ? '' : ' ×' + S.inv[n]}</option>`
    ).join('');
  };
  const inspectBtn = (!d.hiddenRevealed && d.hiddenTrait)
    ? `<button type="button" onclick="inspectDisciple(${d.id})">Giám định (${INSPECT_STONE_COST} 💎 / ${INSPECT_WU_COST} NT)</button>`
    : '';
  openModal(`<h2>${d.name}</h2><div class="sub">${d.gender === 'male' ? 'Nam' : 'Nữ'} · <span id="m-rank"></span></div>
    <div id="m-live"></div>
    <div class="row"><span>Tư chất</span><b>${d.talent ? d.talent.name : 'Bình thường'}</b></div>
    <div class="row"><span>Thuộc tính ẩn</span><b id="m-hidden">${hiddenTraitLabel(d)}</b></div>
    <div class="row"><span>Tuổi / Thọ nguyên</span><b id="m-age">${ageHTML(d)}</b></div>
    <div class="row"><span>Nhà ở hiện tại</span><b id="m-home">${homeLabel(d)}</b></div>
    <div class="row"><span>Cấp nhà theo chức vị</span><b id="m-homereq">${RESIDENCE_TIERS[d.rank].name}</b></div>
    ${inspectBtn ? `<div class="row">${inspectBtn}</div>` : ''}
    <div class="row">Trang phục / chức vị</div>
    <div class="chips">${RANKS.map((r, i) => `<button data-rank="${i}" onclick="setRank(${d.id},${i})">${r}</button>`).join('')}</div>
    <div class="row"><span>Vũ khí</span><select onchange="equip(${d.id},'weapon',this.value)">${opts('weapon')}</select></div>
    <div class="row"><span>Pháp bảo</span><select onchange="equip(${d.id},'treasure',this.value)">${opts('treasure')}</select></div>
    <div class="row"><b>🎒 Túi đồ</b></div>
    <div class="row"><span>Linh Thạch cá nhân</span><b id="m-bag-stone"></b></div>
    <div class="row"><span>Vũ khí</span><b id="m-bag-weapon"></b></div>
    <div class="row"><span>Pháp bảo</span><b id="m-bag-treasure"></b></div>
    <div class="row" style="align-items:flex-start"><span>Vật phẩm thu thập</span><span id="m-bag-mats" style="text-align:right"></span></div>
    <div class="row"><button type="button" id="m-bag-send" onclick="transferBagToSect(${d.id})">Nộp về tông môn</button></div>`);
  liveDisciple(d);
}

function liveDisciple(d) {
  const pct = Math.floor(d.exp / d.expMax * 100);
  $('#m-live').innerHTML = `<div class="row"><span>Cảnh giới</span><b>${REALMS[d.realm]}</b></div>
    <div class="row"><span>Tu Vi (đột phá)</span><span>${d.exp}/${d.expMax} · ${pct}%</span></div><div class="bar"><i style="width:${pct}%"></i></div>
    <div class="row"><span>Ngộ Tính</span><b>${totalW(d)}</b></div><div class="row"><span>Chiến Lực</span><b>${totalP(d)}</b></div>
    <div class="row"><span>Thể lực</span><b>${Math.round(d.stamina)}%</b></div>`;
  $('#m-rank').textContent = RANKS[d.rank];
  const mh = $('#m-hidden'); if (mh) mh.textContent = hiddenTraitLabel(d);
  const mage = $('#m-age'); if (mage) mage.innerHTML = ageHTML(d);
  const bag = d.bag || { stone: 0, materials: {} };
  const setT = (sel, v) => { const el = $(sel); if (el) el.textContent = v; };
  setT('#m-bag-stone', bag.stone + ' 💎'); setT('#m-bag-weapon', d.equip.weapon || '— Không —'); setT('#m-bag-treasure', d.equip.treasure || '— Không —');
  const mats = Object.entries(bag.materials).filter(([, n]) => n > 0);
  const mm = $('#m-bag-mats'); if (mm) mm.innerHTML = mats.length ? mats.map(([n, q]) => `${n} ×${q} · ${matPrice(n)} 💎`).join('<br>') : 'Trống';
  const bs = $('#m-bag-send'); if (bs) bs.disabled = !(bag.stone > 0 || mats.length);
  const mhome = $('#m-home'); if (mhome) mhome.textContent = homeLabel(d);
  const mreq = $('#m-homereq'); if (mreq) mreq.textContent = RESIDENCE_TIERS[d.rank].name;
  document.querySelectorAll('[data-rank]').forEach(b => b.classList.toggle('on', +b.dataset.rank === d.rank));
}

function openAssemblyModal() {
  if (!S.assemblyReady || !S.candidates.length) return;
  const cards = S.candidates.map((c, idx) => {
    const g = gradeOf(c), avg = avgStat(c), ini = initials(c.name);
    return `<div class="cand-card" style="flex:1;min-width:180px;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:6px">
      <div style="display:flex;align-items:center;gap:8px">
        <img class="r-av" src="assets/nv_${c.id}.png" alt="${ini}" onerror="avatarFail(this)">
        <div><div class="r-name">${c.name}</div><div class="r-sub">${c.gender === 'male' ? 'Nam' : 'Nữ'} · ${c.age} tuổi · Hạng <b>${g}</b> (${avg})</div></div>
      </div>
      <div class="r-sub">Tư chất: <b>${c.talent.name}</b> — ${c.talent.desc}</div>
      <div class="r-sub">Thuộc tính ẩn: <b>${hiddenTraitLabel(c)}</b></div>
      <div class="r-stats">${STAT_DEFS.map(([k, n]) => `<span>${n} <b>${c[k]}</b></span>`).join('')}</div>
      <button type="button" onclick="acceptCandidate(${idx})" style="margin-top:auto">Thu nhận</button>
    </div>`;
  }).join('');
  openModal(`<h2>Đại Hội Tuyển Chọn Đệ Tử</h2><div class="sub">Chọn 1 trong 3 ứng viên để gia nhập tông môn. Sau đại hội sẽ hẹn kỳ tiếp theo sau 5 năm.</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">${cards}</div>`);
}

let rosterSig = '';
function rosterHTML() {
  if (!S.disciples.length) return '<div class="r-sub" style="padding:10px">Chưa có đệ tử. Hãy chờ Đại Hội Tuyển Chọn.</div>';
  return S.disciples.map(d => {
    const g = gradeOf(d), ini = initials(d.name);
    return `<div class="r-row" onclick="openDisciple(byId(${d.id}))" title="Xem chi tiết">
      <img class="r-av" src="assets/nv_${d.id}.png" alt="${ini}" onerror="avatarFail(this)">
      <div class="r-info"><div class="r-name">${d.name}</div>
        <div class="r-sub">${d.gender === 'male' ? 'Nam' : 'Nữ'} · ${REALMS[d.realm]} · ${RANKS[d.rank]} · ${d.talent ? d.talent.name : ''}</div>
        <div class="r-sub">Tuổi: ${ageHTML(d)} · Nhà ở: ${homeLabel(d)}</div>
        <div class="r-stats">${STAT_DEFS.map(([k, n]) => `<span>${n} <b>${d[k]}</b></span>`).join('')}</div></div>
      <div class="badge g-${g}" title="Điểm trung bình ${avgStat(d)}"><strong>${g}</strong><small>${avgStat(d)}</small></div></div>`;
  }).join('');
}
function refreshRoster(force) {
  if ($('#roster').classList.contains('hidden')) return;
  const sig = S.disciples.map(d => [d.id, d.name, d.realm, d.rank, d.hiddenRevealed ? 1 : 0, d.home ? d.home.def.id : '', d.age, d.lifespanMax, d.str, d.agi, d.intel, d.root].join()).join('|');
  if (!force && sig === rosterSig) return;
  rosterSig = sig; $('#roster-body').innerHTML = rosterHTML();
}
function toggleRoster(open) {
  const el = $('#roster'); const show = open === undefined ? el.classList.contains('hidden') : open;
  el.classList.toggle('hidden', !show); if (show) refreshRoster(true);
}

function updateUI() {
  S.rep = S.buildings.length * 5 + S.disciples.reduce((s, d) => s + d.realm * 10 + 2, 0);
  $('#s-stone').textContent = S.stone; $('#s-rep').textContent = S.rep;
  $('#s-count').textContent = S.disciples.length; $('#s-date').textContent = dateStr();
  document.querySelectorAll('.bm-pick').forEach(c => c.disabled = S.stone < BMAP[c.dataset.id].cost);
  const bms = $('#bm-stone'); if (bms) bms.textContent = S.stone;
  const btn = $('#btn-recruit');
  if (S.assemblyReady && S.candidates.length) {
    btn.disabled = false;
    btn.textContent = `Đại hội (${S.candidates.length})`;
} else {
    btn.disabled = true;
    const rem = Math.max(0, S.nextAssemblyDay - S.day);
    const yrs = Math.floor(rem / YEAR_DAYS);
    const months = Math.floor((rem % YEAR_DAYS) / 30);
    btn.textContent = yrs > 0 ? `Đại hội: ${yrs}n ${months}th` : `Đại hội: ${months}th`;
  }
  const m = $('#m-live'); if (m && S.selected) liveDisciple(S.selected);
  const wb = $('#w-body'); if (wb) wb.innerHTML = workshopHTML(wb.dataset.bid);
  refreshRoster();
}

/* ---------- Kho tông môn & Xưởng chế tác ---------- */
const listRows = (obj, fmt) => Object.entries(obj || {}).filter(([, n]) => n > 0).map(([n, q]) => fmt(n, q)).join('');
const emptyNote = '<div class="sub">Trống.</div>';
function orderRows(orders) {
  return orders.map(o => {
    const r = RECIPE_BY_ID[o.recipeId], pct = Math.floor(o.progress / o.need * 100);
    return `<div class="row" style="margin-bottom:0"><span>#${o.orderId} ${r.name}</span><span>${o.progress}/${o.need} lượt</span></div><div class="bar"><i style="width:${pct}%"></i></div>`;
  }).join('');
}
function openInventory() {
  const gear = listRows(S.inv, (n, q) => `<div class="row"><span>${n}</span><span>×${q} · +${EQUIP[n].p} Chiến Lực${EQUIP[n].w ? ', +' + EQUIP[n].w + ' Ngộ Tính' : ''}</span></div>`);
  const pills = listRows(S.potions, (id, q) => `<div class="row"><span>${RECIPE_BY_ID[id].name}</span><span>×${q} · ${recipeDesc(RECIPE_BY_ID[id])} · ${RECIPE_BY_ID[id].price} 💎</span></div>`);
  const mats = listRows(S.materials, (n, q) => `<div class="row"><span>${n}</span><span>×${q} · ${matPrice(n)} 💎/cái</span></div>`);
  const sub = t => `<h2 style="font-size:15px;margin-top:12px">${t}</h2>`;
  const total = WORKSHOPS.reduce((s, b) => s + S.sales[b].revenue, 0);
  openModal(`<h2>Kho tông môn</h2><div class="sub">Luyện Khí Điện và Luyện Đan Phòng chế tác từ nguyên liệu trong kho.</div>
    ${sub('Trang bị')}${gear || emptyNote}${sub('Đan dược thành phẩm')}${pills || emptyNote}
    ${sub('Nguyên liệu')}${mats || emptyNote}${sub('Hàng đợi chế tác')}${orderRows(S.craftQueue) || emptyNote}
    <div class="row"><span>Doanh thu bán lại cho đệ tử</span><b>${total} 💎</b></div>
    <div class="chips">${WORKSHOPS.map(b => `<button type="button" onclick="openWorkshop('${b}')">${BMAP[b].name}</button>`).join('')}</div>`);
}
function workshopHTML(bid) {
  const built = S.buildings.filter(b => b.def.id === bid).length, isPill = RECIPES[bid][0].kind === 'pill';
  const recipes = RECIPES[bid].map(r => {
    const ok = hasMats(r.inputs);
    const ins = Object.entries(r.inputs).map(([n, q]) => `${n} ×${q} (kho ${S.materials[n] || 0})`).join(', ');
    return `<div class="r-sub" style="margin:5px 0;${ok ? '' : 'opacity:.65'}"><b>${r.name}</b> — ${recipeDesc(r)} · bán ${r.price} 💎 · ${r.work} lượt${ok ? ' ✔' : ''}<br>Nguyên liệu: ${ins}</div>`;
  }).join('');
  const stock = isPill
    ? listRows(S.potions, (id, q) => `<div class="row"><span>${RECIPE_BY_ID[id].name}</span><span>×${q}</span></div>`)
    : listRows(S.inv, (n, q) => `<div class="row"><span>${n}</span><span>×${q}</span></div>`);
  const matList = Object.entries(S.materials).filter(([, n]) => n > 0).map(([n, q]) => `${n} ×${q}`).join(', ') || 'Trống';
  const sl = S.sales[bid];
  return `${built ? '' : '<div class="sub" style="color:#ff6b5a">Chưa xây công trình này — cần xây để đệ tử chế tác.</div>'}
    <div class="row"><span>Nguyên liệu trong kho</span></div><div class="sub">${matList}</div>
    <h2 style="font-size:15px;margin-top:10px">Tiến độ chế tác</h2>${orderRows(S.craftQueue.filter(o => o.building === bid)) || emptyNote}
    <h2 style="font-size:15px;margin-top:10px">Thành phẩm trong kho</h2>${stock || emptyNote}
    <div class="row"><span>Đã bán lại cho đệ tử</span><b>${sl.n} món · ${sl.revenue} 💎</b></div>
    <h2 style="font-size:15px;margin-top:10px">Công thức</h2>${recipes}`;
}
function openWorkshop(bid) {
  openModal(`<h2>${BMAP[bid].name}</h2><div class="sub">Đệ tử làm việc tại đây sẽ bán nguyên liệu dư, chế tác và mua lại thành phẩm.</div>
    <div id="w-body" data-bid="${bid}">${workshopHTML(bid)}</div>`);
}

function bindUI() {
  $('#btn-roster').onclick = () => toggleRoster();
  $('#roster-close').onclick = () => toggleRoster(false);
  $('#btn-recruit').onclick = () => openAssemblyModal();
  $('#btn-list').onclick = () => {
    openModal(`<h2>Danh sách đệ tử (${S.disciples.length})</h2><div class="sub">Chọn một đệ tử để xem thông tin</div>` +
      S.disciples.map(d => `<div class="list-item" onclick="openDisciple(byId(${d.id}))"><span>${d.name}</span><span>${REALMS[d.realm]} · ${RANKS[d.rank]}</span></div>`).join(''));
  };
  $('#btn-inv').onclick = () => openInventory();
  document.querySelectorAll('.speed button').forEach(b => b.onclick = () => {
    S.speed = +b.dataset.speed;
    document.querySelectorAll('.speed button').forEach(x => x.classList.toggle('on', x === b));
  });
}