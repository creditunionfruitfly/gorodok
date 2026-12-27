// Facade origins and portals share a local coordinate frame. Each front normal
// points towards the avenue or the square. +Z is forward before rotation.
const E = Math.PI / 2,
  W = -E,
  N = Math.PI

function building(
  id,
  kind,
  ru,
  en,
  word,
  x,
  z,
  yaw,
  depth,
  width = 1.55,
  height = 2.58,
  front = 0.44,
  clearance = 1.95,
) {
  const nx = Math.round(Math.sin(yaw)),
    nz = Math.round(Math.cos(yaw))
  const entrance = [x + nx * depth, z + nz * depth]
  const pos = [entrance[0] + nx * clearance, entrance[1] + nz * clearance]
  const at = [entrance[0], height / 2 + 0.42, entrance[1]]
  const size = nx ? [front, height, width] : [width, height, front]
  const street = nx ? [nx > 0 ? -12 : 12, pos[1]] : [pos[0], nz > 0 ? -24.07 : 28.72]
  return { id, kind, ru, en, word, x, z, yaw, at, size, pos, street }
}

export const cityDoors = [
  building('archive', 'archive', 'Городско́й архи́в', 'City archive', 'архив', 27.066, -16.791, W, 5.765, 1.75, 3),
  building(
    'university',
    'university',
    'Университе́т',
    'University',
    'университет',
    27.269,
    17.56,
    W,
    7.46,
    6.89,
    3.35,
    1.97,
    2.18,
  ),
  building(
    'cafe',
    'cafe',
    'Кафе́ «У То́ми»',
    'Tom River café',
    'кафе',
    -21.357,
    8.37,
    E,
    4.012,
    1.55,
    2.58,
    0.44,
    2.142,
  ),
  building(
    'cityMarket',
    'market',
    'Торго́вые ряды́',
    'Market arcade',
    'рынок',
    -21.079,
    -12,
    E,
    4.11,
    1.77,
    3.3,
    1.02,
    2.03,
  ),
  building('cathedral', 'cathedral', 'Богоявле́нский собо́р', 'Epiphany Cathedral', 'здание', 0, -32.32, 0, 4.421),
  building('artisan', 'house', 'Дом ма́стера', 'Woodcarver’s house', 'мастерская', 25.176, -1.794, W, 4.012),
  building('cityPost', 'post', 'Почта́мт', 'Post office', 'почтамт', -18.83, -31.95, 0, 4.057),
  building('florist', 'florist', 'Цвето́чный магази́н', 'Florist', 'цветок', 18.83, -31.95, 0, 4.057),
  building('bookshop', 'bookshop', 'Кни́жный магази́н', 'Bookshop', 'книга', -21.402, 22.811, E, 4.057),
  building('cityPharmacy', 'pharmacy', 'Апте́ка', 'Pharmacy', 'аптека', 15.139, 36.3, N, 4.057),
  building('theater', 'theatre', 'Драмати́ческий теа́тр', 'Drama theatre', 'театр', -0.18, 36.3, N, 4.057),
  building('cityHotel', 'hotel', 'Гости́ница «Сиби́рь»', 'Siberia Hotel', 'гостиница', -15.705, 36.3, N, 4.057),
]
