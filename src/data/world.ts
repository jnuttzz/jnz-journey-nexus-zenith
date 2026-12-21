import { AiDifficulty, BoardNode, GameMode, NodeKind, ZoneDef } from '../types/game';

export const WORLD_W = 2600;
export const WORLD_H = 1462;
export const ZONE_W = 1600;
export const ZONE_H = 900;

// ==================== 8 DISTINCT ISLAND ZONES (Each with its OWN standalone illustrated map!) ====================
export const ZONES: ZoneDef[] = [
  {
    id: 'z_dawn',
    name: 'Dawn Coast',
    thaiName: 'เขตชายฝั่งพอร์ตดอว์น',
    icon: '⚓',
    color: '#38BDF8',
    cityId: 'port_dawn',
    wx: 635,
    wy: 1120,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_iron', 'z_aetherion', 'z_coral'],
    monsterIds: ['m_slime', 'm_wolf'],
    desc: 'เขตเมืองท่าและทุ่งหญ้าเริ่มต้น เหมาะสำหรับตั้งตัวและสะสมการ์ดพื้นฐาน',
  },
  {
    id: 'z_iron',
    name: 'Ironforge Highlands',
    thaiName: 'เขตขุนเขาไอรอนฟอร์จ',
    icon: '⚒️',
    color: '#F97316',
    cityId: 'ironforge',
    wx: 535,
    wy: 695,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_dawn', 'z_obsidian', 'z_aetherion'],
    monsterIds: ['m_golem', 'm_wolf'],
    desc: 'เขตหุบเขาและป้อมโรงหลอมเหล็ก เด่นด้านการ์ดกายภาพและเกราะ Shield',
  },
  {
    id: 'z_obsidian',
    name: 'Obsidian Caldera',
    thaiName: 'เขตภูเขาไฟออบซิเดียน',
    icon: '🌋',
    color: '#EF4444',
    cityId: 'obsidian',
    wx: 665,
    wy: 335,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_iron', 'z_aetherion', 'z_frost'],
    monsterIds: ['m_golem', 'm_wisp'],
    desc: 'เขตภูเขาไฟลาวาและลาน Event Arena โอกาสเจอการ์ด Epic สูงสุดบนเกาะ!',
  },
  {
    id: 'z_aetherion',
    name: 'Aetherion Heartland',
    thaiName: 'เขตราชธานีเอเธอเรียน',
    icon: '🏛️',
    color: '#F59E0B',
    cityId: 'aetherion',
    wx: 1300,
    wy: 680,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_dawn', 'z_iron', 'z_obsidian', 'z_frost', 'z_lunaris', 'z_mirage', 'z_coral'],
    monsterIds: ['m_wolf', 'm_wisp'],
    desc: 'ศูนย์กลางทวีปและเมืองหลวง จุดเชื่อมทุกเส้นทางและจุดกดเคลียร์เกมขึ้นสู่ Zenith!',
  },
  {
    id: 'z_frost',
    name: 'Frostspire Glaciers',
    thaiName: 'เขตธารน้ำแข็งฟรอสต์สไปร์',
    icon: '❄️',
    color: '#67E8F9',
    cityId: 'frostspire',
    wx: 1935,
    wy: 300,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_obsidian', 'z_aetherion', 'z_lunaris'],
    monsterIds: ['m_wisp', 'm_golem'],
    desc: 'เขตภูเขาหิมะและแนวสันเขาดาวตก Starfall Ridge เด่นด้านการ์ดเวทมนตร์',
  },
  {
    id: 'z_lunaris',
    name: 'Lunaris Moonwood',
    thaiName: 'เขตป่าจันทราลูนาริส',
    icon: '🌙',
    color: '#A855F7',
    cityId: 'lunaris',
    wx: 2095,
    wy: 635,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_frost', 'z_aetherion', 'z_mirage'],
    monsterIds: ['m_wisp', 'm_viper'],
    desc: 'เขตป่าคริสตัลสีม่วงและวิหารจันทรา เด่นด้านเวทมนตร์และกับดักสะท้อน Counter',
  },
  {
    id: 'z_mirage',
    name: 'Mirage Dunes',
    thaiName: 'เขตทะเลทรายมิราจ',
    icon: '🔮',
    color: '#EAB308',
    cityId: 'mirage',
    wx: 2095,
    wy: 1068,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_lunaris', 'z_aetherion', 'z_coral'],
    monsterIds: ['m_serpent', 'm_viper'],
    desc: 'เขตทะเลทรายโอเอซิสและตลาดมืด เด่นด้านการ์ดคอมโบและเวทแผนที่',
  },
  {
    id: 'z_coral',
    name: 'Coral Lagoon',
    thaiName: 'เขตอ่าวปะการังคอรัล',
    icon: '🏝️',
    color: '#10B981',
    cityId: 'coral_haven',
    wx: 1510,
    wy: 1068,
    bgCrop: { x: 0, y: 0, w: ZONE_W, h: ZONE_H },
    connectedZones: ['z_dawn', 'z_aetherion', 'z_mirage'],
    monsterIds: ['m_slime', 'm_serpent'],
    desc: 'เขตหมู่บ้านกลางอ่าวปะการัง จุดพักเติมการ์ดลูกเต๋าและล่าสมบัติชายฝั่ง',
  },
];

export const ZONE_MAP: Record<string, ZoneDef> = Object.fromEntries(ZONES.map((z) => [z.id, z]));

interface LocalRoadSpec {
  from: string;
  to: string;
  curve?: number;
  midTiles?: { kind: NodeKind; name?: string }[];
  waypoints?: ([number, number] | { x: number; y: number; kind?: NodeKind; name?: string })[];
}

interface ZoneBlueprint {
  zoneId: string;
  city: Omit<BoardNode, 'zoneId' | 'neighbors'>;
  landmarks: (Omit<BoardNode, 'zoneId' | 'neighbors'> & { id: string })[];
  borders: { id: string; toZone: string; x: number; y: number }[];
  roads: LocalRoadSpec[];
}

// Each Zone is calibrated pixel-accurately to its standalone 1600x900 painted map in public/assets/maps/zones/!
const ZONE_BLUEPRINTS: ZoneBlueprint[] = [
  // ==================== 1. DAWN COAST (z_dawn.jpg) ====================
  {
    zoneId: 'z_dawn',
    city: {
      id: 'port_dawn', name: 'Port Dawn', thaiName: 'เมืองท่าพอร์ตดอว์น', kind: 'city', icon: '⚓', x: 730, y: 428, color: '#38BDF8',
      rates: { common: 0.75, rare: 0.2, epic: 0.05 }, specialty: ['PHY', 'UNI'],
      quest: { id: 'q_port_dawn', title: 'Starter Trial', desc: 'ปราบมอนสเตอร์ป่า 2 ตัวบนเกาะ', type: 'kill_monsters', target: 2, rewardCardId: 'U01', rewardGold: 100 },
      miniEvent: { name: 'Merchant Ship', desc: 'เรือสินค้าเทียบท่า: ลดราคาร้านค้า 25%' },
    },
    landmarks: [
      { id: 'zd_m1', name: 'River Bridge', kind: 'road', icon: '·', x: 590, y: 102 },
      { id: 'zd_m2', name: 'Timber Woods', kind: 'road', icon: '·', x: 1192, y: 200 },
      { id: 'zd_t1', name: 'Golden Cove', kind: 'treasure', icon: '💰', x: 425, y: 710 },
      { id: 'zd_t2', name: 'Orchard Fork', kind: 'treasure', icon: '💰', x: 342, y: 512 },
      { id: 'zd_q1', name: 'Lighthouse Cliff', kind: 'mystery', icon: '❓', x: 1200, y: 655 },
      { id: 'zd_w1', name: 'West Warp Gate', kind: 'warp', warpTarget: 'zm_w1', icon: '🌀', x: 260, y: 625 },
      { id: 'zd_nb', name: 'North Bridge', kind: 'road', icon: '·', x: 895, y: 240 },
      { id: 'zd_eb', name: 'Harbor Bridge', kind: 'road', icon: '·', x: 1022, y: 392 },
      { id: 'zd_nwf', name: 'Farm Fork', kind: 'road', icon: '·', x: 478, y: 222 },
      { id: 'zd_nbf', name: 'North Bridge Fork', kind: 'road', icon: '·', x: 926, y: 178 },
      { id: 'zd_ef', name: 'East Coast Fork', kind: 'road', icon: '·', x: 1270, y: 445 },
      { id: 'zd_pier_start', name: 'Dawn Pier', kind: 'mystery', icon: '⚓', x: 895, y: 738 },
      { id: 'zd_pier2', name: 'Harbor Quay South', kind: 'road', icon: '·', x: 792, y: 668 },
      { id: 'zd_pier3', name: 'Harbor Quay West', kind: 'road', icon: '·', x: 796, y: 594 },
      { id: 'zd_pier4', name: 'Harbor Dock Bend', kind: 'road', icon: '·', x: 836, y: 514 },
      { id: 'zd_pier5', name: 'Harbor Dock North', kind: 'road', icon: '·', x: 905, y: 476 },
      { id: 'zd_pier6', name: 'Upper Pier Landing', kind: 'road', icon: '·', x: 952, y: 456 },
      { id: 'zd_pier_junc', name: 'Harbor Bridge Approach', kind: 'road', icon: '·', x: 960, y: 392 },
    ],
    borders: [
      { id: 'b_dawn_iron', toZone: 'z_iron', x: 242, y: 35 },
      { id: 'b_dawn_aeth', toZone: 'z_aetherion', x: 1262, y: 38 },
      { id: 'b_dawn_coral', toZone: 'z_coral', x: 1550, y: 378 },
    ],
    roads: [
      { from: 'b_dawn_iron', to: 'zd_nwf', waypoints: [[275, 105], [315, 175], [395, 210]] },
      { from: 'zd_nwf', to: 'zd_m1', waypoints: [[495, 152], [532, 118]] },
      { from: 'zd_nwf', to: 'port_dawn', waypoints: [[535, 288], [600, 345], [668, 392]] },
      { from: 'zd_m1', to: 'zd_nbf', waypoints: [[672, 78], [748, 102], [848, 122]] },
      { from: 'zd_nbf', to: 'zd_nb', waypoints: [] },
      { from: 'port_dawn', to: 'zd_nb', waypoints: [[778, 385], [826, 338], [862, 290]] },
      { from: 'zd_nbf', to: 'zd_m2', waypoints: [[1015, 172], [1095, 158], [1152, 180]] },
      { from: 'zd_m2', to: 'b_dawn_aeth', waypoints: [[1232, 145], [1248, 92]] },
      { from: 'port_dawn', to: 'zd_t2', waypoints: [[650, 455], [565, 470], [492, 480], [415, 495]] },
      { from: 'zd_t2', to: 'zd_w1', waypoints: [[312, 568]] },
      { from: 'zd_w1', to: 'zd_t1', waypoints: [[332, 632], [385, 668]] },
      { from: 'zd_t1', to: 'port_dawn', waypoints: [[500, 668], [585, 645], [665, 625], [705, 575], [726, 505]] },
      { from: 'port_dawn', to: 'zd_pier_junc', waypoints: [[818, 428], [895, 405]] },
      { from: 'zd_pier_junc', to: 'zd_eb', waypoints: [] },
      { from: 'zd_pier_start', to: 'zd_pier2', waypoints: [] },
      { from: 'zd_pier2', to: 'zd_pier3', waypoints: [] },
      { from: 'zd_pier3', to: 'zd_pier4', waypoints: [] },
      { from: 'zd_pier4', to: 'zd_pier5', waypoints: [] },
      { from: 'zd_pier5', to: 'zd_pier6', waypoints: [] },
      { from: 'zd_pier6', to: 'zd_pier_junc', waypoints: [] },
      { from: 'zd_eb', to: 'zd_m2', waypoints: [[1092, 372], [1155, 322], [1192, 262]] },
      { from: 'zd_eb', to: 'zd_ef', waypoints: [[1102, 398], [1185, 425]] },
      { from: 'zd_ef', to: 'b_dawn_coral', waypoints: [[1355, 412], [1455, 385]] },
      { from: 'zd_ef', to: 'zd_q1', waypoints: [[1305, 508], [1290, 585], [1245, 632]] },
    ],
  },

  // ==================== 2. IRONFORGE HIGHLANDS (z_iron.jpg) ====================
  {
    zoneId: 'z_iron',
    city: {
      id: 'ironforge', name: 'Ironforge Citadel', thaiName: 'ป้อมเหล็กไอรอนฟอร์จ', kind: 'city', icon: '⚒️', x: 815, y: 455, color: '#F97316',
      rates: { common: 0.62, rare: 0.32, epic: 0.06 }, specialty: ['PHY'],
      quest: { id: 'q_ironforge', title: 'Forge Master', desc: 'จ่าย 180 G และมี HP เหลืออย่างน้อย 60 เพื่อผ่านการตีเหล็ก', type: 'pay_gold', target: 180, rewardCardId: 'U02', rewardGold: 0 },
      miniEvent: { name: 'Arena Brawl', desc: 'เทศกาลประลอง: ปราบมอนสเตอร์ได้เงิน +50%' },
    },
    landmarks: [
      { id: 'zi_m1', name: 'Ash Pass', kind: 'road', icon: '·', x: 792, y: 212 },
      { id: 'zi_m2', name: 'Canyon Bridge', kind: 'road', icon: '·', x: 1345, y: 515 },
      { id: 'zi_m3', name: 'Deep Mine', thaiName: 'เหมืองลึกไอรอนเวน', kind: 'treasure', icon: '⛏️', x: 445, y: 198, color: '#F59E0B' },
      { id: 'zi_t1', name: 'Quarry Fork', kind: 'treasure', icon: '💰', x: 245, y: 682 },
      { id: 'zi_q1', name: 'Ravine Bridge', kind: 'mystery', icon: '❓', x: 422, y: 632 },
      { id: 'zi_t2', name: 'Ore Terrace', kind: 'treasure', icon: '💰', x: 1260, y: 265 },
      { id: 'zi_eg', name: 'East Gate', kind: 'road', icon: '·', x: 1145, y: 438 },
      { id: 'zi_wf', name: 'West Rail Fork', kind: 'road', icon: '·', x: 392, y: 395 },
      { id: 'zi_wg', name: 'West Gate Road', kind: 'road', icon: '·', x: 472, y: 465 },
    ],
    borders: [
      { id: 'b_iron_obs', toZone: 'z_obsidian', x: 785, y: 30 },
      { id: 'b_iron_aeth', toZone: 'z_aetherion', x: 1495, y: 865 },
      { id: 'b_iron_dawn', toZone: 'z_dawn', x: 895, y: 870 },
    ],
    roads: [
      { from: 'ironforge', to: 'zi_m1', waypoints: [[800, 340], [800, 275]] },
      { from: 'zi_m1', to: 'b_iron_obs', waypoints: [] },
      { from: 'ironforge', to: 'zi_wg', waypoints: [[665, 455], [555, 455]] },
      { from: 'zi_wg', to: 'zi_wf', waypoints: [] },
      { from: 'zi_wf', to: 'zi_m3', waypoints: [[388, 325], [412, 262]] },
      { from: 'zi_wf', to: 'zi_t1', waypoints: [[312, 455], [255, 535], [218, 615]] },
      { from: 'zi_t1', to: 'zi_q1', waypoints: [[315, 690], [368, 670]] },
      { from: 'zi_q1', to: 'zi_wg', waypoints: [[482, 565]] },
      { from: 'ironforge', to: 'b_iron_dawn', waypoints: [[802, 565], [802, 648], [818, 720], [878, 765], [932, 818]] },
      { from: 'ironforge', to: 'zi_eg', waypoints: [[945, 455], [1048, 465]] },
      { from: 'zi_eg', to: 'zi_t2', waypoints: [[1180, 365], [1175, 302]] },
      { from: 'zi_eg', to: 'zi_m2', waypoints: [[1245, 442]] },
      { from: 'zi_m2', to: 'b_iron_aeth', waypoints: [[1420, 578], [1465, 648], [1455, 725], [1435, 798]] },
    ],
  },

  // ==================== 3. OBSIDIAN CALDERA (z_obsidian.jpg) ====================
  {
    zoneId: 'z_obsidian',
    city: {
      id: 'obsidian', name: 'Obsidian Peak', thaiName: 'ยอดเขาออบซิเดียน', kind: 'city', icon: '🌋', x: 245, y: 332, color: '#EF4444',
      rates: { common: 0.5, rare: 0.4, epic: 0.1 }, specialty: ['PHY', 'MAG'],
      quest: { id: 'q_obsidian', title: 'Volcano Hunt', desc: 'ปราบมอนสเตอร์ในโซนภูเขาไฟหรือชนะศึก 2 ครั้ง', type: 'kill_monsters', target: 2, rewardCardId: 'U05', rewardGold: 150 },
      miniEvent: { name: 'Lava Surge', desc: 'ร้านค้าภูเขาไฟ: เพิ่มโอกาสเจอ Epic!' },
    },
    landmarks: [
      { id: 'n_arena', name: 'Event Arena', kind: 'event', icon: '🔥', x: 1305, y: 225 },
      { id: 'zo_m1', name: 'Center Lava Bridge', kind: 'road', icon: '·', x: 875, y: 438 },
      { id: 'zo_m2', name: 'Upper Lava Bridge', kind: 'road', icon: '·', x: 628, y: 212 },
      { id: 'zo_q1', name: 'Basalt Crossroad', kind: 'mystery', icon: '❓', x: 605, y: 608 },
      { id: 'zo_t1', name: 'Arena Steps', kind: 'treasure', icon: '💰', x: 1145, y: 378 },
      { id: 'zo_w1', name: 'Lower Lava Bridge', kind: 'warp', warpTarget: 'zc_w1', icon: '🌀', x: 765, y: 668 },
      { id: 'zo_cf', name: 'Lava Ridge Fork', kind: 'road', icon: '·', x: 745, y: 428 },
      { id: 'zo_crater', name: 'Ash Crater', kind: 'treasure', icon: '💰', x: 1155, y: 695 },
    ],
    borders: [
      { id: 'b_obs_iron', toZone: 'z_iron', x: 88, y: 622 },
      { id: 'b_obs_aeth', toZone: 'z_aetherion', x: 965, y: 865 },
      { id: 'b_obs_frost', toZone: 'z_frost', x: 585, y: 42 },
    ],
    roads: [
      { from: 'ch_obsidian', to: 'zo_q1', waypoints: [[512, 515], [568, 560]] },
      { from: 'obsidian', to: 'b_obs_iron', waypoints: [[235, 558], [158, 595]] },
      { from: 'zo_q1', to: 'b_obs_iron', waypoints: [[515, 655], [415, 682], [315, 682], [215, 645]] },
      { from: 'zo_q1', to: 'zo_cf', waypoints: [[685, 555], [732, 495]] },
      { from: 'zo_cf', to: 'zo_m1', waypoints: [[805, 448]] },
      { from: 'zo_cf', to: 'zo_m2', waypoints: [[715, 345], [642, 305], [568, 272]] },
      { from: 'zo_m2', to: 'b_obs_frost', waypoints: [[708, 152], [692, 102]] },
      { from: 'zo_m1', to: 'zo_t1', waypoints: [[955, 415], [1048, 412]] },
      { from: 'zo_t1', to: 'n_arena', waypoints: [[1205, 315]] },
      { from: 'zo_q1', to: 'zo_w1', waypoints: [[695, 635]] },
      { from: 'zo_w1', to: 'b_obs_aeth', waypoints: [[835, 725], [895, 785]] },
      { from: 'b_obs_aeth', to: 'zo_crater', waypoints: [[965, 775], [1055, 745]] },
    ],
  },

  // ==================== 4. AETHERION HEARTLAND (z_aetherion.jpg) ====================
  {
    zoneId: 'z_aetherion',
    city: {
      id: 'aetherion', name: 'Aetherion Capital', thaiName: 'เมืองหลวงเอเธอเรียน', kind: 'city', icon: '🏛️', x: 800, y: 450, color: '#F59E0B', isCapital: true,
      rates: { common: 0.57, rare: 0.35, epic: 0.08 }, specialty: ['PHY', 'MAG', 'CMB'],
      quest: { id: 'q_aetherion', title: 'Royal Bounty', desc: 'ชนะการต่อสู้ (PvP หรือ มอนสเตอร์) สะสมครบ 3 ครั้ง', type: 'win_battles', target: 3, rewardCardId: 'U04', rewardGold: 150 },
      miniEvent: { name: 'Royal Tax Refund', desc: 'คลังหลวงแจกเงิน: รับ +120 G เมื่อแวะเมือง' },
    },
    landmarks: [
      { id: 'za_n', name: 'North Plaza', kind: 'road', icon: '·', x: 800, y: 172 },
      { id: 'za_s', name: 'South Plaza', kind: 'road', icon: '·', x: 800, y: 738 },
      { id: 'za_m2', name: 'West Fountain', kind: 'road', icon: '·', x: 502, y: 450 },
      { id: 'za_e', name: 'East Fountain', kind: 'road', icon: '·', x: 1098, y: 450 },
      { id: 'za_m1', name: 'SW River Bridge', kind: 'road', icon: '·', x: 412, y: 815 },
      { id: 'za_t1', name: 'West River Bridge', kind: 'treasure', icon: '💰', x: 260, y: 450 },
      { id: 'za_q1', name: 'SE Royal Garden', kind: 'mystery', icon: '❓', x: 1092, y: 728 },
    ],
    borders: [
      { id: 'b_aeth_obs', toZone: 'z_obsidian', x: 800, y: 32 },
      { id: 'b_aeth_frost', toZone: 'z_frost', x: 1188, y: 112 },
      { id: 'b_aeth_iron', toZone: 'z_iron', x: 45, y: 450 },
      { id: 'b_aeth_lun', toZone: 'z_lunaris', x: 1555, y: 450 },
      { id: 'b_aeth_dawn', toZone: 'z_dawn', x: 352, y: 870 },
      { id: 'b_aeth_coral', toZone: 'z_coral', x: 800, y: 870 },
      { id: 'b_aeth_mir', toZone: 'z_mirage', x: 1255, y: 870 },
    ],
    roads: [
      { from: 'aetherion', to: 'za_n', waypoints: [[800, 290]] },
      { from: 'za_n', to: 'b_aeth_obs', waypoints: [[800, 95]] },
      { from: 'aetherion', to: 'za_s', waypoints: [[800, 610]] },
      { from: 'za_s', to: 'b_aeth_coral', waypoints: [[800, 810]] },
      { from: 'aetherion', to: 'za_m2', waypoints: [[635, 450]] },
      { from: 'za_m2', to: 'za_t1', waypoints: [[380, 450]] },
      { from: 'za_t1', to: 'b_aeth_iron', waypoints: [] },
      { from: 'aetherion', to: 'za_e', waypoints: [[965, 450]] },
      { from: 'za_e', to: 'b_aeth_lun', waypoints: [[1235, 450], [1390, 450]] },
      { from: 'aetherion', to: 'b_aeth_frost', waypoints: [[960, 295], [1085, 175]] },
      { from: 'aetherion', to: 'za_m1', waypoints: [[640, 608], [510, 725]] },
      { from: 'za_m1', to: 'b_aeth_dawn', waypoints: [] },
      { from: 'aetherion', to: 'za_q1', waypoints: [[960, 608]] },
      { from: 'za_q1', to: 'b_aeth_mir', waypoints: [[1185, 810]] },
      { from: 'za_n', to: 'za_m2', waypoints: [[615, 222], [522, 318]] },
      { from: 'za_n', to: 'za_e', waypoints: [[985, 222], [1078, 318]] },
      { from: 'za_s', to: 'za_m2', waypoints: [[615, 688], [522, 588]] },
      { from: 'za_s', to: 'za_e', waypoints: [[985, 688], [1078, 588]] },
    ],
  },

  // ==================== 5. FROSTSPIRE GLACIERS (z_frost.jpg) ====================
  {
    zoneId: 'z_frost',
    city: {
      id: 'frostspire', name: 'Frostspire Outpost', thaiName: 'ด่านหิมะฟรอสต์สไปร์', kind: 'city', icon: '❄️', x: 1215, y: 388, color: '#67E8F9',
      rates: { common: 0.56, rare: 0.36, epic: 0.08 }, specialty: ['MAG', 'SPL'],
      miniEvent: { name: 'Ice Caravan', desc: 'คาราวานน้ำแข็ง: โอกาสออกการ์ดเวทและ Rare สูง' },
    },
    landmarks: [
      { id: 'n_astral', name: 'Starfall Crater', kind: 'treasure', icon: '💰', x: 215, y: 325 },
      { id: 'zf_m2', name: 'North Ice Bridge', kind: 'road', icon: '·', x: 835, y: 152 },
      { id: 'zf_t1', name: 'South Ice Bridge', kind: 'treasure', icon: '💰', x: 825, y: 565 },
      { id: 'zf_q1', name: 'Fortress Bridge', kind: 'mystery', icon: '❓', x: 1005, y: 588 },
      { id: 'zf_m1', name: 'West Snow Fork', kind: 'road', icon: '·', x: 495, y: 452 },
      { id: 'zf_sf', name: 'South Snow Fork', kind: 'road', icon: '·', x: 505, y: 522 },
      { id: 'zf_nw', name: 'North Snow Fork', kind: 'road', icon: '·', x: 562, y: 182 },
    ],
    borders: [
      { id: 'b_frost_obs', toZone: 'z_obsidian', x: 185, y: 30 },
      { id: 'b_frost_aeth', toZone: 'z_aetherion', x: 115, y: 865 },
      { id: 'b_frost_lun', toZone: 'z_lunaris', x: 1125, y: 870 },
    ],
    roads: [
      { from: 'b_frost_obs', to: 'zf_nw', waypoints: [[255, 75], [365, 92], [465, 112], [522, 148]] },
      { from: 'zf_nw', to: 'zf_m2', waypoints: [[668, 178], [765, 162]] },
      { from: 'zf_m2', to: 'frostspire', waypoints: [[945, 145], [1035, 175], [1115, 245], [1145, 320]] },
      { from: 'zf_nw', to: 'zf_m1', waypoints: [[542, 232], [495, 288], [535, 345], [548, 400]] },
      { from: 'zf_m1', to: 'n_astral', waypoints: [[405, 442], [335, 412]] },
      { from: 'zf_m1', to: 'zf_sf', waypoints: [] },
      { from: 'zf_sf', to: 'b_frost_aeth', waypoints: [[445, 578], [355, 622], [338, 695], [275, 755], [185, 795]] },
      { from: 'zf_sf', to: 'zf_t1', waypoints: [[585, 558], [685, 555], [765, 552]] },
      { from: 'zf_t1', to: 'zf_q1', waypoints: [[925, 592]] },
      { from: 'zf_q1', to: 'frostspire', waypoints: [[1068, 528], [1115, 468]] },
      { from: 'zf_q1', to: 'b_frost_lun', waypoints: [[1005, 662], [1068, 708], [1125, 755], [1118, 818]] },
    ],
  },

  // ==================== 6. LUNARIS MOONWOOD (z_lunaris.jpg) ====================
  {
    zoneId: 'z_lunaris',
    city: {
      id: 'lunaris', name: 'Lunaris Sanctum', thaiName: 'วิหารจันทราลูนาริส', kind: 'city', icon: '🌙', x: 785, y: 450, color: '#A855F7',
      rates: { common: 0.57, rare: 0.35, epic: 0.08 }, specialty: ['MAG', 'UNI'],
      quest: { id: 'q_lunaris', title: 'Moonlight Ritual', desc: 'สะสมการ์ดในคอลเลกชันรวมอย่างน้อย 12 ใบ', type: 'own_cards', target: 12, rewardCardId: 'U06', rewardGold: 100 },
      miniEvent: { name: 'Starlight Blessing', desc: 'พรแห่งดวงจันทร์: พักฟื้น HP เต็มฟรี!' },
    },
    landmarks: [
      { id: 'zl_q1', name: 'SW Moon Bridge', kind: 'mystery', icon: '❓', x: 415, y: 678 },
      { id: 'zl_m2', name: 'NW Moon Bridge', kind: 'road', icon: '·', x: 425, y: 258 },
      { id: 'zl_t1', name: 'NE Moon Bridge', kind: 'treasure', icon: '💰', x: 1242, y: 258 },
      { id: 'zl_m1', name: 'SE Moon Bridge', kind: 'road', icon: '·', x: 1195, y: 672 },
      { id: 'zl_t2', name: 'Starlight Gazebo', kind: 'treasure', icon: '💰', x: 1355, y: 425 },
      { id: 'zl_swf', name: 'SW Plaza Fork', kind: 'road', icon: '·', x: 505, y: 622 },
      { id: 'zl_nwf', name: 'NW Plaza Fork', kind: 'road', icon: '·', x: 492, y: 302 },
      { id: 'zl_nef', name: 'NE Plaza Fork', kind: 'road', icon: '·', x: 1185, y: 325 },
      { id: 'zl_sef', name: 'SE Plaza Fork', kind: 'road', icon: '·', x: 1128, y: 618 },
    ],
    borders: [
      { id: 'b_lun_frost', toZone: 'z_frost', x: 1075, y: 55 },
      { id: 'b_lun_aeth', toZone: 'z_aetherion', x: 115, y: 865 },
      { id: 'b_lun_mir', toZone: 'z_mirage', x: 1325, y: 865 },
    ],
    roads: [
      { from: 'b_lun_aeth', to: 'zl_q1', waypoints: [[205, 795], [305, 755], [368, 720]] },
      { from: 'zl_q1', to: 'zl_swf', waypoints: [] },
      { from: 'zl_swf', to: 'lunaris', waypoints: [[578, 552], [655, 512]] },
      { from: 'zl_swf', to: 'zl_nwf', waypoints: [[422, 558], [382, 488], [418, 412]] },
      { from: 'zl_nwf', to: 'zl_m2', waypoints: [] },
      { from: 'zl_nwf', to: 'lunaris', waypoints: [[568, 348], [658, 395]] },
      { from: 'zl_m2', to: 'b_lun_frost', waypoints: [[345, 212], [415, 162], [545, 122], [675, 132], [795, 102], [935, 118], [1025, 108]] },
      { from: 'b_lun_frost', to: 'zl_t1', waypoints: [[1125, 125], [1195, 185]] },
      { from: 'zl_t1', to: 'zl_nef', waypoints: [] },
      { from: 'zl_nef', to: 'lunaris', waypoints: [[1092, 375], [982, 415]] },
      { from: 'zl_nef', to: 'zl_t2', waypoints: [[1248, 392]] },
      { from: 'zl_t2', to: 'zl_sef', waypoints: [[1248, 492], [1235, 568]] },
      { from: 'lunaris', to: 'zl_sef', waypoints: [[955, 525], [1048, 582]] },
      { from: 'zl_swf', to: 'zl_sef', waypoints: [[635, 675], [775, 675], [918, 675], [1038, 650]] },
      { from: 'zl_sef', to: 'zl_m1', waypoints: [] },
      { from: 'zl_m1', to: 'b_lun_mir', waypoints: [[1250, 718], [1285, 785]] },
    ],
  },

  // ==================== 7. MIRAGE DUNES (z_mirage.jpg) ====================
  {
    zoneId: 'z_mirage',
    city: {
      id: 'mirage', name: 'Mirage Bazaar', thaiName: 'ตลาดทะเลทรายมิราจ', kind: 'city', icon: '🔮', x: 1165, y: 455, color: '#EAB308',
      rates: { common: 0.58, rare: 0.35, epic: 0.07 }, specialty: ['CMB', 'SPL'],
      quest: { id: 'q_mirage', title: 'Desert Courier', desc: 'เดินทางไปเยี่ยมชมเมือง Lunaris Sanctum แล้วกลับมาส่งของ', type: 'visit_city', targetCity: 'lunaris', rewardCardId: 'U03', rewardGold: 120 },
      miniEvent: { name: 'Night Market', desc: 'ตลาดมืดเปิดทำการ: โอกาสออก Epic เพิ่มเป็น 12%!' },
    },
    landmarks: [
      { id: 'zm_t1', name: 'Palm Oasis', kind: 'treasure', icon: '💰', x: 442, y: 535 },
      { id: 'zm_m1', name: 'Bandit Camp', kind: 'road', icon: '·', x: 645, y: 165 },
      { id: 'zm_m2', name: 'Bazaar Gate', kind: 'road', icon: '·', x: 962, y: 615 },
      { id: 'zm_q1', name: 'Sandstone Ruins', kind: 'mystery', icon: '❓', x: 815, y: 765 },
      { id: 'zm_w1', name: 'East Warp Gate', kind: 'warp', warpTarget: 'zd_w1', icon: '🌀', x: 1425, y: 745 },
      { id: 'zm_fk', name: 'Caravan Fork', kind: 'road', icon: '·', x: 755, y: 375 },
      { id: 'zm_cf', name: 'Canyon Arch Fork', kind: 'road', icon: '·', x: 378, y: 275 },
      { id: 'zm_bf', name: 'Bandit Trail Fork', kind: 'road', icon: '·', x: 642, y: 335 },
      { id: 'zm_of', name: 'Oasis Road Fork', kind: 'road', icon: '·', x: 838, y: 608 },
    ],
    borders: [
      { id: 'b_mir_aeth', toZone: 'z_aetherion', x: 255, y: 35 },
      { id: 'b_mir_lun', toZone: 'z_lunaris', x: 762, y: 35 },
      { id: 'b_mir_coral', toZone: 'z_coral', x: 1235, y: 870 },
    ],
    roads: [
      { from: 'b_mir_aeth', to: 'zm_cf', waypoints: [[318, 108], [310, 198]] },
      { from: 'zm_cf', to: 'zm_bf', waypoints: [[515, 315]] },
      { from: 'zm_bf', to: 'zm_fk', waypoints: [] },
      { from: 'zm_cf', to: 'zm_t1', waypoints: [[235, 335], [245, 405], [335, 478]] },
      { from: 'b_mir_lun', to: 'zm_m1', waypoints: [[715, 95]] },
      { from: 'zm_m1', to: 'zm_bf', waypoints: [[645, 255]] },
      { from: 'zm_fk', to: 'mirage', waypoints: [[855, 355], [945, 335], [1045, 395]] },
      { from: 'zm_fk', to: 'zm_of', waypoints: [[785, 495]] },
      { from: 'zm_t1', to: 'zm_of', waypoints: [[498, 622], [612, 668], [725, 645]] },
      { from: 'zm_of', to: 'zm_m2', waypoints: [] },
      { from: 'zm_m2', to: 'mirage', waypoints: [[968, 555], [1065, 515]] },
      { from: 'zm_m2', to: 'zm_q1', waypoints: [[945, 685]] },
      { from: 'zm_m2', to: 'b_mir_coral', waypoints: [[1025, 695], [1125, 725], [1195, 785]] },
      { from: 'b_mir_coral', to: 'zm_w1', waypoints: [[1275, 785], [1355, 775]] },
      { from: 'zm_w1', to: 'mirage', waypoints: [[1375, 655], [1372, 555], [1285, 505]] },
    ],
  },

  // ==================== 8. CORAL LAGOON (z_coral.jpg) ====================
  {
    zoneId: 'z_coral',
    city: {
      id: 'coral_haven', name: 'Coral Haven', thaiName: 'อ่าวปะการังคอรัลเฮเวน', kind: 'city', icon: '🏝️', x: 792, y: 342, color: '#10B981',
      rates: { common: 0.62, rare: 0.32, epic: 0.06 }, specialty: ['CMB', 'DCE'],
      miniEvent: { name: 'Pearl Market', desc: 'ตลาดไข่มุก: ขายการ์ดลูกเต๋าและคอมโบมากมาย' },
    },
    landmarks: [
      { id: 'zc_m2', name: 'West Pier', kind: 'road', icon: '·', x: 368, y: 390 },
      { id: 'zc_m1', name: 'East Pier', kind: 'road', icon: '·', x: 1252, y: 385 },
      { id: 'zc_w1', name: 'North Beach', kind: 'warp', warpTarget: 'zo_w1', icon: '🌀', x: 965, y: 155 },
      { id: 'zc_q1', name: 'Cliff Stairs', kind: 'mystery', icon: '❓', x: 1155, y: 185 },
      { id: 'zc_t1', name: 'SW Coral Beach', kind: 'treasure', icon: '💰', x: 268, y: 665 },
      { id: 'zc_t2', name: 'SE Coral Beach', kind: 'treasure', icon: '💰', x: 1318, y: 678 },
      { id: 'zc_wf', name: 'West Jungle Fork', kind: 'road', icon: '·', x: 255, y: 145 },
      { id: 'zc_wpf', name: 'West Beach Fork', kind: 'road', icon: '·', x: 255, y: 392 },
      { id: 'zc_nbf', name: 'North Beach Fork', kind: 'road', icon: '·', x: 678, y: 152 },
    ],
    borders: [
      { id: 'b_coral_dawn', toZone: 'z_dawn', x: 75, y: 45 },
      { id: 'b_coral_aeth', toZone: 'z_aetherion', x: 805, y: 32 },
      { id: 'b_coral_mir', toZone: 'z_mirage', x: 1525, y: 45 },
    ],
    roads: [
      { from: 'b_coral_dawn', to: 'zc_wf', waypoints: [[165, 108]] },
      { from: 'zc_wf', to: 'zc_wpf', waypoints: [[225, 215], [155, 285], [158, 378]] },
      { from: 'zc_wpf', to: 'zc_m2', waypoints: [] },
      { from: 'zc_wf', to: 'zc_nbf', waypoints: [[385, 122], [525, 135]] },
      { from: 'zc_nbf', to: 'b_coral_aeth', waypoints: [] },
      { from: 'zc_m2', to: 'coral_haven', waypoints: [[485, 390], [595, 365], [692, 342]] },
      { from: 'zc_wpf', to: 'zc_t1', waypoints: [[148, 485], [148, 575], [185, 645]] },
      { from: 'coral_haven', to: 'zc_nbf', waypoints: [[692, 342], [608, 275], [568, 228]] },
      { from: 'b_coral_aeth', to: 'zc_w1', waypoints: [] },
      { from: 'zc_w1', to: 'zc_q1', waypoints: [[1065, 142]] },
      { from: 'zc_q1', to: 'b_coral_mir', waypoints: [[1255, 112], [1395, 105]] },
      { from: 'zc_q1', to: 'coral_haven', waypoints: [[1078, 232], [1015, 282], [908, 338]] },
      { from: 'zc_q1', to: 'zc_m1', waypoints: [[1275, 235], [1365, 315], [1335, 375]] },
      { from: 'coral_haven', to: 'zc_m1', waypoints: [[908, 338], [1025, 365], [1135, 398]] },
      { from: 'zc_m1', to: 'zc_t2', waypoints: [[1335, 455], [1415, 535], [1415, 615]] },
    ],
  },
];

// Cross-Zone Border Connections (14 border pairs connecting all 8 Zones seamlessly!)
const CROSS_ZONE_LINKS: [string, string][] = [
  ['b_dawn_iron', 'b_iron_dawn'],
  ['b_dawn_aeth', 'b_aeth_dawn'],
  ['b_dawn_coral', 'b_coral_dawn'],
  ['b_iron_obs', 'b_obs_iron'],
  ['b_iron_aeth', 'b_aeth_iron'],
  ['b_obs_aeth', 'b_aeth_obs'],
  ['b_obs_frost', 'b_frost_obs'],
  ['b_aeth_frost', 'b_frost_aeth'],
  ['b_aeth_lun', 'b_lun_aeth'],
  ['b_aeth_mir', 'b_mir_aeth'],
  ['b_aeth_coral', 'b_coral_aeth'],
  ['b_frost_lun', 'b_lun_frost'],
  ['b_lun_mir', 'b_mir_lun'],
  ['b_mir_coral', 'b_coral_mir'],
];

function iconForKind(kind: NodeKind): string {
  if (kind === 'monster') return '⚔️';
  if (kind === 'treasure') return '💰';
  if (kind === 'mystery') return '❓';
  if (kind === 'warp') return '🌀';
  if (kind === 'event') return '🔥';
  if (kind === 'church') return '⛪';
  return '·';
}

const ZONE_CHURCH_CONFIG: Record<string, { id: string; name: string; thaiName: string; x: number; y: number }> = {
  z_dawn: { id: 'ch_dawn', name: 'Dawn Sanctuary', thaiName: 'วิหารแห่งรุ่งอรุณ', x: 602, y: 292 },
  z_iron: { id: 'ch_iron', name: 'Ironforge Chapel', thaiName: 'โบสถ์ศิลาเหล็กกล้า', x: 668, y: 342 },
  z_obsidian: { id: 'ch_obsidian', name: 'Ashen Sanctuary', thaiName: 'วิหารแห่งเถ้าถ่าน', x: 380, y: 445 },
  z_aetherion: { id: 'ch_aetherion', name: 'Grand Cathedral', thaiName: 'มหาวิหารหลวงเอเธอเรียน', x: 660, y: 325 },
  z_frost: { id: 'ch_frost', name: 'Frostlight Chapel', thaiName: 'โบสถ์แสงเหมันต์', x: 1060, y: 282 },
  z_lunaris: { id: 'ch_lunaris', name: 'Moonlight Chapel', thaiName: 'โบสถ์แสงจันทรา', x: 642, y: 330 },
  z_mirage: { id: 'ch_mirage', name: 'Oasis Sanctuary', thaiName: 'วิหารโอเอซิสกลางทราย', x: 1020, y: 338 },
  z_coral: { id: 'ch_coral', name: 'Seaside Chapel', thaiName: 'โบสถ์ริมอ่าวปะการัง', x: 565, y: 185 },
};

function buildMultiZoneWorld(): BoardNode[] {
  const nodes: BoardNode[] = [];
  const map: Record<string, BoardNode> = {};

  const add = (n: BoardNode) => {
    nodes.push(n);
    map[n.id] = n;
  };
  const link = (a: string, b: string) => {
    if (!map[a] || !map[b]) return;
    if (!map[a].neighbors.includes(b)) map[a].neighbors.push(b);
    if (!map[b].neighbors.includes(a)) map[b].neighbors.push(a);
  };

  const clampBorderX = (x: number) => Math.max(105, Math.min(ZONE_W - 105, x));
  const clampBorderY = (y: number) => Math.max(112, Math.min(ZONE_H - 95, y));
  const clampLandmarkX = (x: number) => Math.max(95, Math.min(ZONE_W - 95, x));
  const clampLandmarkY = (y: number) => Math.max(95, Math.min(ZONE_H - 85, y));

  for (const bp of ZONE_BLUEPRINTS) {
    add({ ...bp.city, zoneId: bp.zoneId, neighbors: [] });
    const chCfg = ZONE_CHURCH_CONFIG[bp.zoneId];
    if (chCfg) {
      add({
        id: chCfg.id,
        name: chCfg.name,
        thaiName: chCfg.thaiName,
        kind: 'church',
        icon: '⛪',
        zoneId: bp.zoneId,
        x: clampLandmarkX(chCfg.x),
        y: clampLandmarkY(chCfg.y),
        color: '#fef08a',
        neighbors: [],
      });
      // z_coral already connects Coral Haven -> Seaside Chapel via the wooden boardwalk road
      if (bp.zoneId !== 'z_coral') {
        link(bp.city.id, chCfg.id);
      }
    }
    for (const lm of bp.landmarks) {
      add({
        ...lm,
        x: lm.kind === 'road' ? lm.x : clampLandmarkX(lm.x),
        y: lm.kind === 'road' ? lm.y : clampLandmarkY(lm.y),
        zoneId: bp.zoneId,
        neighbors: [],
      });
    }
    for (const bd of bp.borders) {
      const targetZone = ZONE_MAP[bd.toZone];
      add({
        id: bd.id,
        name: targetZone.name,
        kind: 'border',
        icon: '🚪',
        zoneId: bp.zoneId,
        leadsToZone: bd.toZone,
        x: clampBorderX(bd.x),
        y: clampBorderY(bd.y),
        color: targetZone.color,
        neighbors: [],
      });
    }

    // Subdivide each local road cleanly with exact pixel waypoints or curved Dokapon tiles
    bp.roads.forEach((rt, rIdx) => {
      const a = map[rt.from];
      const b = map[rt.to];
      if (!a || !b) return;

      let prevId = a.id;
      if (rt.waypoints) {
        rt.waypoints.forEach((wp, i) => {
          const isArr = Array.isArray(wp);
          const wx = Math.round(isArr ? wp[0] : wp.x);
          const wy = Math.round(isArr ? wp[1] : wp.y);
          const kind: NodeKind = isArr ? 'road' : (wp.kind ?? 'road');
          const name = isArr ? 'Zone Trail' : (wp.name ?? 'Zone Trail');
          // Auto-merge/skip road waypoints that sit too close to any Border Gate, Warp Gate, City, or Landmark!
          if (kind === 'road') {
            const nearbySpecial = nodes.find((n) => {
              if (n.zoneId !== bp.zoneId || n.kind === 'road') return false;
              const minDist =
                n.kind === 'city'
                  ? 82
                  : n.kind === 'border'
                  ? 78
                  : n.kind === 'warp'
                  ? 76
                  : 62;
              return Math.hypot(n.x - wx, n.y - wy) < minDist;
            });
            if (nearbySpecial) {
              if (nearbySpecial.id === a.id || nearbySpecial.id === b.id) {
                // Skip redundant road dot crowded right next to this road's own gate/endpoint
                return;
              }
              if (prevId !== nearbySpecial.id) link(prevId, nearbySpecial.id);
              prevId = nearbySpecial.id;
              return;
            }
          }
          // Auto-merge/snap to any existing road node within 46px in the same zone so nodes never overlap!
          const nearby =
            kind === 'road'
              ? nodes.find((n) => n.zoneId === bp.zoneId && n.kind === 'road' && Math.hypot(n.x - wx, n.y - wy) < 46)
              : undefined;
          if (nearby) {
            if (prevId !== nearby.id) link(prevId, nearby.id);
            prevId = nearby.id;
            return;
          }
          const id = `${bp.zoneId}_r${rIdx}_${i + 1}`;
          add({
            id,
            name,
            kind,
            icon: iconForKind(kind),
            zoneId: bp.zoneId,
            x: wx,
            y: wy,
            neighbors: [],
          });
          link(prevId, id);
          prevId = id;
        });
        if (prevId !== b.id) link(prevId, b.id);
        return;
      }

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const bend = rt.curve ?? 0;

      const midTiles = rt.midTiles ?? [];
      const total = midTiles.length + 1;
      midTiles.forEach((tile, i) => {
        const t = (i + 1) / total;
        const arc = Math.sin(t * Math.PI) * bend;
        const id = `${bp.zoneId}_r${rIdx}_${i + 1}`;
        add({
          id,
          name: tile.name ?? 'Zone Trail',
          kind: tile.kind,
          icon: iconForKind(tile.kind),
          zoneId: bp.zoneId,
          x: Math.round(a.x + dx * t + nx * arc),
          y: Math.round(a.y + dy * t + ny * arc),
          neighbors: [],
        });
        link(prevId, id);
        prevId = id;
      });
      link(prevId, b.id);
    });
  }

  for (const [a, b] of CROSS_ZONE_LINKS) {
    link(a, b);
  }

  return nodes;
}

export const NODES: BoardNode[] = buildMultiZoneWorld();
export const NODE_MAP: Record<string, BoardNode> = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const CITIES = NODES.filter((n) => n.kind === 'city');

export interface MonsterDef {
  id: string;
  name: string;
  icon: string;
  tier: 1 | 2 | 3 | 4;
  tierLabel: string;
  hp: number;
  gold: number;
  arch: string;
  startAura: number;
  maxAuraCap: number;
  maxCardsPerTurn: number;
  portrait: string;
  deck: string[];
}

export const MONSTERS: MonsterDef[] = [
  // Tier 1: Starter / Easy (1 card/turn, Common-only basic deck, low HP)
  {
    id: 'm_slime',
    name: 'Meadow Slime',
    icon: '🟢',
    tier: 1,
    tierLabel: 'Tier 1 · ง่าย',
    hp: 28,
    gold: 75,
    arch: 'UNI',
    startAura: 1,
    maxAuraCap: 2,
    maxCardsPerTurn: 1,
    portrait: '/assets/monsters/mon_slime.jpg',
    deck: ['C01', 'C01', 'C05', 'C07', 'C19'],
  },
  {
    id: 'm_wolf',
    name: 'Shadowfang Wolf',
    icon: '🐺',
    tier: 1,
    tierLabel: 'Tier 1 · ง่าย',
    hp: 34,
    gold: 90,
    arch: 'PHY',
    startAura: 2,
    maxAuraCap: 2,
    maxCardsPerTurn: 1,
    portrait: '/assets/monsters/mon_wolf.jpg',
    deck: ['C01', 'C01', 'C05', 'C14', 'C02'],
  },
  // Tier 2: Mid-Island (max 2 cards/turn, Common deck)
  {
    id: 'm_serpent',
    name: 'Coral Serpent',
    icon: '🐍',
    tier: 2,
    tierLabel: 'Tier 2 · ปานกลาง',
    hp: 42,
    gold: 110,
    arch: 'CMB',
    startAura: 2,
    maxAuraCap: 3,
    maxCardsPerTurn: 2,
    portrait: '/assets/monsters/mon_serpent.jpg',
    deck: ['C13', 'C14', 'C15', 'C27', 'C28', 'C19'],
  },
  {
    id: 'm_wisp',
    name: 'Arcane Wisp',
    icon: '👻',
    tier: 2,
    tierLabel: 'Tier 2 · ปานกลาง',
    hp: 44,
    gold: 115,
    arch: 'MAG',
    startAura: 2,
    maxAuraCap: 3,
    maxCardsPerTurn: 2,
    portrait: '/assets/monsters/mon_wisp.jpg',
    deck: ['C07', 'C07', 'C09', 'C11', 'C25', 'C08'],
  },
  // Tier 3: High-Zone (max 2 cards/turn, 5 Common + 1 Rare)
  {
    id: 'm_viper',
    name: 'Mirage Assassin',
    icon: '🦂',
    tier: 3,
    tierLabel: 'Tier 3 · ท้าทาย',
    hp: 52,
    gold: 135,
    arch: 'CMB',
    startAura: 2,
    maxAuraCap: 3,
    maxCardsPerTurn: 2,
    portrait: '/assets/monsters/mon_viper.jpg',
    deck: ['C13', 'C14', 'C15', 'C16', 'C17', 'R14'],
  },
  {
    id: 'm_golem',
    name: 'Obsidian Golem',
    icon: '🗿',
    tier: 3,
    tierLabel: 'Tier 3 · ท้าทาย',
    hp: 60,
    gold: 155,
    arch: 'PHY',
    startAura: 2,
    maxAuraCap: 4,
    maxCardsPerTurn: 2,
    portrait: '/assets/monsters/mon_golem.jpg',
    deck: ['C01', 'C02', 'C05', 'C06', 'C26', 'R02'],
  },
];

const TIER_UPGRADE_CARDS: Record<'PHY' | 'MAG' | 'CMB' | 'UNI', { rare: string[]; epic: string[] }> = {
  PHY: { rare: ['R01', 'R02', 'R04'], epic: ['E01', 'E02'] },
  MAG: { rare: ['R07', 'R09', 'R11'], epic: ['E03', 'E04'] },
  CMB: { rare: ['R13', 'R14', 'R16'], epic: ['E05', 'E06'] },
  UNI: { rare: ['R24', 'R25', 'R28'], epic: ['E07', 'E08'] },
};

export function scaleMonsterForRound(
  base: MonsterDef,
  round: number,
  difficulty: AiDifficulty = 'normal',
  gameMode: GameMode = 'quick'
): MonsterDef {
  const r = Math.max(1, Math.floor(round));
  // Tier escalates steadily as the match goes longer:
  // R1–8: +0 Tier | R9–18: +1 Tier | R19–30: +2 Tier | R31+: Tier 4 Awakened!
  const tierBoost = r >= 31 ? 3 : r >= 19 ? 2 : r >= 9 ? 1 : 0;
  const scaledTier = Math.min(4, base.tier + tierBoost) as 1 | 2 | 3 | 4;

  // Game Mode-aligned HP scaling (Standard 100->200 | Epic Boss 150->250 | Zenith Nightmare 200->300)
  const extraRounds = Math.max(0, r - 5);
  const modeCfg =
    gameMode === 'nightmare'
      ? { baseMult: 1.55, perRound: 0.05, tierStep: 0.22, maxCap: 3.35 }
      : gameMode === 'full'
      ? { baseMult: 1.3, perRound: 0.04, tierStep: 0.19, maxCap: 2.75 }
      : { baseMult: 1.0, perRound: 0.032, tierStep: 0.16, maxCap: 2.15 };
  const diffFactor = difficulty === 'easy' ? 0.9 : difficulty === 'hard' ? 1.12 : 1.0;
  const rawHpMult = (modeCfg.baseMult + extraRounds * modeCfg.perRound + tierBoost * modeCfg.tierStep) * diffFactor;
  const hpMult = Math.min(modeCfg.maxCap * diffFactor, rawHpMult);
  const goldMult = Math.min(2.8, (gameMode === 'nightmare' ? 1.25 : gameMode === 'full' ? 1.1 : 1.0) + extraRounds * 0.03 + tierBoost * 0.15);

  const archKey: 'PHY' | 'MAG' | 'CMB' | 'UNI' =
    base.arch === 'PHY' || base.arch === 'MAG' || base.arch === 'CMB' ? base.arch : 'UNI';
  const upPool = TIER_UPGRADE_CARDS[archKey];
  const scaledDeck = [...base.deck];
  if (scaledTier >= 2 && tierBoost >= 1) {
    scaledDeck.push(upPool.rare[0]);
  }
  if (scaledTier >= 3 && tierBoost >= 1) {
    scaledDeck.push(upPool.rare[1], upPool.rare[2]);
  }
  if (scaledTier >= 4) {
    scaledDeck.push(upPool.epic[0], upPool.epic[1]);
  }

  const tierNames: Record<1 | 2 | 3 | 4, string> = {
    1: 'Tier 1 · ง่าย',
    2: 'Tier 2 · ปานกลาง',
    3: 'Tier 3 · ท้าทาย',
    4: 'Tier 4 · อสูรคลั่ง',
  };

  return {
    ...base,
    tier: scaledTier,
    tierLabel: tierBoost > 0 ? `${tierNames[scaledTier]} (R${r})` : tierNames[scaledTier],
    hp: Math.round(base.hp * hpMult),
    gold: Math.round(base.gold * goldMult),
    startAura: Math.min(5, base.startAura + (tierBoost >= 2 ? 1 : 0)),
    maxAuraCap: Math.min(6, base.maxAuraCap + tierBoost),
    maxCardsPerTurn: Math.min(3, base.maxCardsPerTurn + (tierBoost >= 2 ? 1 : 0)),
    deck: scaledDeck,
  };
}

export function getMonsterForZone(
  zoneId: string,
  round = 1,
  difficulty: AiDifficulty = 'normal',
  gameMode: GameMode = 'quick'
): MonsterDef {
  const z = ZONE_MAP[zoneId];
  let base = MONSTERS[Math.floor(Math.random() * MONSTERS.length)];
  if (z && z.monsterIds.length > 0) {
    const pickId = z.monsterIds[Math.floor(Math.random() * z.monsterIds.length)];
    const found = MONSTERS.find((m) => m.id === pickId);
    if (found) base = found;
  }
  return scaleMonsterForRound(base, round, difficulty, gameMode);
}

export const WORLD_BOSS = {
  id: 'boss_wyrm',
  name: 'Crimson Wyrm (Awakened)',
  icon: '🐉',
  tier: 4 as const,
  tierLabel: 'Tier 4 · WORLD BOSS',
  maxHp: 360,
  gold: 260,
  arch: 'HYB',
  startAura: 3,
  maxAuraCap: 5,
  maxCardsPerTurn: 3,
  portrait: '/assets/monsters/mon_wyrm.jpg',
  deck: ['R01', 'R03', 'R07', 'R09', 'R24', 'E01', 'E03', 'E05', 'L02'],
};

export const SERVER_EVENTS = [
  {
    id: 'world_boss',
    name: 'World Boss: Crimson Wyrm',
    icon: '🐉',
    rewardCardId: 'L02',
    locationNode: 'n_arena',
    duration: 4,
    desc: "มังกรแดงตื่นขึ้นที่ Event Arena (Obsidian Caldera)! ต้องทำดาเมจรวมสูงสุดและอย่างน้อย 120 DMG จึงจะรับ Legend [Dragon's Heart]!",
  },
  {
    id: 'auction',
    name: 'Grand Island Auction',
    icon: '🔨',
    rewardCardId: 'L04',
    altRewardCardId: 'L01',
    locationNode: 'aetherion',
    duration: 2,
    desc: 'ตลาดประมูลลับเปิดแล้ว! ราคาเริ่มต้น 450 G แข่งกันเสนอราคา Gold ชิงการ์ด Legend!',
  },
  {
    id: 'meteor_rush',
    name: 'Golden Meteor Rush',
    icon: '☄️',
    rewardCardId: 'L03',
    locationNode: 'n_astral',
    duration: 4,
    desc: 'ดาวตกแห่งกาลเวลาตกลงที่ Starfall Ridge (Frostspire)! ต้องพิชิต Chronos Meteor Titan (165 HP) จึงจะคว้า [Chronos Hourglass]!',
  },
  {
    id: 'eclipse',
    name: 'Eclipse Battle Royale',
    icon: '🌑',
    rewardCardId: 'L05',
    locationNode: 'aetherion',
    duration: 3,
    desc: 'คืนจันทรุปราคา! ต้องชนะการต่อสู้มากที่สุดและอย่างน้อย 3 ครั้งในช่วงอีเวนต์จึงจะรับ [Eclipse Sovereign]!',
  },
];

export const MYSTERY_EVENTS = [
  { title: 'พ่อค้าเร่ลึกลับ', desc: 'คุณเจอพ่อค้าเร่แจกการ์ดเวทแผนที่ฟรี 1 ใบ!', type: 'free_spell' as const },
  { title: 'ช่างทำลูกเต๋าพเนจร', desc: 'ได้รับการ์ดลูกเต๋า (Dice Card) ฟรี 1 ใบ!', type: 'free_dice' as const },
  { title: 'น้ำพุศักดิ์สิทธิ์', desc: 'ดื่มน้ำจากบ่อวิเศษ ฟื้นฟู HP +35 หน่วย!', type: 'heal' as const, amount: 35 },
  { title: 'หีบสมบัติที่ซ่อนอยู่', desc: 'พบถุงเหรียญทองโบราณ! ได้รับ +140 G', type: 'gold' as const, amount: 140 },
  { title: 'กับดักโจรป่า', desc: 'โดนซุ่มโจมตี! เสีย HP 15 หน่วย แต่เก็บเงินคืนมาได้ 60 G', type: 'trap' as const, dmg: 15, gold: 60 },
  { title: 'คัมภีร์เก่าแก่', desc: 'ค้นพบการ์ด Rare สุ่ม 1 ใบตกอยู่กลางซากปรักหักพัง!', type: 'free_rare' as const },
];
