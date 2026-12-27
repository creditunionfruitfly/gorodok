// Metric site plan. X grows east, Z south. Every building has one public
// entrance. Its approach and hit volume come from the visible front door.
export const villageBounds = { minX: -60, maxX: 35, minZ: -35, maxZ: 36 }
const east = Math.PI / 2,
  west = -east,
  north = Math.PI
const cream = 0xffedc5
export const lanes = { x: [-56, -24, 0, 24], z: [-24, 0, 24] }
function door(id, ru, en, kind, word, x, z, y, a, street, w = 1.45, h = 2.56, stand = 1.89) {
  const dx = Math.round(Math.sin(a)),
    dz = Math.round(Math.cos(a))
  const distance = Math.abs(street - (dx ? x : z))
  return {
    id,
    ru,
    en,
    kind,
    word,
    pos: [x + dx * stand, z + dz * stand],
    at: [x, y, z],
    size: dx ? [0.42, h, w] : [w, h, 0.42],
    street: [x + dx * distance, z + dz * distance],
    yaw: a,
  }
}
const facade = (
  id,
  ru,
  en,
  word,
  x,
  z,
  a,
  street,
  color,
  w,
  d,
  sign,
  trim = cream,
  tall = false,
  kind = id,
  npc,
) => {
  const wood = { x, z, a, color, w, d, sign, trim, tall, old: id === 'old' }
  const across = -w / 2 + w / (w > 8 ? 8 : 6),
    forward = d / 2 + 0.16
  const X = x + Math.round(Math.cos(a)) * across + Math.round(Math.sin(a)) * forward
  const Z = z - Math.round(Math.sin(a)) * across + Math.round(Math.cos(a)) * forward
  return { ...door(id, ru, en, kind, word, X, Z, 1.5, a, street, 1.45, 2.56, 2.59), wood, npc }
}
const family = (npc, ru, en, x, z, a, street, color, w, d, number, trim = cream) =>
  facade(
    npc + 'House',
    'Дом ' + ru,
    en + '’s house',
    'дом',
    x,
    z,
    a,
    street,
    color,
    w,
    d,
    String(number),
    trim,
    false,
    'house',
    npc,
  )
export const villageDoors = [
  // Along the avenue, each side of the street has a continuous building line.
  family('yuri', 'Ю́рия', 'Yuri', -10.6, -34.05, 0, -24, 0x9c4c32, 7.95, 6.99, 2),
  facade('museum', 'Музе́й', 'Museum', 'музей', -9.89, -11, east, 0, 0xe4a84e, 8.99, 6.27, 19, cream, true),
  family('pavel', 'Па́вла', 'Pavel', -10.6, 14.92, east, 0, 0xb65242, 7.72, 6.74, 6, 0xe6e5c7),
  facade(
    'library',
    'Библиоте́ка',
    'Library',
    'библиотека',
    8.92,
    -34.05,
    0,
    -24,
    0x578989,
    8.44,
    7.38,
    18,
    cream,
    true,
  ),
  family('olga', 'О́льги', 'Olga', 9.89, -11, west, 0, 0x488475, 7.45, 6.34, 3),
  family('nina', 'Ни́ны', 'Nina', 10.6, 14.92, west, 0, 0xd8a14e, 7.21, 6.89, 5),
  // Forest Street and its continuation to the laboratory.
  door('bunker', 'Бу́нкер', 'Bunker', 'bunker', 'бункер', 30.56, -24, 1.42, west, 24, 3.25, 2.94),
  family('ivan', 'Ива́на', 'Ivan', 33.08, -10.77, west, 24, 0x435b77, 7.77, 6.84, 5, 0xb1d5d9),
  facade('home', 'Дом Алексе́я', 'Aleksei’s house', 'дом', 33.08, 6.56, west, 24, 0xb66442, 7.29, 6.94, 30),
  // North and south cross streets. The greenhouse and old study share a yard.
  door('energy', 'Энергоце́нтр', 'Energy center', 'energy', 'центр', -24, -29.95, 1.55, 0, -24, 2.4, 3.2),
  door('clock', 'Часова́я ба́шня', 'Clock tower', 'clock', 'башня', 0, -32.24, 1.25, 0, -24, 1.86, 2.64),
  door('greenhouse', 'Тепли́ца', 'Greenhouse', 'nursery', 'теплица', 16.16, -32.36, 1.05, 0, -24, 1.12, 2.13),
  facade('old', 'Ста́рый дом', 'Old house', 'дом', 24, -33.59, 0, -24, 0x754c47, 7.84, 6.75, 0, 0x8cabc3),
  door('workshop', 'Мастерска́я', 'Workshop', 'workshop', 'мастерская', -21.39, 30.76, 1.55, north, 24, 4.1, 3.4),
  facade('shop', 'Ла́вка Ива́на', 'Ivan’s store', 'магазин', -18.34, -10.27, 0, 0, 0xb4573f, 6.52, 6.91, 17),
  // The new blocks west of market square, one on each side of the main road.
  facade(
    'clinic',
    'Участко́вая больни́ца',
    'District clinic',
    'больница',
    -46,
    -15.84,
    north,
    -24,
    0x7a9f95,
    8.6,
    6.23,
    'БОЛЬНИЦА',
    cream,
    true,
  ),
  facade('pharmacy', 'Апте́ка', 'Pharmacy', 'аптека', -35.55, -15.84, north, -24, 0x568686, 7.61, 6.23, 'АПТЕКА'),
  facade('bakery', 'Пека́рня', 'Bakery', 'пекарня', -46, -8.16, 0, 0, 0xac5949, 8.8, 6.21, 'ПЕКАРНЯ', 0xffda9a),
  facade('post', 'По́чта', 'Post office', 'почта', -35.55, -8.16, 0, 0, 0x496c88, 7.78, 6.21, 'ПОЧТА'),
  facade(
    'cafeVillage',
    'Кафе́ «Кедр»',
    'Cedar café',
    'кафе',
    -46,
    8.16,
    north,
    0,
    0xe4a85e,
    8.43,
    6.24,
    'КАФЕ «КЕДР»',
    0x245c60,
    false,
    'cafe',
  ),
  facade('school', 'Шко́ла', 'School', 'школа', -35.55, 8.16, north, 0, 0xb77151, 8.14, 6.24, 'ШКОЛА', cream, true),
  facade(
    'farm',
    'Моло́чная фе́рма',
    'Dairy farm',
    'молоко',
    -46,
    15.84,
    0,
    24,
    0x917053,
    8.8,
    6.24,
    'ФЕРМА',
    0xe4efe1,
  ),
]
