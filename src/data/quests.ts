import { getCard } from './cards';
import { NODE_MAP } from './world';
import { CityQuestDef, GameState, PlayerState, QuestStepDef } from '../types/game';

// 18 Rich Multi-Step Story Quests (3 distinct quests per each of the 6 Quest Cities — 1 rolled randomly per city every match!)
export const CITY_QUEST_POOL: Record<string, CityQuestDef[]> = {
  port_dawn: [
    {
      id: 'q_dawn_1',
      title: 'บุกเบิกเส้นทางชายฝั่งรุ่งอรุณ',
      story: 'กองเรือของ Port Dawn ถูกมอนสเตอร์ปิดล้อมเส้นทางเดินเรือ กัปตันท่าเรือต้องการนักผจญภัยที่พิสูจน์ฝีมือทั้งการรบและการสำรวจเกาะ',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Port Dawn',
      type: 'multi',
      steps: [
        { kind: 'kill_monsters', target: 3, label: 'ปราบมอนสเตอร์บนเกาะ 3 ตัว' },
        { kind: 'visit_cities_count', target: 3, label: 'เดินทางสำรวจเมืองต่างๆ อย่างน้อย 3 แห่ง' },
        { kind: 'pay_gold', target: 160, label: 'มอบทุนซ่อมเรือ 160 G ตอนส่งเควส' },
      ],
      rewardCardId: 'U01',
      rewardGold: 80,
    },
    {
      id: 'q_dawn_2',
      title: 'เข็มทิศแห่งอ่าวปะการัง',
      story: 'ชิ้นส่วนของ Dawn Compass ถูกพัดไปตกที่อ่าวปะการังและป่าจันทรา คุณต้องตามหาเบาะแสและสะสมการ์ดให้พร้อมก่อนกลับมาประกอบใหม่',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Port Dawn',
      type: 'multi',
      steps: [
        { kind: 'visit_city', cityId: 'coral_haven', label: 'เดินทางไปสำรวจเมือง Coral Haven' },
        { kind: 'win_battles', target: 3, label: 'ชนะการต่อสู้รวม 3 ครั้ง' },
        { kind: 'own_cards', target: 13, label: 'สะสมการ์ดในคอลเลกชันครบ 13 ใบ' },
      ],
      rewardCardId: 'U01',
      rewardGold: 100,
    },
    {
      id: 'q_dawn_3',
      title: 'กวาดล้างโจรสลัดน่านน้ำ',
      story: 'มอนสเตอร์และนักล่าคู่แข่งเริ่มออกปล้นเรือสินค้าในเขตชายฝั่ง พิสูจน์ความแข็งแกร่งและเตรียมเสบียงให้พร้อม',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Port Dawn',
      type: 'multi',
      steps: [
        { kind: 'kill_monsters', target: 4, label: 'ปราบมอนสเตอร์บนเกาะ 4 ตัว' },
        { kind: 'own_rare_plus', target: 3, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 3 ใบ' },
        { kind: 'min_hp', target: 70, label: 'กลับมาส่งเควสโดยมี HP เหลืออย่างน้อย 70' },
      ],
      rewardCardId: 'U01',
      rewardGold: 110,
    },
  ],

  ironforge: [
    {
      id: 'q_iron_1',
      title: 'บททดสอบเตาหลอมไททัน',
      story: 'ช่างตีเหล็กแห่ง Ironforge ไม่ยอมมอบ Titan’s Anvil ให้คนอ่อนแอ ต้องผ่านการต่อสู้จริงและนำแร่มีค่ามาถวายเตาหลอม',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Ironforge',
      type: 'multi',
      steps: [
        { kind: 'win_battles', target: 4, label: 'ชนะการต่อสู้รวม 4 ครั้ง' },
        { kind: 'own_rare_plus', target: 4, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 4 ใบ' },
        { kind: 'pay_gold', target: 220, label: 'จ่ายค่าหลอมแร่เหล็ก 220 G ตอนส่งเควส' },
      ],
      rewardCardId: 'U02',
      rewardGold: 0,
    },
    {
      id: 'q_iron_2',
      title: 'พิชิตหุบเขาลาวาและขุนเขาเหล็ก',
      story: 'ไฟจากภูเขาไฟออบซิเดียนคือแหล่งพลังงานเดียวที่ปลุกพลังทั่งไททันได้ จงเดินทางฝ่าแดนภูเขาไฟและกำจัดมอนสเตอร์ให้สิ้น',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Ironforge',
      type: 'multi',
      steps: [
        { kind: 'visit_city', cityId: 'obsidian', label: 'เดินทางไปถึงเมือง Obsidian Citadel' },
        { kind: 'kill_monsters', target: 4, label: 'ปราบมอนสเตอร์บนเกาะ 4 ตัว' },
        { kind: 'min_hp', target: 65, label: 'กลับมาส่งเควสโดยมี HP เหลืออย่างน้อย 65' },
      ],
      rewardCardId: 'U02',
      rewardGold: 120,
    },
    {
      id: 'q_iron_3',
      title: 'คลังอาวุธแห่งผู้พิทักษ์',
      story: 'หัวหน้าช่างต้องการเห็นนักรบที่สั่งสมคลังการ์ดอันแข็งแกร่งและผ่านศึกมาอย่างโชกโชน',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Ironforge',
      type: 'multi',
      steps: [
        { kind: 'win_battles', target: 5, label: 'ชนะการต่อสู้รวม 5 ครั้ง' },
        { kind: 'own_cards', target: 15, label: 'สะสมการ์ดในคอลเลกชันครบ 15 ใบ' },
        { kind: 'visit_cities_count', target: 4, label: 'เดินทางเยือนเมืองต่างๆ อย่างน้อย 4 แห่ง' },
      ],
      rewardCardId: 'U02',
      rewardGold: 140,
    },
  ],

  mirage: [
    {
      id: 'q_mirage_1',
      title: 'คาราวานข้ามทะเลทรายและป่าจันทรา',
      story: 'พ่อค้าลึกลับแห่ง Mirage Bazaar ต้องการให้คุณส่งหีบอาร์เคนไปยังวิหารจันทราและเมืองน้ำแข็ง ก่อนกลับมารับตะเกียงจินนี่',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Mirage Bazaar',
      type: 'multi',
      steps: [
        { kind: 'visit_city', cityId: 'lunaris', label: 'เดินทางไปเยือน Lunaris Sanctum' },
        { kind: 'visit_city', cityId: 'frostspire', label: 'เดินทางไปเยือน Frostspire' },
        { kind: 'own_cards', target: 15, label: 'สะสมการ์ดในคอลเลกชันครบ 15 ใบ' },
      ],
      rewardCardId: 'U03',
      rewardGold: 150,
    },
    {
      id: 'q_mirage_2',
      title: 'สัญญาตลาดมืดแห่งมิราจ',
      story: 'ตะเกียงจินนี่ถูกซ่อนในห้องนิรภัยใต้ดิน มีเพียงนักล่าที่ร่ำรวยและสะสมการ์ดหายากได้เท่านั้นจึงจะเปิดผนึกได้',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Mirage Bazaar',
      type: 'multi',
      steps: [
        { kind: 'pay_gold', target: 260, label: 'จ่ายค่าปลดผนึกตลาดมืด 260 G ตอนส่งเควส' },
        { kind: 'own_rare_plus', target: 4, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 4 ใบ' },
        { kind: 'kill_monsters', target: 3, label: 'ปราบมอนสเตอร์บนเกาะ 3 ตัว' },
      ],
      rewardCardId: 'U03',
      rewardGold: 0,
    },
    {
      id: 'q_mirage_3',
      title: 'นักเดินทางเจ็ดโอเอซิส',
      story: 'จินนี่จะยอมรับเฉพาะผู้ที่เดินทางผ่านครึ่งทวีปและเอาชนะอุปสรรคกลางทางมาได้เท่านั้น',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Mirage Bazaar',
      type: 'multi',
      steps: [
        { kind: 'visit_cities_count', target: 5, label: 'เดินทางสำรวจเมืองต่างๆ อย่างน้อย 5 แห่ง' },
        { kind: 'win_battles', target: 4, label: 'ชนะการต่อสู้รวม 4 ครั้ง' },
        { kind: 'min_hp', target: 70, label: 'กลับมาส่งเควสโดยมี HP เหลืออย่างน้อย 70' },
      ],
      rewardCardId: 'U03',
      rewardGold: 160,
    },
  ],

  aetherion: [
    {
      id: 'q_aeth_1',
      title: 'ราชโองการแห่งเอเธอเรียน',
      story: 'มงกุฎแห่งเอเธอร์มอบให้เฉพาะผู้พิชิตที่เยี่ยมเยือนเมืองใหญ่ทั่วเกาะ ถือครองการ์ดหายาก และถวายเครื่องบรรณาการแด่ราชสำนัก',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Aetherion Capital',
      type: 'multi',
      steps: [
        { kind: 'visit_cities_count', target: 5, label: 'เดินทางเยือนเมืองต่างๆ อย่างน้อย 5 แห่ง' },
        { kind: 'own_rare_plus', target: 5, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 5 ใบ' },
        { kind: 'pay_gold', target: 300, label: 'ถวายบรรณาการราชสำนัก 300 G ตอนส่งเควส' },
      ],
      rewardCardId: 'U04',
      rewardGold: 0,
    },
    {
      id: 'q_aeth_2',
      title: 'ผู้พิทักษ์บัลลังก์กลางทวีป',
      story: 'สภาจอมเวทต้องการนักล่าที่พิสูจน์ความแกร่งในสนามรบและรักษาสภาพร่างกายให้สมบูรณ์พร้อม',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Aetherion Capital',
      type: 'multi',
      steps: [
        { kind: 'win_battles', target: 5, label: 'ชนะการต่อสู้รวม 5 ครั้ง' },
        { kind: 'own_cards', target: 17, label: 'สะสมการ์ดในคอลเลกชันครบ 17 ใบ' },
        { kind: 'min_hp', target: 80, label: 'กลับมาส่งเควสโดยมี HP เหลืออย่างน้อย 80' },
      ],
      rewardCardId: 'U04',
      rewardGold: 150,
    },
    {
      id: 'q_aeth_3',
      title: 'พันธมิตรสี่ทิศแห่งเอเธอร์',
      story: 'เดินทางเชื่อมสัมพันธ์ระหว่างเมืองท่า, เมืองเหล็ก และเมืองน้ำแข็ง เพื่อรวบรวมตราสัญลักษณ์สู่เมืองหลวง',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Aetherion Capital',
      type: 'multi',
      steps: [
        { kind: 'visit_city', cityId: 'ironforge', label: 'เดินทางไปเยือน Ironforge' },
        { kind: 'visit_city', cityId: 'frostspire', label: 'เดินทางไปเยือน Frostspire' },
        { kind: 'pay_gold', target: 240, label: 'ชำระค่าธรรมเนียมสภา 240 G ตอนส่งเควส' },
      ],
      rewardCardId: 'U04',
      rewardGold: 0,
    },
  ],

  obsidian: [
    {
      id: 'q_obs_1',
      title: 'พิธีโลหิตแห่งปากปล่องภูเขาไฟ',
      story: 'ดาบเพลิง Cinder Blade จะยอมรับเฉพาะนักสู้ที่พิชิตศัตรูมากมายและยืนหยัดกลางเปลวลาวาได้เท่านั้น',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Obsidian Citadel',
      type: 'multi',
      steps: [
        { kind: 'kill_monsters', target: 4, label: 'ปราบมอนสเตอร์บนเกาะ 4 ตัว' },
        { kind: 'win_battles', target: 5, label: 'ชนะการต่อสู้รวม 5 ครั้ง' },
        { kind: 'own_rare_plus', target: 4, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 4 ใบ' },
      ],
      rewardCardId: 'U05',
      rewardGold: 160,
    },
    {
      id: 'q_obs_2',
      title: 'คมดาบหลอมเหล็กและเพลิง',
      story: 'นำเหล็กกล้าจาก Ironforge กลับมาหลอมในปล่องภูเขาไฟ Obsidian พร้อมปราบอสูรเฝ้าทาง',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Obsidian Citadel',
      type: 'multi',
      steps: [
        { kind: 'visit_city', cityId: 'ironforge', label: 'เดินทางไปเยือน Ironforge' },
        { kind: 'kill_monsters', target: 4, label: 'ปราบมอนสเตอร์บนเกาะ 4 ตัว' },
        { kind: 'pay_gold', target: 240, label: 'จ่ายค่าหลอมดาบลาวา 240 G ตอนส่งเควส' },
      ],
      rewardCardId: 'U05',
      rewardGold: 0,
    },
    {
      id: 'q_obs_3',
      title: 'จ้าวสังเวียนออบซิเดียน',
      story: 'นักรบแห่งออบซิเดียนต้องมีทั้งพลังต่อสู้และคลังการ์ดอันหลากหลายพร้อมรับมือทุกศัตรู',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Obsidian Citadel',
      type: 'multi',
      steps: [
        { kind: 'win_battles', target: 6, label: 'ชนะการต่อสู้รวม 6 ครั้ง' },
        { kind: 'own_cards', target: 16, label: 'สะสมการ์ดในคอลเลกชันครบ 16 ใบ' },
        { kind: 'min_hp', target: 70, label: 'กลับมาส่งเควสโดยมี HP เหลืออย่างน้อย 70' },
      ],
      rewardCardId: 'U05',
      rewardGold: 180,
    },
  ],

  lunaris: [
    {
      id: 'q_lun_1',
      title: 'หอคัมภีร์แสงจันทร์',
      story: 'นักบวชหญิงแห่ง Lunaris Sanctum ต้องการให้ผู้แสวงบุญรวบรวมความรู้จากการ์ดทั่วเกาะและเยือนเมืองหลวงเอเธอเรียน',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Lunaris Sanctum',
      type: 'multi',
      steps: [
        { kind: 'own_cards', target: 18, label: 'สะสมการ์ดในคอลเลกชันครบ 18 ใบ' },
        { kind: 'own_rare_plus', target: 5, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 5 ใบ' },
        { kind: 'visit_city', cityId: 'aetherion', label: 'เดินทางไปเยือน Aetherion Capital' },
      ],
      rewardCardId: 'U06',
      rewardGold: 140,
    },
    {
      id: 'q_lun_2',
      title: 'กระจกเงาแห่งแดนหิมะและทะเลทราย',
      story: 'แสงจันทร์จะสะท้อนพลังเต็มที่เมื่อผู้ถือครองเคยเหยียบทั้งยอดเขาน้ำแข็งและทะเลทรายมิราจ',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Lunaris Sanctum',
      type: 'multi',
      steps: [
        { kind: 'visit_city', cityId: 'frostspire', label: 'เดินทางไปเยือน Frostspire' },
        { kind: 'visit_city', cityId: 'mirage', label: 'เดินทางไปเยือน Mirage Bazaar' },
        { kind: 'win_battles', target: 4, label: 'ชนะการต่อสู้รวม 4 ครั้ง' },
      ],
      rewardCardId: 'U06',
      rewardGold: 150,
    },
    {
      id: 'q_lun_3',
      title: 'พิธีชำระจิตจันทรา',
      story: 'พิสูจน์ความบริสุทธิ์แห่งจิตวิญญาณด้วยการปราบอสูรมืด รักษาพลังชีวิตให้เต็มเปี่ยม และถวายเครื่องบูชาแสงจันทร์',
      desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกลับมาส่งเควสที่ Lunaris Sanctum',
      type: 'multi',
      steps: [
        { kind: 'kill_monsters', target: 4, label: 'ปราบมอนสเตอร์บนเกาะ 4 ตัว' },
        { kind: 'min_hp', target: 85, label: 'กลับมาส่งเควสโดยมี HP เหลืออย่างน้อย 85' },
        { kind: 'pay_gold', target: 220, label: 'ถวายเครื่องบูชาแสงจันทร์ 220 G ตอนส่งเควส' },
      ],
      rewardCardId: 'U06',
      rewardGold: 0,
    },
  ],
};

export function rollMatchCityQuests(): Record<string, CityQuestDef> {
  const rolled: Record<string, CityQuestDef> = {};
  Object.entries(CITY_QUEST_POOL).forEach(([cityId, list]) => {
    const pick = list[Math.floor(Math.random() * list.length)];
    rolled[cityId] = pick;
  });
  return rolled;
}

export function getCityQuest(state: GameState, cityId: string): CityQuestDef | undefined {
  if (state.cityQuests && state.cityQuests[cityId]) return state.cityQuests[cityId];
  return NODE_MAP[cityId]?.quest;
}

export function isCityQuestDiscovered(state: GameState, cityId: string): boolean {
  if (!state.discoveredQuestCities) return false;
  return state.discoveredQuestCities.includes(cityId);
}

export function discoverCityQuest(state: GameState, cityId: string): void {
  if (!state.discoveredQuestCities) state.discoveredQuestCities = [];
  if (!state.discoveredQuestCities.includes(cityId)) {
    state.discoveredQuestCities.push(cityId);
  }
}

export interface StepEvalResult {
  step: QuestStepDef;
  done: boolean;
  progressText: string;
}

export function evaluateQuestSteps(player: PlayerState, quest: CityQuestDef): {
  results: StepEvalResult[];
  completedCount: number;
  totalCount: number;
  allDone: boolean;
} {
  const steps: QuestStepDef[] = quest.steps && quest.steps.length > 0
    ? quest.steps
    : quest.type === 'kill_monsters'
    ? [{ kind: 'kill_monsters', target: quest.target ?? 2, label: `ปราบมอนสเตอร์ ${quest.target ?? 2} ตัว` }]
    : quest.type === 'win_battles'
    ? [{ kind: 'win_battles', target: quest.target ?? 3, label: `ชนะการต่อสู้ ${quest.target ?? 3} ครั้ง` }]
    : quest.type === 'pay_gold'
    ? [{ kind: 'pay_gold', target: quest.target ?? 180, label: `จ่าย ${quest.target ?? 180} G` }]
    : quest.type === 'visit_city' && quest.targetCity
    ? [{ kind: 'visit_city', cityId: quest.targetCity, label: `เยือนเมือง ${NODE_MAP[quest.targetCity]?.name ?? quest.targetCity}` }]
    : [{ kind: 'own_cards', target: quest.target ?? 12, label: `สะสมการ์ด ${quest.target ?? 12} ใบ` }];

  const rarePlusCount = player.collection.filter((id) => {
    const r = getCard(id)?.rarity;
    return r === 'rare' || r === 'epic' || r === 'unique' || r === 'legend';
  }).length;

  // Fresh per-quest progress: subtract stats recorded at the moment the quest was accepted!
  const base = player.questBaselines?.[quest.id];

  const results: StepEvalResult[] = steps.map((s) => {
    if (s.kind === 'kill_monsters') {
      const gained = base ? Math.max(0, player.stats.monstersKilled - base.monstersKilled) : player.stats.monstersKilled;
      const cur = Math.min(s.target, gained);
      return { step: s, done: gained >= s.target, progressText: `${cur}/${s.target}` };
    }
    if (s.kind === 'win_battles') {
      const gained = base ? Math.max(0, player.stats.battlesWon - base.battlesWon) : player.stats.battlesWon;
      const cur = Math.min(s.target, gained);
      return { step: s, done: gained >= s.target, progressText: `${cur}/${s.target}` };
    }
    if (s.kind === 'win_pvp') {
      const gained = base ? Math.max(0, player.stats.pvpWon - base.pvpWon) : player.stats.pvpWon;
      const cur = Math.min(s.target, gained);
      return { step: s, done: gained >= s.target, progressText: `${cur}/${s.target}` };
    }
    if (s.kind === 'visit_city') {
      const ok = base ? base.visitedCitiesSince.includes(s.cityId) : player.visitedCities.includes(s.cityId);
      return { step: s, done: ok, progressText: ok ? 'ถึงแล้ว' : 'ยังไม่ถึง' };
    }
    if (s.kind === 'visit_cities_count') {
      const gained = base ? base.visitedCitiesSince.length : player.visitedCities.length;
      const cur = Math.min(s.target, gained);
      return { step: s, done: gained >= s.target, progressText: `${cur}/${s.target} เมือง` };
    }
    if (s.kind === 'own_cards') {
      if (base) {
        const deltaTarget = Math.max(2, s.target - 11);
        const gained = Math.max(0, player.collection.length - base.collectionCount);
        const cur = Math.min(deltaTarget, gained);
        return {
          step: { ...s, label: `หาการ์ดใหม่เพิ่ม ${deltaTarget} ใบหลังรับเควส` },
          done: gained >= deltaTarget,
          progressText: `${cur}/${deltaTarget} ใบใหม่`,
        };
      }
      const cur = Math.min(s.target, player.collection.length);
      return { step: s, done: player.collection.length >= s.target, progressText: `${cur}/${s.target} ใบ` };
    }
    if (s.kind === 'own_rare_plus') {
      if (base) {
        const deltaTarget = Math.max(2, Math.min(4, s.target - 1));
        const gained = Math.max(0, rarePlusCount - base.rarePlusCount);
        const cur = Math.min(deltaTarget, gained);
        return {
          step: { ...s, label: `หาการ์ด Rare ขึ้นไปเพิ่ม ${deltaTarget} ใบหลังรับเควส` },
          done: gained >= deltaTarget,
          progressText: `${cur}/${deltaTarget} ใบใหม่`,
        };
      }
      const cur = Math.min(s.target, rarePlusCount);
      return { step: s, done: rarePlusCount >= s.target, progressText: `${cur}/${s.target} ใบ` };
    }
    if (s.kind === 'pay_gold') {
      const ok = player.gold >= s.target;
      return { step: s, done: ok, progressText: `${player.gold}/${s.target} G` };
    }
    // min_hp
    const ok = player.hp >= s.target;
    return { step: s, done: ok, progressText: `${player.hp}/${s.target} HP` };
  });

  const completedCount = results.filter((r) => r.done).length;
  return {
    results,
    completedCount,
    totalCount: results.length,
    allDone: completedCount === results.length,
  };
}

// ==================== SECRET WANDERING NPC QUESTS (5% Encounter on Road Tiles!) ====================
export interface SecretDialogueChoice {
  label: string;
  grantsQuest: boolean;
  reply: string;
  bonusGold?: number;
}

export interface SecretNpcQuestDef extends CityQuestDef {
  npcName: string;
  npcRole: string;
  npcIcon: string;
  npcPortrait: string;
  npcGreeting: string;
  dialogueIntro: string;
  dialogueChoices: SecretDialogueChoice[];
}

export const SECRET_NPC_QUESTS: SecretNpcQuestDef[] = [
  {
    id: 'sq_lantern',
    npcName: 'Old Cartographer',
    npcRole: 'นักทำแผนที่พเนจรแห่งทวีป',
    npcIcon: '🧙‍♂️',
    npcPortrait: '/assets/npcs/npc_cartographer.jpg',
    npcGreeting: '“โชคดีเหลือเกินที่ได้พบเจ้ากลางทาง! ข้ากำลังตามหาผู้กล้าที่เดินสำรวจเกาะนี้จนทั่ว เพื่อสืบทอดโคมไฟนำทางแห่งนักเดินทาง...”',
    dialogueIntro: '“ช้าก่อน นักเดินทาง! เจ้ารู้จักเส้นทางลับของเกาะนี้ดีแค่ไหน? ข้าทำแผนที่หายไปหลายส่วน และกำลังหาคนที่ไว้ใจได้มารับช่วงต่อ...”',
    dialogueChoices: [
      {
        label: '🗺️ “ข้ากำลังออกสำรวจทุกเมืองบนเกาะนี้ หากท่านต้องการความช่วยเหลือ ข้ายินดีรับทำแผนที่ให้!”',
        grantsQuest: true,
        reply: '“ฮ่า! ดวงตาของเจ้าเต็มไปด้วยจิตวิญญาณนักสำรวจจริงๆ! ถ้างั้นจงรับบททดสอบของข้าไป แล้ว [Wayfarer’s Lantern] จะเป็นของเจ้า!”',
      },
      {
        label: '🧭 “แผนที่ของท่านมีเบาะแสเกี่ยวกับเมืองหลวงไหม? ข้าจะช่วยสืบเส้นทางให้แลกกับความลับนั้น”',
        grantsQuest: true,
        reply: '“ฉลาดและรอบคอบดีมาก! ตกลง ข้าจะมอบเควสลับนี้ให้เจ้า พร้อมโคมไฟนำทางเมื่อทำสำเร็จ!”',
      },
      {
        label: '💰 “ข้าไม่สนใจทำแผนที่หรอก มีทองหรือของฟรีแจกบ้างไหม?”',
        grantsQuest: false,
        reply: '“เฮ้อ... นักล่าที่มองแต่เงินทองคงไม่เหมาะกับโคมไฟของข้าหรอก อ่ะ เอาค่าผ่านทางไป 35 G แล้วเดินต่อไปเถอะ”',
        bonusGold: 35,
      },
    ],
    title: 'ตะเกียงแห่งนักเดินทางไร้พรมแดน',
    story: 'นักทำแผนที่ชราซ่อน Wayfarer’s Lantern ไว้สำหรับผู้ที่พิชิตเส้นทางข้ามเมืองและเอาตัวรอดจากอสูรกลางทางได้',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันทีทุกที่!',
    type: 'multi',
    steps: [
      { kind: 'visit_cities_count', target: 4, label: 'เดินทางเยือนเมืองต่างๆ อย่างน้อย 4 แห่ง' },
      { kind: 'kill_monsters', target: 3, label: 'ปราบมอนสเตอร์บนเกาะ 3 ตัว' },
      { kind: 'pay_gold', target: 180, label: 'มอบทุนจัดทำแผนที่ 180 G ตอนส่งเควส' },
    ],
    rewardCardId: 'U07',
    rewardGold: 100,
  },
  {
    id: 'sq_grimoire',
    npcName: 'Astral Archivist',
    npcRole: 'บรรณารักษ์พเนจรแห่งอาร์เคน',
    npcIcon: '🧝‍♀️',
    npcPortrait: '/assets/npcs/npc_archivist.jpg',
    npcGreeting: '“กระแสเวทในตัวเจ้าน่าสนใจมาก... หากเจ้ารวบรวมความรู้จากคัมภีร์การ์ดได้มากพอ ข้าจะมอบ Astral Grimoire ให้เจ้า”',
    dialogueIntro: '“หยุดก่อน... กระแสพลังงานการ์ดรอบตัวเจ้าเปล่งประกายแปลกตา เจ้ารวบรวมการ์ดบนเกาะนี้ไปเพื่ออะไรกัน?”',
    dialogueChoices: [
      {
        label: '📖 “เพื่อไขปริศนาแห่งเกาะ Zenith และนำพลังเวทมาหยุดยั้งภัยมืดที่ซ่อนอยู่!”',
        grantsQuest: true,
        reply: '“คำตอบที่เปี่ยมด้วยปัญญา... เจ้าคู่ควรแก่การถือครอง [Astral Grimoire] จงรับเควสลับนี้ไปพิสูจน์ตนเองเถิด!”',
      },
      {
        label: '✨ “ข้าอยากศึกษาคอมโบและเวทมนตร์โบราณให้ลึกซึ้งกว่านี้ โปรดชี้แนะข้าด้วย”',
        grantsQuest: true,
        reply: '“ความใฝ่รู้คือรากฐานของจอมเวทที่แท้จริง! ข้าขอมอบบททดสอบแห่งคัมภีร์ดาราจักรให้เจ้า!”',
      },
      {
        label: '⚔️ “ไม่จำเป็นต้องรู้หรอก การ์ดมันก็แค่เครื่องมือเอาไว้ซัดคู่แข่งเท่านั้นแหละ”',
        grantsQuest: false,
        reply: '“น่าเสียดาย... ผู้ที่ไร้ความเคารพต่อศาสตร์เวทไม่อาจเปิดอ่านคัมภีร์ของข้าได้ เชิญเดินทางต่อเถิด (ได้รับ +30 G จากเศษคริสตัล)”',
        bonusGold: 30,
      },
    ],
    title: 'คัมภีร์ดาราจักรที่สาบสูญ',
    story: 'บรรณารักษ์พเนจรแห่งอาร์เคนต้องการผู้ครอบครองคัมภีร์เวทที่แท้จริง',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันทีทุกที่!',
    type: 'multi',
    steps: [
      { kind: 'own_cards', target: 15, label: 'สะสมการ์ดในคอลเลกชันครบ 15 ใบ' },
      { kind: 'own_rare_plus', target: 4, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 4 ใบ' },
      { kind: 'win_battles', target: 4, label: 'ชนะการต่อสู้รวม 4 ครั้ง' },
    ],
    rewardCardId: 'U08',
    rewardGold: 120,
  },
  {
    id: 'sq_blade',
    npcName: 'Wandering Blademaster',
    npcRole: 'ปรมาจารย์ดาบพเนจร',
    npcIcon: '⚔️',
    npcPortrait: '/assets/npcs/npc_blademaster.jpg',
    npcGreeting: '“เจ้ามีแววของยอดนักดาบ! หากพิสูจน์ฝีมือผ่านการรบอันดุเดือดได้ ข้าจะมอบศาสตราตำนาน Zenith Astral Blade ให้!”',
    dialogueIntro: '“ย่างก้าวของเจ้ามั่นคงไม่เบา... แต่ในโลกใบนี้ แค่โชคชะตาไม่อาจโค่นราชาปีศาจได้ เจ้ากล้าเผชิญหน้ากับศึกหนักหรือไม่?”',
    dialogueChoices: [
      {
        label: '⚔️ “ข้าไม่เคยเกรงกลัวการต่อสู้! มอบบททดสอบที่โหดที่สุดของท่านมาให้ข้าได้เลย!”',
        grantsQuest: true,
        reply: '“ฮ่าๆๆ! จิตสังหารยอดเยี่ยมมาก! จงรับบททดสอบระดับ LEGEND นี้ไป แล้ว [Zenith Astral Blade] จะยอมรับเจ้าเป็นนาย!”',
      },
      {
        label: '🛡️ “ข้าจะฝึกทั้งการโจมตี การป้องกัน และการโต้กลับจนไร้ช่องโหว่เพื่อพิชิตศัตรู”',
        grantsQuest: true,
        reply: '“นักรบที่รู้จักทั้งรุกและรับคือผู้ที่จะยืนหยัดเป็นคนสุดท้าย! รับเควสลับนี้ไปซะ!”',
      },
      {
        label: '🏃 “ข้าชอบเลี่ยงการต่อสู้มากกว่า ไม่อยากเจ็บตัวเปล่าๆ”',
        grantsQuest: false,
        reply: '“หึ... ดาบระดับตำนานไม่เคยเลือกผู้ที่หันหลังให้สนามรบ จงไปตามทางของเจ้าเถอะ (ได้หินลับดาบขายเป็น +40 G)”',
        bonusGold: 40,
      },
    ],
    title: 'บททดสอบคมดาบแห่งจุดสูงสุด (LEGEND)',
    story: 'ปรมาจารย์ดาบพเนจรจะยอมมอบดาบตำนานเฉพาะผู้ที่ผ่านศึกหนักมาอย่างโชกโชนเท่านั้น',
    desc: 'ผ่านเงื่อนไขระดับ LEGEND ครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'win_battles', target: 6, label: 'ชนะการต่อสู้รวม 6 ครั้ง' },
      { kind: 'kill_monsters', target: 5, label: 'ปราบมอนสเตอร์บนเกาะ 5 ตัว' },
      { kind: 'own_rare_plus', target: 5, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 5 ใบ' },
    ],
    rewardCardId: 'L06',
    rewardGold: 180,
  },
  {
    id: 'sq_heartstone',
    npcName: 'Nexus Oracle',
    npcRole: 'ผู้หยั่งรู้แห่งแกนพลังงานเน็กซัส',
    npcIcon: '🔮',
    npcPortrait: '/assets/npcs/npc_oracle.jpg',
    npcGreeting: '“โชคชะตาพัดพาเจ้ามาพบข้า... จงพิสูจน์ว่าเจ้าคู่ควรแก่ศิลาหัวใจแห่ง Nexus เพื่อครอบครองพลังระดับ LEGEND!”',
    dialogueIntro: '“ข้ามองเห็นเงามืดกำลังกลืนกินบัลลังก์แห่ง Aetherion... นักเดินทางเอ๋ย เจ้าเชื่อในโชคชะตา หรือเชื่อในพลังที่สร้างขึ้นด้วยมือตนเอง?”',
    dialogueChoices: [
      {
        label: '🔮 “ข้าจะรวบรวมพลังจากทุกเมืองและเขียนชะตากรรมของเกาะนี้ด้วยมือของข้าเอง!”',
        grantsQuest: true,
        reply: '“คำตอบนั้นสั่นสะเทือนแกนพลังงานเน็กซัส! เจ้าคู่ควรแก่บททดสอบชิง [Nexus Heartstone] ระดับ LEGEND!”',
      },
      {
        label: '🌟 “หากโชคชะตานำพามาพบท่าน ย่อมหมายความว่าข้าคือผู้ที่จะปลดปล่อยเกาะนี้!”',
        grantsQuest: true,
        reply: '“ดวงดาวกำลังยิ้มให้เจ้า... จงรับภารกิจลับนี้ไปและพิสูจน์ให้ทวีปนี้ได้เห็น!”',
      },
      {
        label: '🤷 “ข้าไม่เข้าใจคำทำนายเพ้อเจ้อพวกนี้หรอก ขอผ่านดีกว่า”',
        grantsQuest: false,
        reply: '“ม่านหมอกยังบดบังดวงตาของเจ้า... ไว้เมื่อเจ้าพร้อม โชคชะตาอาจนำพาเรามาพบกันใหม่ (ได้รับ +40 G)”',
        bonusGold: 40,
      },
    ],
    title: 'ศิลาหัวใจแห่งเน็กซัส (LEGEND)',
    story: 'ผู้หยั่งรู้แห่งเน็กซัสมอบบททดสอบสูงสุดสำหรับผู้ที่เดินทางทั่วทวีปและมั่งคั่งทั้งการ์ดและทรัพย์สิน',
    desc: 'ผ่านเงื่อนไขระดับ LEGEND ครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'visit_cities_count', target: 5, label: 'เดินทางสำรวจเมืองต่างๆ อย่างน้อย 5 แห่ง' },
      { kind: 'own_cards', target: 18, label: 'สะสมการ์ดในคอลเลกชันครบ 18 ใบ' },
      { kind: 'pay_gold', target: 300, label: 'ถวายพลังงานเน็กซัส 300 G ตอนส่งเควส' },
    ],
    rewardCardId: 'L07',
    rewardGold: 0,
  },
  {
    id: 'sq_skywing',
    npcName: 'Skyfarer Captain',
    npcRole: 'กัปตันเรือเหาะพเนจร',
    npcIcon: '🦅',
    npcPortrait: '/assets/npcs/npc_skyfarer.jpg',
    npcGreeting: '“เบื่อการเดินอ้อมเกาะแล้วใช่ไหม? พิสูจน์ว่าเจ้าคือนักเดินทางตัวจริง แล้วข้าจะมอบ [Zenith Skywing] ให้เจ้าบินไปเมืองไหนก็ได้บนเกาะนี้!”',
    dialogueIntro: '“เฮ้! นักเดินทางด้านล่างน่ะ! เห็นท้องฟ้ากว้างใหญ่เหนือเกาะนี้ไหม? เจ้าอยากมีปีกบินข้ามไปเมืองไหนก็ได้โดยไม่ต้องเดินอ้อมเขตแดนหรือเปล่า?”',
    dialogueChoices: [
      {
        label: '🦅 “แน่นอน! บอกเงื่อนไขมาได้เลย ข้าอยากได้พลังบินข้ามเกาะใจจะขาดแล้ว!”',
        grantsQuest: true,
        reply: '“ถูกใจข้ามาก! พิสูจน์ให้เห็นว่าเจ้าเอาตัวรอดได้ทั่วเกาะ แล้ว [Zenith Skywing] จะพาเจ้าทะยานสู่ทุกเมือง!”',
      },
      {
        label: '💨 “ถ้าบินไปเมืองที่ไม่เคยไปได้ด้วย ข้าจะไปถึงเมืองหลวงก่อนคู่แข่งทุกคนแน่!”',
        grantsQuest: true,
        reply: '“ฮ่าๆๆ หัวไวดีนี่! เอาภารกิจนี้ไปทำให้สำเร็จ แล้วปีกเวทระดับ Unique จะเป็นของเจ้า!”',
      },
      {
        label: '🚶 “ข้าชอบเดินชมวิวทีละช่องมากกว่า ไม่รีบหรอก”',
        grantsQuest: false,
        reply: '“อ้าว งั้นก็ตามสบายเลยสหาย! ข้าโยนเหรียญนำโชคให้ +35 G แล้วเจอกันบนฟากฟ้าใหม่นะ!”',
        bonusGold: 35,
      },
    ],
    title: 'ปีกแห่งนักเดินทางเหนือเมฆา',
    story: 'กัปตันเรือเหาะพเนจรจะมอบการ์ดเวท Unique [Zenith Skywing] ให้ผู้ที่ออกสำรวจเมืองและเอาชนะอสูรกลางทางได้',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'visit_cities_count', target: 3, label: 'เดินทางเยือนเมืองต่างๆ อย่างน้อย 3 แห่ง' },
      { kind: 'kill_monsters', target: 3, label: 'ปราบมอนสเตอร์บนเกาะ 3 ตัว' },
      { kind: 'own_cards', target: 13, label: 'สะสมการ์ดในคอลเลกชันครบ 13 ใบ' },
    ],
    rewardCardId: 'S15',
    rewardGold: 100,
  },
  {
    id: 'sq_dawn_pier',
    npcName: 'Captain Barnaby',
    npcRole: 'กัปตันเรือเก่าแห่งท่าเรือ Dawn Pier',
    npcIcon: '⚓',
    npcPortrait: '/assets/npcs/npc_barnaby.jpg',
    npcGreeting: '“อ้าว! กลับมาเยือนท่าเรือ Dawn Pier เรอะสหาย? ข้ามีบันทึกเดินเรือลับที่ซ่อนสมบัติจากต่างแดนไว้ — หากเจ้าพิสูจน์ฝีมือได้ ข้าจะมอบการ์ดเวทบิน [Wayfarer’s Flight] และรางวัลใหญ่ให้เลย!”',
    dialogueIntro: '“เฮ้ นักผจญภัย! เห็นหีบไม้ใบนี้ไหม? ข้าเก็บแผนที่เดินเรือและเวทสายลมจาก 7 คาบสมุทรไว้ข้างใน — เจ้าอยากลองรับบททดสอบของกะลาสีเก่าแห่ง Dawn Pier ดูสักตั้งไหม?”',
    dialogueChoices: [
      {
        label: '⚓ “จัดมาเลยกัปตัน! ข้าจะพิสูจน์ให้เห็นว่าข้าคือนักผจญภัยตัวจริง!”',
        grantsQuest: true,
        reply: '“ฮ่าๆๆ ใจถึงดีมาก! รับเควส [บันทึกเดินเรือแห่งเกาะ Zenith] ไปได้เลย ทำครบ 3 ขั้นแล้วรางวัลสุดยอดจะเป็นของเจ้า!”',
      },
      {
        label: '🧭 “ถ้ามีเบาะแสของเกาะนี้แถมให้ด้วย ข้าขอรับภารกิจนี้เลย!”',
        grantsQuest: true,
        reply: '“ตาแหลมดีนี่เจ้าหนู! ออกสำรวจเมืองและปราบมอนสเตอร์ให้ครบ แล้วข้าจะมอบทั้งของดีและชื่อเสียงให้!”',
      },
      {
        label: '🌊 “ตอนนี้ขอพักรับลมทะเลก่อนดีกว่าครับ”',
        grantsQuest: false,
        reply: '“ไม่เป็นไรๆ พักให้หายเหนื่อยก่อน! รับเสบียงติดตัวไป +30 G แล้วแวะมาคุยใหม่ได้ทุกเมื่อนะ!”',
        bonusGold: 30,
      },
    ],
    title: 'บันทึกเดินเรือแห่งเกาะ Zenith',
    story: 'กัปตัน Barnaby แห่งท่าเรือ Dawn Pier ทดสอบนักผจญภัยหน้าใหม่ให้ออกสำรวจเมือง ปราบอสูรตามเส้นทาง และสะสมทุนทรัพย์ก่อนมอบการ์ดเวทเดินเรือ',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'visit_cities_count', target: 3, label: 'ออกสำรวจเมืองต่างๆ อย่างน้อย 3 แห่ง' },
      { kind: 'kill_monsters', target: 3, label: 'ปราบมอนสเตอร์บนเกาะ 3 ตัว' },
      { kind: 'pay_gold', target: 220, label: 'มอบทุนเสบียงเดินเรือ 220 G ตอนส่งเควส' },
    ],
    rewardCardId: 'S14',
    rewardGold: 160,
  },
  {
    id: 'sq_sanctuary_vow',
    npcName: 'Father Lucian',
    npcRole: 'บาทหลวงผู้พิทักษ์โบสถ์ศักดิ์สิทธิ์',
    npcIcon: '⛪',
    npcPortrait: '/assets/npcs/npc_priest.jpg',
    npcGreeting: '“ขอแสงศักดิ์สิทธิ์คุ้มครองเจ้า นักเดินทาง... โบสถ์แห่งนี้คือที่พึ่งและจุดบันทึกจิตวิญญาณของเหล่าผู้กล้า หากเจ้าเต็มใจรับคำสาบานแห่งแสง ข้าจะมอบพรและรางวัลล้ำค่าให้!”',
    dialogueIntro: '“จิตใจที่แข็งแกร่งย่อมเยียวยาได้ทุกบาดแผล... เจ้าพร้อมจะออกจาริกแสวงบุญเพื่อปกป้องชาวเกาะ Zenith หรือไม่?”',
    dialogueChoices: [
      {
        label: '🙏 “ข้ายินดีรับคำสาบานแห่งโบสถ์ครับหลวงพ่อ!”',
        grantsQuest: true,
        reply: '“สาธุ! ขอให้แสงแห่งศรัทธานำทางเจ้า — จงเยือนเมือง 3 แห่ง ปราบอสูรร้าย 2 ตัว และรักษา HP ให้แข็งแรง แล้วรับรางวัลใน Quest Log ได้เลย!”',
      },
      {
        label: '✨ “หากช่วยเพิ่มชื่อเสียงและพลังให้ข้าได้ ข้าขอรับภารกิจนี้เลย!”',
        grantsQuest: true,
        reply: '“ความตั้งใจดีของเจ้าจะไม่สูญเปล่าแน่นอน — รับภารกิจ [คำสาบานแห่งวิหารแสง] ไปได้เลย!”',
      },
      {
        label: '⛪ “วันนี้ข้าแวะมาสวดภาวนาและบันทึกจุดเกิดเฉยๆ ครับ”',
        grantsQuest: false,
        reply: '“ไม่เป็นไรเลยลูกเอ๋ย... ขอให้เจ้าเดินทางปลอดภัย รับพรคุ้มครองติดตัวไป +25 G ด้วยนะ”',
        bonusGold: 25,
      },
    ],
    title: 'คำสาบานแห่งวิหารแสง',
    story: 'บาทหลวง Father Lucian แห่งโบสถ์ศักดิ์สิทธิ์มอบภารกิจจาริกแสวงบุญและปราบอสูรเพื่อปลุกพรแห่งการคุ้มครอง',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'visit_cities_count', target: 3, label: 'เดินทางเยือนเมืองต่างๆ อย่างน้อย 3 แห่ง' },
      { kind: 'kill_monsters', target: 2, label: 'ปราบมอนสเตอร์บนเกาะ 2 ตัว' },
      { kind: 'min_hp', target: 80, label: 'รักษา HP คงเหลืออย่างน้อย 80 หน่วย' },
    ],
    rewardCardId: 'U07',
    rewardGold: 140,
  },
  {
    id: 'sq_duelist',
    npcName: 'Duelist Vex',
    npcRole: 'นักดวลพเนจรผู้ไร้พ่าย',
    npcIcon: '🤺',
    npcPortrait: '/assets/npcs/npc_blademaster.jpg',
    npcGreeting: '“ข้าเบื่อการฟันมอนสเตอร์แล้ว! หากเจ้ากล้าประลองกับฮีโร่คนอื่นและยืนหยัดชนะศึกได้ ข้าจะมอบการ์ดสายสังเวียนระดับ Epic ให้!”',
    dialogueIntro: '“สายตาเจ้าดูกระหายชัยชนะไม่เบา... กล้ารับคำท้าดวลกับเหล่านักล่าบนเกาะนี้ไหม?”',
    dialogueChoices: [
      {
        label: '🤺 “ข้ารับคำท้า! จะดวลให้ชนะและคว้าชัยกลับมาให้ท่านดู!”',
        grantsQuest: true,
        reply: '“ฮ่า! นี่แหละจิตวิญญาณนักดวล! ชนะดวล PvP 1 ครั้ง ชนะศึก 3 ครั้ง และรักษา HP ให้เกิน 70!”',
      },
      {
        label: '🏆 “ศึกนี้ข้าขอเดิมพันด้วยศักดิ์ศรีของนักสู้!”',
        grantsQuest: true,
        reply: '“ยอดเยี่ยม! ไปพิสูจน์ฝีมือในสนามรบแล้วกลับมารับรางวัลใหญ่ใน Quest Log!”',
      },
      {
        label: '👋 “ตอนนี้ข้ายังไม่พร้อมดวลกับใคร ขอผ่านก่อน”',
        grantsQuest: false,
        reply: '“ไม่เป็นไร ฝึกเด็คให้พร้อมแล้วค่อยเจอกันใหม่! (รับ +30 G)”',
        bonusGold: 30,
      },
    ],
    title: 'บทพิสูจน์แห่งนักดวลพเนจร',
    story: 'นักดวล Vex ตามหาผู้กล้าที่กล้าท้าชิงกับผู้เล่นอื่นบนเกาะ Zenith',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'win_pvp', target: 1, label: 'ชนะการดวล PvP กับฮีโร่ 1 ครั้ง' },
      { kind: 'win_battles', target: 3, label: 'ชนะการต่อสู้รวม 3 ครั้ง' },
      { kind: 'min_hp', target: 70, label: 'รักษา HP คงเหลืออย่างน้อย 70 หน่วย' },
    ],
    rewardCardId: 'E07',
    rewardGold: 140,
  },
  {
    id: 'sq_alchemist',
    npcName: 'Alchemist Mira',
    npcRole: 'นักปรุงยาเร่ร่อน',
    npcIcon: '⚗️',
    npcPortrait: '/assets/npcs/npc_archivist.jpg',
    npcGreeting: '“ข้ากำลังปรุงยาฟื้นคืนชีพตำนาน! ช่วยออกเดินทางเก็บสมุนไพรจากหลายเมืองและสะสมการ์ดให้ครบ ข้าจะมอบ [Phoenix Feather] ให้เลย!”',
    dialogueIntro: '“กลิ่นสมุนไพรบนเกาะนี้แปลกนัก... เจ้าช่วยข้าตามหาวัตถุดิบหายากจากทั่วเกาะหน่อยได้ไหม?”',
    dialogueChoices: [
      {
        label: '⚗️ “ยินดีเลย! ข้าอยากได้น้ำยาวิเศษของท่านอยู่พอดี”',
        grantsQuest: true,
        reply: '“ขอบคุณมาก! เยือนเมือง 4 แห่ง สะสมการ์ด 14 ใบ และรักษา HP ให้เกิน 90 แล้วรับ [Phoenix Feather] ไป!”',
      },
      {
        label: '🌿 “เพื่อการรักษาที่ดีที่สุด ข้าจะออกเดินทางตามหาวัตถุดิบให้!”',
        grantsQuest: true,
        reply: '“ใจดีจังเลย! ทำให้ครบทั้ง 3 ขั้นแล้วกดรับรางวัลใน Quest Log ได้เลยนะ”',
      },
      {
        label: '💰 “ข้าขอแค่เงินเล็กน้อยดีกว่า ไม่ถนัดหาสมุนไพร”',
        grantsQuest: false,
        reply: '“ฮิๆ งั้นเอาค่ายาสมุนไพรไป +30 G ก่อนแล้วกันนะ!”',
        bonusGold: 30,
      },
    ],
    title: 'โอสถฟีนิกซ์แห่งห้าขุนเขา',
    story: 'นักปรุงยา Mira ต้องการวัตถุดิบจากหลายเมืองเพื่อปรุง Phoenix Feather',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'visit_cities_count', target: 4, label: 'เดินทางสำรวจเมืองต่างๆ อย่างน้อย 4 แห่ง' },
      { kind: 'own_cards', target: 14, label: 'สะสมการ์ดในคอลเลกชันครบ 14 ใบ' },
      { kind: 'min_hp', target: 90, label: 'รักษา HP คงเหลืออย่างน้อย 90 หน่วย' },
    ],
    rewardCardId: 'E04',
    rewardGold: 110,
  },
  {
    id: 'sq_shadow_broker',
    npcName: 'Broker Nyxar',
    npcRole: 'นายหน้าข่าวสารแห่งเงามืด',
    npcIcon: '🗝️',
    npcPortrait: '/assets/npcs/npc_cartographer.jpg',
    npcGreeting: '“ข่าวลับย่อมมีราคา... หากเจ้ามีทั้งทอง ฝีมือล่ามอน และการ์ดหายาก ข้าจะมอบ [Master Snatch] ให้เจ้าไปใช้ปั่นคู่แข่ง!”',
    dialogueIntro: '“ชู่ว์... อย่าเสียงดังสิ ข้ามีข้อมูลที่อาจทำให้เจ้าปล้นการ์ดของคู่แข่งได้ในพริบตา สนใจไหม?”',
    dialogueChoices: [
      {
        label: '🗝️ “น่าสนใจมาก! บอกเงื่อนไขของเจ้ามาได้เลย”',
        grantsQuest: true,
        reply: '“ฉลาดมาก! ล่ามอน 3 ตัว หาการ์ด Rare ขึ้นไป 4 ใบ และเตรียมเงินค่าข่าว 200 G แล้วรับรางวัลไป!”',
      },
      {
        label: '🕵️ “ข้าชอบเกมจิตวิทยา ตกลงรับงานนี้!”',
        grantsQuest: true,
        reply: '“ถูกใจข้าจริงๆ! ทำงานเสร็จเมื่อไหร่ก็กดรับใน Quest Log ได้เลย”',
      },
      {
        label: '🚫 “ข้าไม่ยุ่งกับตลาดมืดหรอก”',
        grantsQuest: false,
        reply: '“ฮึ... คนซื่อเกินไปอยู่ยากบนเกาะนี้นะ เอาค่าปิดปากไป +35 G”',
        bonusGold: 35,
      },
    ],
    title: 'บัญชีลับแห่งนายหน้าเงา',
    story: 'นายหน้าเงามอบเวทขโมยการ์ดระดับสูงแก่ผู้ที่มีทั้งทองและฝีมือ',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'kill_monsters', target: 3, label: 'ปราบมอนสเตอร์บนเกาะ 3 ตัว' },
      { kind: 'own_rare_plus', target: 4, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 4 ใบ' },
      { kind: 'pay_gold', target: 200, label: 'จ่ายค่าข่าวลับ 200 G ตอนส่งเควส' },
    ],
    rewardCardId: 'S10',
    rewardGold: 130,
  },
  {
    id: 'sq_frost_envoy',
    npcName: 'Envoy Selene',
    npcRole: 'ทูตพเนจรแห่งหิมะและคลื่น',
    npcIcon: '❄️',
    npcPortrait: '/assets/npcs/npc_oracle.jpg',
    npcGreeting: '“ข้าต้องส่งสารเชื่อมสัมพันธ์ระหว่าง Frostspire กับ Coral Haven แต่เส้นทางอันตรายเกินไป... ช่วยข้าด้วย แล้วรับ [Absolute Zero] ไป!”',
    dialogueIntro: '“สายลมหนาวจากเหนือพัดมาถึงชายหาดปะการังแล้ว... เจ้าพร้อมจะเดินทางไกลข้ามสองขั้วสภาพอากาศไหม?”',
    dialogueChoices: [
      {
        label: '❄️ “ข้ายินดีเดินทางส่งสารให้ทั้งสองเมือง!”',
        grantsQuest: true,
        reply: '“ขอบคุณมาก! เยือน Frostspire, เยือน Coral Haven และชนะศึก 3 ครั้ง แล้วกับดักระดับ Epic จะเป็นของเจ้า!”',
      },
      {
        label: '🌊 “เส้นทางท้าทายดี ข้ารับภารกิจนี้เลย!”',
        grantsQuest: true,
        reply: '“ขอให้สายลมนำทางเจ้า! ทำให้ครบแล้วรับรางวัลใน Quest Log ได้เลย”',
      },
      {
        label: '⏸️ “ไกลเกินไปสำหรับตอนนี้ ขอผ่านก่อนนะ”',
        grantsQuest: false,
        reply: '“เข้าใจเลย... เอาค่าเสบียงเดินทางไป +30 G แล้วกันนะ”',
        bonusGold: 30,
      },
    ],
    title: 'สาส์นเชื่อมสองขั้วเหมันต์และปะการัง',
    story: 'ทูตแห่ง Frostspire ต้องการผู้เชื่อมสัมพันธ์ระหว่างเมืองน้ำแข็งกับอ่าวปะการัง',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'visit_city', cityId: 'frostspire', label: 'เดินทางไปเยือน Frostspire' },
      { kind: 'visit_city', cityId: 'coral_haven', label: 'เดินทางไปเยือน Coral Haven' },
      { kind: 'win_battles', target: 3, label: 'ชนะการต่อสู้รวม 3 ครั้ง' },
    ],
    rewardCardId: 'E03',
    rewardGold: 150,
  },
  {
    id: 'sq_arcane_smith',
    npcName: 'Runesmith Korr',
    npcRole: 'ช่างสลักรูนแห่งเพลิงและเหล็ก',
    npcIcon: '🔨',
    npcPortrait: '/assets/npcs/npc_barnaby.jpg',
    npcGreeting: '“ข้ากำลังสร้างเวทมนตร์สลักรูน [Arcane Singularity]! ช่วยเดินทางเชื่อม Ironforge กับ Obsidian Peak และหาการ์ด Rare+ ให้ครบที!”',
    dialogueIntro: '“เปลวไฟจากภูเขาไฟและค้อนเหล็กแห่ง Ironforge... สองสิ่งนี้เท่านั้นที่จะหลอมรูนมหาเวทได้!”',
    dialogueChoices: [
      {
        label: '🔨 “จัดมาเลยช่างใหญ่! ข้าจะไปเก็บพลังจากทั้งสองเมืองให้เอง!”',
        grantsQuest: true,
        reply: '“ฮ่าๆๆ ใจเด็ดมาก! เยือน Ironforge, เยือน Obsidian Peak และหาการ์ด Rare+ 5 ใบ!”',
      },
      {
        label: '🌌 “เพื่อ [Arcane Singularity] ข้ายอมลุยแดนลาวา!”',
        grantsQuest: true,
        reply: '“ยอดเยี่ยม! กลับมาเมื่อไหร่ก็กดรับรางวัลใน Quest Log ได้เลย!”',
      },
      {
        label: '🚶 “ไว้คราวหน้าค่อยคุยกันนะช่างใหญ่”',
        grantsQuest: false,
        reply: '“ไม่เป็นไรๆ เอาเศษแร่ไปขาย +35 G ก่อนแล้วกัน!”',
        bonusGold: 35,
      },
    ],
    title: 'ศิลารูนแห่งเพลิงและเหล็กกล้า',
    story: 'ช่างสลักรูน Korr ต้องการพลังจาก Ironforge และ Obsidian Peak เพื่อปลดปล่อย Arcane Singularity',
    desc: 'ผ่านเงื่อนไขครบทั้ง 3 ขั้น แล้วกดรับรางวัลในหน้าต่าง Quest Log ได้ทันที!',
    type: 'multi',
    steps: [
      { kind: 'visit_city', cityId: 'ironforge', label: 'เดินทางไปเยือน Ironforge' },
      { kind: 'visit_city', cityId: 'obsidian', label: 'เดินทางไปเยือน Obsidian Peak' },
      { kind: 'own_rare_plus', target: 5, label: 'ครอบครองการ์ดระดับ Rare ขึ้นไปอย่างน้อย 5 ใบ' },
    ],
    rewardCardId: 'E08',
    rewardGold: 160,
  },
];

export function getSecretQuestById(id: string): SecretNpcQuestDef | undefined {
  return SECRET_NPC_QUESTS.find((q) => q.id === id);
}

export function rollSecretNpcQuest(player: PlayerState): SecretNpcQuestDef | null {
  const pool = SECRET_NPC_QUESTS.filter(
    (q) => !player.completedQuests.includes(q.id) && !player.activeQuests.includes(q.id)
  );
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}
