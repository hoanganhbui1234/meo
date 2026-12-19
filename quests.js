// quests.js — gắn SAU main.js và ui.js: <script src="quests.js"></script>
'use strict';
/* ====== Tông Môn Tu Tiên — Hệ thống Nhiệm Vụ (có rủi ro tụt cảnh giới / tử vong) ====== */
(function () {
  const MONTH_DAYS = 30;
  const MIN_STAMINA = 30, START_STAMINA_COST = 15, FAIL_STAMINA_COST = 20;
  const SAFE_RISK = .05;                    // risk dưới ngưỡng này: thất bại chỉ mất thể lực
  const DEATH_CAP = .35, HURT_CAP = .6;     // trần an toàn cho tỷ lệ chết / tụt cảnh giới
  const STAT_KEYS = ['str', 'agi', 'intel', 'root'];

  // risk: độ hiểm của nhiệm vụ (0–1), tăng dần theo độ khó
  // minRank / minPower chỉ áp dụng khi được khai báo
  const QUESTS = [
    { id: 'hai_duoc', name: 'Hái dược nơi sơn cốc', kind: 'Hái dược', months: 1, power: 10, risk: .03,
      stone: [25, 45], reveal: .10, loot: [{ name: 'Linh thảo', chance: .9, min: 2, max: 4 }, { name: 'Huyết liên', chance: .2, min: 1, max: 1 }] },
    { id: 'san_yeu', name: 'Săn yêu thú ngoại vi', kind: 'Săn yêu', months: 2, minPower: 20, power: 30, risk: .08,
      stone: [60, 100], reveal: .15, loot: [{ name: 'Yêu đan', chance: .6, min: 1, max: 2 }, { name: 'Da yêu thú', chance: .5, min: 1, max: 2 }] },
    { id: 'tam_su', name: 'Tầm sư học đạo', kind: 'Tầm sư', months: 2, minRank: 1, power: 20, risk: .15,
      stone: [15, 30], wu: [4, 8], reveal: .30, loot: [{ name: 'Thư tiến cử', chance: .5, min: 1, max: 1 }] },
    { id: 'co_tran', name: 'Khám phá cổ trận', kind: 'Cổ trận', months: 3, minRank: 1, minPower: 40, power: 60, risk: .35,
      stone: [120, 180], reveal: .45, loot: [{ name: 'Mảnh trận văn', chance: .8, min: 1, max: 3 }, { name: 'Trận bàn cổ', chance: .35, min: 1, max: 1 }] },
    { id: 'yeu_vuong', name: 'Truy sát yêu vương', kind: 'Săn yêu', months: 3, minRank: 2, minPower: 80, power: 110, risk: .6,
      stone: [220, 320], reveal: .30, loot: [{ name: 'Yêu vương đan', chance: .5, min: 1, max: 1 }, { name: 'Huyết yêu vương', chance: .4, min: 1, max: 2 }] },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const remain = end => { const l = Math.max(0, end - S.day); return `${Math.floor(l / MONTH_DAYS)} tháng ${l % MONTH_DAYS} ngày`; };
  const fn = (name) => (typeof window[name] === 'function' ? window[name] : null);

  function lack(d, q) {
    if (d.quest) return 'đang làm nhiệm vụ';
    if (q.minRank != null && d.rank < q.minRank) return `cần ${RANKS[q.minRank]}`;
    if (q.minPower != null && totalP(d) < q.minPower) return `cần Chiến Lực ${q.minPower}`;
    if (d.stamina < MIN_STAMINA) return 'thể lực thấp';
    return '';
  }
  const reqText = q => [q.minRank != null ? `Chức vị ≥ ${RANKS[q.minRank]}` : '', q.minPower != null ? `Chiến Lực ≥ ${q.minPower}` : '', `Thể lực ≥ ${MIN_STAMINA}`].filter(Boolean).join(' · ');
  const rewardText = q => [`${q.stone[0]}–${q.stone[1]} 💎`, q.wu ? `+${q.wu[0]}–${q.wu[1]} Ngộ Tính` : '', ...q.loot.map(l => l.name)].filter(Boolean).join(', ');

  /* ---------- Độ khó & rủi ro ---------- */
  const successChance = (d, q) => clamp(.35 + .45 * totalP(d) / q.power, .2, .97);
  function riskInfo(q) {
    const r = q.risk;
    if (r < SAFE_RISK) return { label: 'Rất thấp', color: '#8fb3a3', note: 'gần như an toàn' };
    if (r < .1) return { label: 'Thấp', color: '#b6f2c8', note: 'thất bại có thể tụt cảnh giới' };
    if (r < .2) return { label: 'Thấp–vừa', color: '#ffe27a', note: 'tụt cảnh giới, hiếm khi tử vong' };
    if (r < .4) return { label: 'Cao', color: '#ffb066', note: 'dễ tụt cảnh giới, có thể tử vong' };
    return { label: 'Rất cao', color: '#ff6b5a', note: 'nguy cơ tử vong lớn' };
  }
  // Đệ tử mạnh hơn mức khuyến nghị thì an toàn hơn; có trần an toàn
  function riskOf(d, q) {
    if (q.risk < SAFE_RISK) return { death: 0, hurt: 0 };
    const factor = clamp(1.6 - totalP(d) / q.power, .4, 1.6);
    return { death: clamp(q.risk * .5 * factor, 0, DEATH_CAP), hurt: clamp(q.risk * .8 * factor, 0, HURT_CAP) };
  }
  const expMaxFor = realm => { let e = 100; for (let i = 0; i < realm; i++) e = Math.round(e * 2.2); return e; };   // đồng bộ gx() trong main.js

  /* ---------- Phần thưởng: ưu tiên túi đồ, không có thì về kho tông môn ---------- */
  function giveStone(d, n) { if (d.bag) d.bag.stone += n; else S.stone += n; }
  function giveItem(d, name, n) {
    const store = d.bag ? d.bag.materials : (S.materials || S.inv);
    store[name] = (store[name] || 0) + n;
  }

  /* ---------- Bắt đầu ---------- */
  function start(qid) {
    const q = QUESTS.find(x => x.id === qid), sel = document.getElementById('q-sel-' + qid);
    const d = sel && byId(+sel.value);
    if (!q || !d) return;
    const why = lack(d, q);
    if (why) return log(`<b>${d.name}</b> chưa thể nhận nhiệm vụ: ${why}.`);
    d.quest = { id: q.id, name: q.name, startDay: S.day, endDay: S.day + q.months * MONTH_DAYS };
    d.stamina = Math.max(0, d.stamina - START_STAMINA_COST);
    d.state = 'idle'; d.path = []; d.target = null; d.frame = 0;
    if (S.selected === d) S.selected = null;
    log(`<b>${d.name}</b> lên đường làm nhiệm vụ <b>${q.name}</b> (${q.months} tháng).`, 'g');
    const rr = fn('refreshRoster'); if (rr) rr(true);
    render();
  }

  /* ---------- Hậu quả thất bại ---------- */
  // Modal đang mở có liên quan tới d (bảng chi tiết / danh sách có nút gọi byId(d.id))?
  function modalMentions(d) {
    const modal = document.getElementById('modal'), box = document.getElementById('modal-box');
    if (!modal || !box || modal.classList.contains('hidden')) return false;
    const h = box.innerHTML;
    return (S.selected === d && h.includes('id="m-live"')) || h.includes(`byId(${d.id})`) ||
      h.includes(`setRank(${d.id},`) || h.includes(`transferBagToSect(${d.id})`);
  }

  function kill(d, name) {
    const mentioned = modalMentions(d);
    const ie = fn('inheritEstate'); if (ie) ie(d);                      // túi đồ + trang bị về kho tông môn
    S.disciples = S.disciples.filter(x => x !== d);
    if (d.home) { d.home.owner = null; d.home = null; }
    if (Array.isArray(S.floats)) S.floats = S.floats.filter(f => f.d !== d);
    if (Array.isArray(S.fx)) S.fx = S.fx.filter(f => f.d !== d);
    if (S.selected === d) S.selected = null;
    if (mentioned) { const cm = fn('closeModal'); if (cm) cm(); }
    log(`<b>${d.name}</b> (${REALMS[d.realm]}) đã tử trận trong nhiệm vụ <b>${name}</b>, hưởng dương ${d.age} tuổi.`);
    const ah = fn('assignHomes'); if (ah) ah();
    const rr = fn('refreshRoster'); if (rr) rr(true);
  }

  function downgrade(d, name) {
    const from = d.realm; d.realm--; d.exp = 0; d.expMax = expMaxFor(d.realm);
    STAT_KEYS.forEach(k => { if (typeof d[k] === 'number') d[k] = Math.max(1, d[k] - 3); });      // hoàn lại phần cộng khi đột phá
    if (typeof REALM_LIFESPAN !== 'undefined' && d.lifespanMax != null) {
      d.lifespanMax = Math.max(d.age + 5, d.lifespanMax - (REALM_LIFESPAN[from] - REALM_LIFESPAN[d.realm]));
    }
    log(`<b>${d.name}</b> tẩu hỏa nhập ma trong <b>${name}</b>, tổn thương căn cơ, tụt xuống <b>${REALMS[d.realm]}</b>.`);
    const ft = fn('floatText'); if (ft) ft(d, 'Tổn thương căn cơ', '#ff9a8a');
  }

  /* ---------- Kết thúc ---------- */
  function finish(d) {
    const q = QUESTS.find(x => x.id === d.quest.id), name = d.quest.name;
    d.quest = null;
    if (!q) return;
    const success = Math.random() < successChance(d, q);
    if (!success) {
      d.stamina = Math.max(0, d.stamina - FAIL_STAMINA_COST);
      const r = riskOf(d, q);
      if (Math.random() < r.death) return kill(d, name);                // d đã bị xóa: không đụng tới nữa
      if (d.realm > 0 && Math.random() < r.hurt) downgrade(d, name);
    }
    d.x = 9.5 + Math.round(Math.random()); d.y = 19.5;                  // trở về Sơn Môn
    d.state = 'idle'; d.timer = .5; d.path = []; d.target = null;
    if (success) {
      const stone = rand(q.stone[0], q.stone[1]); giveStone(d, stone);
      const got = [`${stone} Linh Thạch`];
      for (const l of q.loot) if (Math.random() < l.chance) { const n = rand(l.min, l.max); giveItem(d, l.name, n); got.push(`${l.name} ×${n}`); }
      if (q.wu) { const w = rand(q.wu[0], q.wu[1]); d.wu += w; got.push(`${w} Ngộ Tính`); }
      log(`<b>${d.name}</b> hoàn thành <b>${name}</b>, thu về: ${got.join(', ')}.`, 'g');
      const ft = fn('floatText'); if (ft) ft(d, `+${stone} 💎 (túi)`, '#ffe27a');
    } else {
      log(`<b>${d.name}</b> thất bại trong <b>${name}</b>, trở về tay trắng.`);
    }
    const rh = fn('revealHiddenTrait');
    if (rh && d.hiddenTrait && !d.hiddenRevealed && Math.random() < q.reveal) rh(d, 'trải qua nhiệm vụ và');
    const rr = fn('refreshRoster'); if (rr) rr(true);
    const ld = fn('liveDisciple'); if (ld && S.selected === d && document.getElementById('m-live')) ld(d);
  }

  /* ---------- Giao diện ---------- */
  function render() {
    const active = S.disciples.filter(d => d.quest), free = S.disciples.filter(d => !d.quest);
    const running = active.length
      ? active.map(d => `<div class="list-item" style="cursor:default"><span>${d.name} — ${d.quest.name}</span><span data-qend data-qd="${d.id}">${remain(d.quest.endDay)}</span></div>`).join('')
      : '<div class="sub">Chưa có đệ tử nào đang làm nhiệm vụ.</div>';
    const cards = QUESTS.map(q => {
      const ok = free.some(d => !lack(d, q)), ri = riskInfo(q);
      const opts = free.map(d => { const w = lack(d, q); return `<option value="${d.id}"${w ? ' disabled' : ''}>${d.name} · ${RANKS[d.rank]} · CL ${totalP(d)}${w ? ` (${w})` : ` · thắng ~${Math.round(successChance(d, q) * 100)}%`}</option>`; }).join('');
      return `<div style="border:2px solid var(--jade);border-radius:3px;padding:8px;margin:6px 0">
        <div class="row" style="margin:0"><b>${q.name}</b><span class="sub" style="margin:0">${q.kind} · ${q.months} tháng</span></div>
        <div class="sub" style="margin:4px 0 0">Yêu cầu: ${reqText(q)}</div>
        <div class="sub" style="margin:2px 0 0">Thưởng: ${rewardText(q)}</div>
        <div class="sub" style="margin:2px 0 6px;color:${ri.color}">⚠ Rủi ro khi thất bại: <b>${ri.label}</b> — ${ri.note}</div>
        <div class="row" style="margin:0">
          <select id="q-sel-${q.id}" style="background:var(--ink2);color:var(--paper);border:2px solid var(--jade);padding:4px;font:inherit;max-width:230px"${ok ? '' : ' disabled'}>${opts || '<option>Không có đệ tử rảnh</option>'}</select>
          <button type="button" onclick="Quests.start('${q.id}')"${ok ? '' : ' disabled'}>Nhận</button>
        </div></div>`;
    }).join('');
    openModal(`<div id="q-root"><h2>Nhiệm Vụ</h2><div class="sub">Đệ tử đi làm nhiệm vụ sẽ vắng mặt trên bản đồ đến khi hết hạn. Thất bại có thể khiến đệ tử tụt cảnh giới hoặc tử trận.</div>
      <h2 style="font-size:15px;margin-top:8px">Đang thực hiện</h2>${running}
      <h2 style="font-size:15px;margin-top:12px">Nhiệm vụ có thể nhận</h2>${cards}</div>`);
  }

  function ensureButton() {
    let btn = document.getElementById('btn-quest');
    if (btn) return btn;
    btn = document.createElement('button'); btn.id = 'btn-quest'; btn.textContent = 'Nhiệm vụ';
    const anchor = document.getElementById('btn-inv'), box = document.getElementById('actions');
    if (anchor) anchor.insertAdjacentElement('afterend', btn); else (box || document.body).appendChild(btn);
    if (box) {   // 4 nút xếp 2 cột để không tràn thanh dưới
      const st = document.createElement('style');
      st.textContent = '#actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;width:300px}#actions button{font-size:12px}';
      document.head.appendChild(st);
    }
    return btn;
  }
  const btn = ensureButton(); let lastLabel = '';
  btn.onclick = render;

  /* ---------- Nhịp cập nhật (bọc updateUI) ---------- */
  function tick() {
    const active = S.disciples.filter(d => d.quest);
    const done = active.filter(d => S.day >= d.quest.endDay);
    done.forEach(finish);
    const n = active.length - done.length, label = n ? `Nhiệm vụ (${n})` : 'Nhiệm vụ';
    if (label !== lastLabel) { btn.textContent = label; lastLabel = label; }
    if (!document.getElementById('q-root')) return;
    if (done.length) return render();
    document.querySelectorAll('[data-qend]').forEach(el => { const d = byId(+el.dataset.qd); if (d && d.quest) el.textContent = remain(d.quest.endDay); });
  }
  const origUI = window.updateUI;
  window.updateUI = function () { if (origUI) origUI.apply(this, arguments); tick(); };

  /* ---------- Đệ tử đang đi nhiệm vụ: bỏ qua cập nhật và không vẽ trên bản đồ ---------- */
  const origUpdate = window.updateDisciple;
  if (origUpdate) window.updateDisciple = function (d, dt) {
    if (d.quest) { d.state = 'idle'; d.frame = 0; return; }
    return origUpdate.call(this, d, dt);
  };
  const origDraw = window.drawSprite;
  if (origDraw) window.drawSprite = function (d, T) { if (!d.quest) origDraw.call(this, d, T); };

  window.Quests = { QUESTS, open: render, start };
})();
