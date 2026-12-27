import { villageDoors, lanes } from './villagePlan.js'
import { cityDoors } from './cityPlan.js'
import { hostAt } from './occupancy.js'
import { deliveries, availableJob } from '../core/bag.js'

const outline = '#637687',
  ink = '#15334a',
  gold = '#ffa74c',
  cream = '#fff3cf'
const point = (p) => p.join(',')
const poly = (points, color, w, attr = '') =>
  '<polyline fill="none" stroke="' +
  color +
  '" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
  w +
  '" points="' +
  points.map(point).join(' ') +
  '" ' +
  attr +
  '/>'
const rect = (x, z, w, d, fill, stroke = 'none', radius = 0.42) =>
  '<rect x="' +
  (x - w / 2) +
  '" y="' +
  (z - d / 2) +
  '" width="' +
  w +
  '" height="' +
  d +
  '" rx="' +
  radius +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width=".22"/>'
const text = (x, z, s, size = 1.64, c = ink) =>
  '<text x="' +
  x +
  '" y="' +
  z +
  '" text-anchor="middle" fill="' +
  c +
  '" font-size="' +
  size +
  '" font-weight="800">' +
  s +
  '</text>'
const r = (x, z, w, c, stroke = 'none') =>
  '<circle cx="' +
  x +
  '" cy="' +
  z +
  '" r="' +
  w +
  '" fill="' +
  c +
  '" stroke="' +
  stroke +
  '" stroke-width=".27"/>'
const downtown = [
  [
    [-30, 0],
    [23, 0],
  ],
  [
    [-12, -24.07],
    [-12, 28.72],
  ],
  [
    [12, -24.07],
    [12, 28.72],
  ],
  [
    [-25, -24.07],
    [24, -24.07],
  ],
  [
    [-25, 28.72],
    [25, 28.72],
  ],
  [
    [2, 28.72],
    [2, -24.07],
  ],
  [
    [-27.3, -34],
    [-27.3, 34],
  ],
]
const lanesInVillage = [
  ...lanes.x.map((x) => [
    [x, -29],
    [x, 29],
  ]),
  ...lanes.z.map((z) => [
    [-60, z],
    [31, z],
  ]),
]
export function footprint(d) {
  if (d.wood) {
    const { x, z, w, d: depth } = d.wood
    return Math.abs(Math.sin(d.yaw)) > 0.5 ? [x, z, depth, w] : [x, z, w, depth]
  }
  // Special buildings have projecting porches and doors offset from centre.
  const special = {
    bunker: [34.31, -24, 6.62, 7.11],
    clock: [0, -35, 5.14, 5.14],
    energy: [-24, -35, 16, 9.414],
    workshop: [-24, 34.46, 11.393, 7.027],
    greenhouse: [16.16, -34.34, 3.52, 3.902],
  }
  if (special[d.id]) return special[d.id]
  const [w, h] = {
    cathedral: [18.727, 8.742],
    university: [11.863, 24.771],
    archive: [11.373, 16.336],
    cityMarket: [7.295, 14.992],
    cafe: [7.678, 10.744],
    artisan: [7.678, 11.614],
    bookshop: [8, 10.743],
  }[d.id] || [14.863, 8]
  return [d.x, d.z, w, h]
}
export function mapEntries(region, city, goal) {
  const doors = city ? cityDoors : villageDoors
  const entries = [
    ...doors.map((d) => region.items[d.id]),
    ...region.all.filter((e) => e.type === 'stop' || ['bus', 'market', 'garden', 'lake'].includes(e.id)),
  ]
  if (goal && !entries.includes(goal)) entries.push(goal)
  return entries
}
export function plan(region, city, player, goal, bag, english = false, state) {
  const entries = mapEntries(region, city, goal)
  const roads = city ? downtown : lanesInVillage
  const bg = city ? '-37 -39 77 81' : '-64 -41 104 85'
  let s =
    '<svg class="townPlan" xmlns="http://www.w3.org/2000/svg" viewBox="' +
    bg +
    '" aria-label="' +
    (city ? 'Томск' : 'Городок') +
    '">'
  s += rect(-12, 0, 132, 92, '#d1e4e2')
  s += city
    ? rect(-35, 0, 12, 90, '#89b8d0') + rect(2, -3, 20, 38, '#b7d4c5')
    : rect(-43, 32, 20.5, 7, '#9dbcc5', outline) +
      text(-43, 32.62, english ? 'Ice rink' : 'Каток') +
      r(40, 24, 11.4, '#88b9d1') +
      rect(-10, 9, 14, 10, '#a7cdb7') +
      rect(16, -30, 8, 6, '#a7cdb7') +
      text(-10, 7, english ? 'Park' : 'Парк', 1.65) +
      r(7.3, 5.68, 1.18, '#6691a4', cream) +
      text(13, 6.2, english ? 'Well' : 'Колодец', 1.5)
  for (const [c, w] of [
    ['#afc3c4', 6.45],
    ['#f6f2dd', 5.45],
  ])
    for (const path of roads) s += poly(path, c, w)
  if (city)
    s +=
      r(2, 2, 9.55, '#f7e5b7', outline) +
      r(2, 2, 8.75, '#f5eacf', outline) +
      poly(
        [
          [-6, 30],
          [-6, -23],
        ],
        '#849ba1',
        6.1,
      ) +
      poly(
        [
          [-6, 30],
          [-6, -23],
        ],
        cream,
        0.23,
        'stroke-dasharray="1 .6"',
      ) +
      text(4, 3, english ? 'Lenin Sq.' : 'Пл. Ленина', 1.62) +
      '<g transform="translate(-32,10) rotate(-90)">' +
      text(0, 0, english ? 'River Tom' : 'река Томь', 1.87) +
      '</g>' +
      poly(
        [
          [-36, 0],
          [-28, 0],
        ],
        cream,
        3.4,
      )
  else {
    for (const [z, ru, en] of [
      [-24, 'Северная', 'North St'],
      [0, 'Центральная', 'Central St'],
      [24, 'Озёрная', 'Lake St'],
    ])
      s += text(-41.1, z + 0.59, english ? en : ru, 1.57, ink)
    s +=
      '<g transform="translate(-55.45,-12) rotate(-90)">' +
      text(0, 0, english ? 'Cedar St' : 'Кедровая', 1.45, outline) +
      '</g>'
    s += text(12, 0.55, english ? 'Market road' : 'Базарная', 1.62, ink)
  }
  for (const e of entries) {
    if (e.type !== 'door') continue
    const [x, z, w, d] = footprint(e)
    s +=
      rect(x + 0.42, z + 0.52, w, d, '#96aeaf') +
      rect(
        x,
        z,
        w,
        d,
        e.kind === 'house' || e.id === 'home' ? '#c58457' : e.kind === 'nursery' ? '#45845d' : '#4c7381',
        ink,
      )
    const front = [e.at[0], e.at[2]]
    s +=
      poly(
        [front, e.street ? e.street.map((n, i) => n + Math.sign(front[i] - n) * 1.65) : e.pos],
        '#ceaf83',
        0.69,
      ) +
      poly([front, e.pos], ink, 0.28) +
      r(...front, 0.52, gold, ink)
  }
  s +=
    '<path id="routePreview" fill="none" stroke="#be4b29" stroke-width=".55" stroke-linejoin="round" stroke-dasharray="1 .4"/>'
  entries.forEach((e, i) => {
    const stop = e.type === 'stop' || e.id === 'bus'
    // Offset the stop symbol slightly from the market square symbol.
    const [x, z] =
      e.type === 'door' ? footprint(e) : e.id === 'marketBus' ? [e.pos[0] + 0.8, e.pos[1] + 0.6] : e.pos
    const label = String(i + 1),
      target = e === goal,
      job = deliveries.some(
        (d) =>
          !bag.done[d.id] &&
          (bag.items.includes(d.id) ? d.to === e.id : d.origin === e.id) &&
          (!state || (availableJob(state, d) && hostAt(e.id, state) && hostAt(d.to, state))),
      )
    const title = english ? e.name?.en || e.word.en : e.name?.ru || e.word.ru
    s +=
      '<g class="marker" data-cmd="walk:' +
      e.id +
      '" tabindex="0" role="button" aria-label="' +
      title +
      '" transform="translate(' +
      x +
      ',' +
      z +
      ')">' +
      r(0, 0, 2.55, 'transparent') +
      r(0, 0, 1.94, target ? gold : stop ? '#2661a5' : ink, target ? ink : cream) +
      text(0, 0.66, label, 1.89, target ? ink : cream) +
      (job ? r(1.54, -1.49, 0.69, '#66efba', ink) : '') +
      '</g>'
  })
  const [x, z] = player
  const overPin = entries.some((e) => e.type !== 'door' && Math.hypot(e.pos[0] - x, e.pos[1] - z) < 2.8)
  const px = overPin ? x + 2.2 : x,
    pz = overPin ? z - 2.45 : z
  s +=
    '<g pointer-events="none">' +
    (overPin
      ? poly(
          [
            [x, z],
            [px, pz],
          ],
          '#c74e31',
          0.29,
        )
      : '') +
    r(px, pz, 1.33, '#c74e31', 'white') +
    r(px, pz, 0.44, 'white') +
    '</g>'
  const corner = city ? 33 : 35
  return (
    s +
    text(corner, -35, english ? 'N' : 'С', 1.67) +
    poly(
      [
        [corner - 1, -32],
        [corner, -34],
        [corner + 1, -32],
      ],
      ink,
      0.42,
    ) +
    poly(
      [
        [corner, -34],
        [corner, -30],
      ],
      ink,
      0.38,
    ) +
    poly(
      [
        [city ? -35 : -59, 39],
        [city ? -25 : -49, 39],
      ],
      ink,
      0.48,
    ) +
    text(city ? -30 : -54, 38, english ? '10 m' : '10 м', 1.5) +
    '</svg>'
  )
}
