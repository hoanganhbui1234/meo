// data.js
'use strict';
/* ====== Tông Môn Tu Tiên — Dữ liệu & Tài nguyên ====== */
const $ = s => document.querySelector(s);
const G = 20;                               // lưới 20x20 (hàng/cột đánh số từ 0)
const REALMS = ['Luyện Khí', 'Trúc Cơ', 'Kim Đan', 'Nguyên Anh'];
const RANKS = ['Ngoại Môn', 'Nội Môn', 'Chân Truyền', 'Trưởng Lão'];
const SHEET_COLS = 9, SHEET_ROWS = 4;
const RECRUIT_COST = 100, DAY_SECONDS = 0.1;
const YEAR_DAYS = 360, ASSEMBLY_YEARS = 5, ASSEMBLY_DAYS = YEAR_DAYS * ASSEMBLY_YEARS;
const INSPECT_STONE_COST = 40, INSPECT_WU_COST = 6;
/* Thọ nguyên tối đa (năm) theo cảnh giới, cùng thứ tự với REALMS */
const REALM_LIFESPAN = [80, 160, 320, 640];
const LIFESPAN_WARN_YEARS = 10;

const B = (id, name, w, cost, desc, color) => ({ id, name, w, h: w, cost, desc, color, file: `assets/buildings/${id}.png` });
/* Nhà ở theo cấp đệ tử: chỉ Nhà Gỗ (rank 0) được xây trực tiếp, các cấp sau là nâng cấp tự động */
const RES = (rank, id, name, w, cost, desc, color) => ({ id, name, w, h: w, cost, desc, color, res: true, rank, file: `assets/buildings/${id}.png` });
const RESIDENCE_TIERS = [
  RES(0, 'nha_go', 'Nhà Gỗ', 2, 90, 'Chỗ ở Ngoại Môn: nghỉ ngơi, hồi thể lực, thêm Tu Vi nhẹ', '#8a5a2a'),
  RES(1, 'tieu_vien_noi_mon', 'Tiểu Viện Nội Môn', 2, 0, 'Chỗ ở Nội Môn', '#4a8a5a'),
  RES(2, 'chan_truyen_cac', 'Chân Truyền Các', 3, 0, 'Chỗ ở Chân Truyền', '#c8b060'),
  RES(3, 'truong_lao_dong_phu', 'Trưởng Lão Động Phủ', 3, 0, 'Chỗ ở Trưởng Lão', '#7a4fa0'),
];

const BUILDINGS = [
  RESIDENCE_TIERS[0],
  B('tang_kinh_cac', 'Tàng Kinh Các', 2, 200, 'Đọc sách: +Ngộ Tính, +Tu Vi', '#6b4f2a'),
  B('luyen_dan_phong', 'Luyện Đan Phòng', 2, 250, 'Chế đan dược kiếm Linh Thạch', '#a0453a'),
  B('tu_linh_tran', 'Tụ Linh Trận', 2, 300, '+20% Tu Vi cho đệ tử gần đó', '#3a6fa0'),
  B('luyen_khi_dien', 'Luyện Khí Điện', 2, 250, 'Chế tạo kiếm, pháp bảo', '#7a7a7a'),
  B('dien_vo_truong', 'Diễn Võ Trường', 2, 150, 'Tăng Chiến Lực', '#a06a2a'),
  B('linh_duoc_vien', 'Linh Dược Viên', 2, 120, 'Thu thảo dược đổi Linh Thạch', '#3f8a3f'),
  B('linh_thu_uyen', 'Linh Thú Uyển', 2, 180, 'Thuần phục linh thú', '#8a6a3f'),
  B('dong_phu', 'Động Phủ Tu Luyện', 2, 200, 'Bế quan tăng nhanh Tu Vi', '#4a3f6a'),
  B('linh_khi_dinh', 'Linh Khí Đình', 1, 80, 'Nghỉ chân, tăng hài lòng', '#b08a4a'),
  B('dao_hoa_vien', 'Đào Hoa Viên', 1, 60, 'Cảnh đẹp, +10% Tu Vi gần đó', '#e08aa0'),
  B('linh_tuyen', 'Linh Tuyền', 1, 100, 'Hồi phục thể lực', '#4aa0c0'),
  B('tran_phap_bia', 'Trận Pháp Bia', 1, 70, 'Tăng Ngộ Tính nhẹ', '#6a6a8a'),
];
const BMAP = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

const EQUIP = {
  'Kiếm gỗ': { kind: 'weapon', p: 3, w: 0, rate: 5 },
  'Thanh Phong kiếm': { kind: 'weapon', p: 10, w: 0, rate: 2 },
  'Liệt Hỏa kiếm': { kind: 'weapon', p: 20, w: 0, rate: 1 },
  'Hồ lô linh khí': { kind: 'treasure', p: 3, w: 2, rate: 3 },
  'Ngọc bội': { kind: 'treasure', p: 0, w: 5, rate: 2 },
  'Nhẫn trữ vật': { kind: 'treasure', p: 5, w: 3, rate: 1 },
};

/* Vật phẩm thu thập khi làm việc: chance = xác suất rơi mỗi lượt, số lượng min–max */
const LOOT_ITEMS = {
  linh_duoc_vien: [
    { name: 'Linh thảo', chance: .6, min: 1, max: 3 },
    { name: 'Huyết liên', chance: .25, min: 1, max: 1 },
    { name: 'Thiên niên sâm', chance: .06, min: 1, max: 1 },
    { name: 'Linh khoáng', chance: .2, min: 1, max: 2 },
  ],
  linh_thu_uyen: [
    { name: 'Lông linh thú', chance: .55, min: 1, max: 2 },
    { name: 'Nanh linh thú', chance: .25, min: 1, max: 1 },
    { name: 'Nội đan linh thú', chance: .06, min: 1, max: 1 },
  ],
};

/* Nguyên liệu: price = giá thu mua cơ bản (Linh Thạch / cái) */
const MATERIALS = {
  'Linh thảo': { price: 6, kind: 'Thảo dược' },
  'Huyết liên': { price: 14, kind: 'Thảo dược' },
  'Thiên niên sâm': { price: 60, kind: 'Thảo dược' },
  'Linh khoáng': { price: 10, kind: 'Linh khoáng' },
  'Lông linh thú': { price: 5, kind: 'Yêu thú' },
  'Nanh linh thú': { price: 12, kind: 'Yêu thú' },
  'Nội đan linh thú': { price: 50, kind: 'Yêu thú' },
  'Yêu đan': { price: 25, kind: 'Yêu thú' },
  'Da yêu thú': { price: 10, kind: 'Yêu thú' },
  'Yêu vương đan': { price: 90, kind: 'Yêu thú' },
  'Huyết yêu vương': { price: 40, kind: 'Yêu thú' },
  'Mảnh trận văn': { price: 18, kind: 'Trận pháp' },
  'Trận bàn cổ': { price: 45, kind: 'Trận pháp' },
  'Thư tiến cử': { price: 15, kind: 'Khác' },
};
const matPrice = n => (MATERIALS[n] ? MATERIALS[n].price : 1);

/* Công thức chế tác theo công trình. work = số lượt đệ tử làm việc để hoàn thành 1 đơn,
   price = giá bán lại cho đệ tử. Món 'equip' phải trùng tên với EQUIP. */
const RECIPES = {
  luyen_dan_phong: [
    { id: 'tu_khi_dan', name: 'Tụ Khí Đan', kind: 'pill', inputs: { 'Linh thảo': 2 }, work: 1, price: 30, effect: { exp: 40 }, desc: '+40 Tu Vi' },
    { id: 'hoi_xuan_dan', name: 'Hồi Xuân Đan', kind: 'pill', inputs: { 'Linh thảo': 1, 'Huyết liên': 1 }, work: 1, price: 40, effect: { stamina: 60 }, desc: '+60 Thể lực' },
    { id: 'ngung_than_dan', name: 'Ngưng Thần Đan', kind: 'pill', inputs: { 'Linh thảo': 2, 'Nội đan linh thú': 1 }, work: 2, price: 120, effect: { wu: 3 }, desc: '+3 Ngộ Tính' },
    { id: 'truong_tho_dan', name: 'Trường Thọ Đan', kind: 'pill', inputs: { 'Thiên niên sâm': 1, 'Huyết liên': 1 }, work: 2, price: 180, effect: { life: 5 }, desc: '+5 năm Thọ nguyên' },
  ],
  luyen_khi_dien: [
    { id: 'r_kiem_go', name: 'Kiếm gỗ', kind: 'equip', item: 'Kiếm gỗ', inputs: { 'Linh khoáng': 1 }, work: 2, price: 25 },
    { id: 'r_thanh_phong', name: 'Thanh Phong kiếm', kind: 'equip', item: 'Thanh Phong kiếm', inputs: { 'Linh khoáng': 2, 'Nanh linh thú': 1 }, work: 2, price: 80 },
    { id: 'r_liet_hoa', name: 'Liệt Hỏa kiếm', kind: 'equip', item: 'Liệt Hỏa kiếm', inputs: { 'Linh khoáng': 3, 'Yêu đan': 1 }, work: 3, price: 180 },
    { id: 'r_ho_lo', name: 'Hồ lô linh khí', kind: 'equip', item: 'Hồ lô linh khí', inputs: { 'Linh thảo': 2, 'Da yêu thú': 1 }, work: 2, price: 70 },
    { id: 'r_ngoc_boi', name: 'Ngọc bội', kind: 'equip', item: 'Ngọc bội', inputs: { 'Linh khoáng': 1, 'Mảnh trận văn': 1 }, work: 2, price: 90 },
    { id: 'r_nhan', name: 'Nhẫn trữ vật', kind: 'equip', item: 'Nhẫn trữ vật', inputs: { 'Trận bàn cổ': 1, 'Linh khoáng': 2 }, work: 3, price: 200 },
  ],
};
const WORKSHOPS = Object.keys(RECIPES);
const RECIPE_BY_ID = Object.fromEntries(Object.values(RECIPES).flat().map(r => [r.id, r]));
const recipeDesc = r => r.kind === 'pill' ? r.desc : `+${EQUIP[r.item].p} Chiến Lực${EQUIP[r.item].w ? ', +' + EQUIP[r.item].w + ' Ngộ Tính' : ''}`;

const TALENTS = [
  { id: 'sword_bone', name: 'Kiếm cốt thiên thành', desc: '+12 Chiến Lực khởi đầu', power: 12, wu: 0, expMult: 1, statBonus: { str: 8 } },
  { id: 'pill_heart', name: 'Đan tâm thông suốt', desc: '+8 Ngộ Tính khởi đầu', power: 0, wu: 8, expMult: 1.05, statBonus: { intel: 8 } },
  { id: 'swift_wind', name: 'Ngự phong thân pháp', desc: 'Tốc độ tu luyện +10%', power: 2, wu: 2, expMult: 1.1, statBonus: { agi: 8 } },
  { id: 'jade_vein', name: 'Linh căn thanh tịnh', desc: 'Dễ cảm ngộ thiên địa', power: 0, wu: 5, expMult: 1.15, statBonus: { root: 8 } },
  { id: 'mortal_body', name: 'Phàm thể bình thường', desc: 'Không có ưu thế nổi bật', power: 0, wu: 0, expMult: 1, statBonus: {} },
];

const HIDDEN_TRAITS = [
  { id: 'heaven_demon', name: 'Thiên ma tiềm thức', desc: 'Đột phá +12 Chiến Lực, dễ kích động', kind: 'blessing', power: 12, wu: 0, expMult: 1.15 },
  { id: 'immortal_vein', name: 'Linh mạch thông thiên', desc: 'Tu Vi nhận thêm +30%', kind: 'blessing', power: 4, wu: 6, expMult: 1.3 },
  { id: 'dao_insight', name: 'Tiên duyên ẩn hiện', desc: '+15 Ngộ Tính khi thức tỉnh', kind: 'blessing', power: 0, wu: 15, expMult: 1.1 },
  { id: 'meridian_flaw', name: 'Ám tật kinh mạch', desc: 'Tu Vi chậm hơn (-15%), cần bồi bổ', kind: 'curse', power: -3, wu: -2, expMult: 0.85 },
  { id: 'seal_blood', name: 'Phong ấn huyết mạch', desc: 'Tạm kìm hãm lực chiến (-6)', kind: 'curse', power: -6, wu: 4, expMult: 1.05 },
];

const STAT_DEFS = [['str', 'Sức mạnh'], ['agi', 'Nhanh nhẹn'], ['intel', 'Trí lực'], ['root', 'Linh căn']];
const GRADES = [[90, 'S'], [75, 'A'], [60, 'B'], [45, 'C'], [30, 'D'], [0, 'F']];
const SURNAMES = ['Lý', 'Trần', 'Lâm', 'Diệp', 'Tiêu', 'Mộ Dung', 'Hàn', 'Vân', 'Bạch', 'Triệu'];
const NAMES_M = ['Phong', 'Thiên', 'Nhất', 'Hạo', 'Kiếm', 'Vũ', 'Thanh', 'Dương', 'Minh', 'Long'];
const NAMES_F = ['Nguyệt', 'Tuyết', 'Linh', 'Hoa', 'Yên', 'Lan', 'Ngọc', 'Vân', 'Như', 'Băng'];

function loadImg(src) { const i = new Image(); i.ok = false; i.onload = () => i.ok = true; i.src = src; return i; }
const IMG = {
  map: loadImg('assets/map/sect_map_empty_20x20.png'),
  male: loadImg('assets/characters/spritesheet_male.png'),
  female: loadImg('assets/characters/spritesheet_female.png'),
};
RESIDENCE_TIERS.forEach(b => b.img = loadImg(b.file));
BUILDINGS.forEach(b => { if (!b.img) b.img = loadImg(b.file); });