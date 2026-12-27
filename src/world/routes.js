import { step } from '../narrative/story.js'
export const destinations = {
  bus: ['Городо́к', 'Village', 0],
  marketBus: ['Ры́нок', 'Market', 6],
  lakeBus: ['О́зеро', 'Lake', 12],
  plantBus: ['Энергоце́нтр', 'Energy center', 21],
  tomskBus: ['Томск · Пло́щадь Ле́нина', 'Tomsk · Lenin Square', 110],
}
export const rooms = {
  home: 'village',
  museum: 'village',
  old: 'village',
  library: 'village',
  bunker: 'village',
  archive: 'tomsk',
  university: 'tomsk',
}
export function objective(q = step()) {
  if (!q) return {}
  if (q.room) return { area: q.room, id: q.action }
  if (q.target === 'archive' || q.target === 'university') return { area: q.target, id: q.action }
  if (q.action) return { area: 'home', id: q.target }
  return { area: 'village', id: q.target }
}
export const districtFor = (area) => rooms[area] || area
export function access(inside, area, id) {
  if (inside === area) return id
  if (rooms[inside]) return 'exit'
  if (districtFor(area) !== inside) return inside === 'tomsk' ? 'tomskBus' : 'bus'
  return area
}
