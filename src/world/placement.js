import { villageDoors, lanes } from './villagePlan.js'
import { dist } from './paths.js'
import { busLocations } from './addresses.js'

// Leave an uninterrupted apron from the kerb to each threshold. A bench is
// longer than its clickable point, so reserve its full footprint as well.
export function doorClearance([x, z], d) {
  const [u, , v] = d.at,
    [sx, sz] = d.street
  return Math.hypot(
    Math.max(0, Math.min(u, sx) - x, x - Math.max(u, sx)),
    Math.max(0, Math.min(v, sz) - z, z - Math.max(v, sz)),
  )
}

const radii = { скамейка: 1.1, клумба: 0.69, граффити: 0.88, урна: 0.42, водосток: 0.48 }
export const footprint = (shape) => radii[shape] ?? 0.34
export const streetDistance = (p) =>
  Math.min(...lanes.x.map((x) => Math.abs(p[0] - x)), ...lanes.z.map((z) => Math.abs(p[1] - z)))

// Half-metre search from the proposed anchor. The origin wins when clear.
// Pre-sort once so most furniture only needs one geometry check.
const offsets = []
for (let i = -18; i <= 18; i++) for (let j = -18; j <= 18; j++) offsets.push([0.5 * i, 0.5 * j])
offsets.sort(([a, b], [x, y]) => a * a + b * b - x * x - y * y)

export function placement(nav) {
  const placed = [...Object.values(busLocations), [29, 24], [18, -28], [-24, 0], [-43, 28.5]].map((pos) => ({
    pos,
    r: 0.57,
  }))
  return (origin, shape) => {
    const radius = footprint(shape)
    for (const [i, j] of offsets) {
      const p = [origin[0] + i, origin[1] + j]
      if (p[0] < -32.45 && p[0] > -53.55 && p[1] > 28.25) continue
      if (streetDistance(p) < 1.9 + radius || nav.blocked(p, radius + 0.56)) continue
      if (villageDoors.some((d) => doorClearance(p, d) < 1.5 + radius)) continue
      if (placed.some((e) => dist(p, e.pos) < radius + e.r + 0.55)) continue
      placed.push({ pos: p, r: radius })
      return p
    }
    throw Error('No furniture site near ' + origin)
  }
}

// Anchors for the bench, recycling bin, planter and maintenance job in each
// district. None rest directly beside a building. Names remain save-stable.
const anchors = {
  station: [[10.7, 27.6], [13.2, 27.5], [3.4, 20.7], [-3.1, 20.42], 'водосток'],
  park: [[3.7, 6.8], [-3.23, 3], [3.2, -3.3], [-3.1, -3.3], 'граффити'],
  market: [[-19.7, 3.7], [-27.18, 3.3], [-16.1, 2.8], [-27.5, -7.4], 'скамейка'],
  lane: [[19.6, 7.4], [20.79, 3.1], [27.4, -3.2], [20.76, -3.4], 'граффити'],
  workshop: [[-18.7, 27.7], [-27.28, 27.44], [-20.8, 20.7], [-27.42, 20.54], 'скамейка'],
  lake: [[27.73, 30.2], [20.8, 27.27], [27.4, 21.3], [21.08, 19.6], 'водосток'],
  center: [[-20.04, -17.4], [-28.3, -20.62], [-20.66, -27.45], [-27.44, -27.57], 'скамейка'],
  forest: [[27.48, -20.62], [20.74, -21.03], [27.39, -27.21], [19.13, -27.4], 'водосток'],
}

export function villageFurniture(zones, center, trash) {
  const fixtures = []
  for (const [i, zone] of zones.entries()) {
    const [x, z] = center(zone),
      [bench, bin, bed, job, task] = anchors[zone]
    fixtures.push(
      [zone + '-bench', 'wait', zone, bench, 'скамейка', 'скамейка', { fixed: true }],
      [zone + '-box', 'study', zone, bin, 'урна'],
      [
        zone + '-litter',
        'sort',
        zone,
        zone === 'center' ? [-26.11, -23.38] : zone === 'forest' ? [22.7, -22.29] : [x - 0.94, z - 1.05],
        trash[i % 5],
      ],
      [
        zone + '-waste',
        'sort',
        zone,
        zone === 'center' ? [x + 1.94, z - 3.4] : [x + 1.33, z - 3.4],
        trash[(i + 2) % 5],
      ],
      [zone + '-water', 'water', zone, bed, 'клумба'],
      [zone + '-maintain', task === 'скамейка' ? 'repair' : 'sweep', zone, job, task],
    )
  }
  for (const [name, bench, litter, flowers] of [
    ['cedar', [-59.05, 11.4], [-54, -1.6], [-59, -4]],
    ['rink', [-39.3, 20.84], [-44, 22.4], [-46, 20.5]],
  ]) {
    fixtures.push(
      [name + '-bench', 'wait', 'market', bench, 'скамейка', 'скамейка', { fixed: true }],
      [name + '-bottle', 'sort', 'market', litter, 'бутылка'],
      [name + '-flowers', 'water', 'market', flowers, 'клумба'],
    )
  }
  return fixtures
}
