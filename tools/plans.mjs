// Rebuild both bilingual address indexes using the live map renderer.
import { writeFileSync } from 'node:fs'
import { plan } from '../src/world/plan.js'
import { villageDoors } from '../src/world/villagePlan.js'
import { cityDoors } from '../src/world/cityPlan.js'
import { busLocations } from '../src/world/addresses.js'
import { makeBag } from '../src/core/bag.js'

const signs = [
  ['lake', [29, 24], 'Озеро', 'Lake'],
  ['garden', [18, -28], 'Сад', 'Garden'],
  ['market', [-24, 0], 'Рыночная площадь', 'Market square'],
  ['bus', busLocations.bus, 'Автобус № 17', 'Bus no. 17'],
  ['marketBus', busLocations.marketBus, 'Рынок', 'Market'],
  ['lakeBus', busLocations.lakeBus, 'Озеро', 'Lake'],
  ['plantBus', busLocations.plantBus, 'Энергоцентр', 'Energy center'],
  ['cedarBus', busLocations.cedarBus, 'Кедровая улица', 'Cedar Street'],
]
for (const city of [false, true]) {
  const doors = (city ? cityDoors : villageDoors).map((d) => ({ ...d, type: 'door', name: d }))
  const stops = (city ? [['tomskBus', [-3, 18], 'Площадь Ленина', 'Lenin Square']] : signs).map(
    ([id, pos, ru, en], i) => ({ id, pos, name: { ru, en }, type: city || i >= 4 ? 'stop' : 'site' }),
  )
  const all = [...doors, ...stops],
    items = Object.fromEntries(all.map((e) => [e.id, e]))
  const player = city ? [0, 18] : [0, 25],
    W = 1510,
    H = 1010
  const drawing = plan({ items, all }, city, player, null, makeBag())
    .replace('<svg ', '<svg x="26" y="106" width="978" height="800" ')
    .replaceAll('transparent', 'none')
    .replaceAll('tabindex="0" role="button" ', '')
  const label = (s, x, y, n, fill = '#172e43', weight = 600) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    fill +
    '" font-size="' +
    n +
    '" font-weight="' +
    weight +
    '">' +
    s +
    '</text>'
  const name = city ? 'Томск' : 'Городок'
  const subtitle = city ? 'TOMSK   /   ПЛОЩАДЬ ЛЕНИНА' : 'GORODOK   /   ТОМСКАЯ ОБЛАСТЬ'
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    W +
    '" height="' +
    H +
    '" viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" font-family="DejaVu Sans, Arial, sans-serif"><title>' +
    name +
    ' · Схема улиц</title>'
  svg +=
    '<rect width="100%" height="100%" fill="#f7f5ed"/>' +
    label(name, 34, 69, 47) +
    label(subtitle, 300, 64, 19, '#4c7381')
  svg +=
    '<defs><clipPath id="pageClip"><rect x="26" y="106" width="978" height="800" rx="12"/></clipPath></defs><g clip-path="url(#pageClip)"><rect x="26" y="106" width="978" height="800" fill="#d1e4e2"/>' +
    drawing +
    '</g>'
  svg += label('АДРЕСА   /   ADDRESSES', 1033, 64, 21)
  const step = city ? 56 : 27.3
  all.forEach(({ name: { ru, en }, type, id }, i) => {
    const y = 119 + step * i
    const street = type === 'stop' || id === 'bus'
    const a = city ? 19 : 14.1
    svg += '<path d="M1033 ' + (y - 19) + 'h448" stroke="#c7cfcc"/>'
    svg += label(String(i + 1).padStart(2, '0'), 1033, y, 16, street ? '#2661a5' : '#a65528', 800)
    svg += label(ru.replaceAll('́', ''), 1075, y, a)
    svg += label(en, city ? 1075 : 1292, city ? y + 22 : y, city ? 16 : 14, '#456476', 400)
  })
  const labels = [
    ['#c74e31', 'Вы / You'],
    ['#2661a5', 'Автобус / Bus'],
    ['#3ca47f', 'Просьба / Errand'],
    ['#ffa74c', 'Вход / Entrance'],
  ]
  for (const [i, [fill, txt]] of labels.entries())
    svg +=
      '<circle cx="' +
      (48 + i * 228) +
      '" cy="954" r="7" fill="' +
      fill +
      '"/>' +
      label(txt, 67 + i * 228, 960, 17)
  svg +=
    label('M   ·   Карта / Map', 1033, 960, 17, '#4c7381') +
    label('I   ·   Рюкзак / Backpack', 1258, 960, 17, '#4c7381') +
    '</svg>'
  writeFileSync('docs/' + (city ? 'tomsk' : 'village') + '-plan.svg', svg)
}
