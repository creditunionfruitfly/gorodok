// All food quantities are portions. The first meal and pantry staples are
// supplied with the house so that a zero token balance cannot block a quest.
export const initialLife = () => ({
  energy: 78,
  full: 72,
  hygiene: 80,
  comfort: 45,
  meal: '',
  dirty: 2,
  washed: false,
  made: false,
  open: false,
  tea: false,
  radio: false,
  lamp: true,
  watered: false,
  swept: false,
  clock: 0,
  portions: 0,
  stock: {
    овсянка: 2,
    молоко: 2,
    яйцо: 2,
    хлеб: 3,
    сыр: 2,
    масло: 1,
    гречка: 1,
    картофель: 2,
    лук: 2,
    морковь: 2,
    рис: 0,
    помидор: 0,
    сметана: 0,
    яблоко: 2,
    кофе: 2,
  },
  pickups: 0,
  trips: 0,
  recipes: {},
  record: {},
  lastMeal: '',
})
export const dishes = {
  овсянка: ['молоко', 'овсянка'],
  бутерброд: ['хлеб', 'сыр'],
  суп: ['картофель', 'морковь', 'лук'],
  гречка: ['гречка', 'масло'],
  блин: ['молоко', 'яйцо', 'масло'],
  рис: ['рис', 'помидор', 'сметана'],
  каша: ['овсянка', 'вода'],
}
export const canCook = (life, dish) =>
  !!dishes[dish] && !life.meal && dishes[dish].every((k) => k === 'вода' || life.stock[k] > 0)
export function cook(life, dish) {
  if (!canCook(life, dish)) return false
  for (const k of dishes[dish]) if (k !== 'вода') life.stock[k]--
  life.recipes[dish] = (life.recipes[dish] || 0) + 1
  life.meal = dish
  return true
}
export function groceries(state, word) {
  const life = state.life
  if (!(word in life.stock) || state.money < 1) return false
  state.money--
  life.stock[word] += 2
  return true
}
export function spendTime(h, m) {
  h.clock += m
  if (h.clock < 10) return
  const n = Math.floor(h.clock / 10)
  h.clock -= n * 10
  for (const [k, rate] of [
    ['full', 1],
    ['energy', 0.76],
    ['hygiene', 0.43],
    ['comfort', 0.28],
  ])
    h[k] = Math.max(0, h[k] - n * rate)
}
export function resetHouse(h) {
  for (const k of ['watered', 'washed', 'made', 'cleaned', 'swept', 'tea', 'open']) h[k] = false
  h.pickups = 0
}
export function changeLife(state, key) {
  const h = state.life,
    gain = (name, n) => (h[name] = Math.min(100, h[name] + n))
  const once = (flag, n) => {
    if (!h[flag]) {
      state.money += 2
      gain('comfort', n)
      h[flag] = true
      state.chores++
    }
  }
  switch (key) {
    case 'tea':
      h.tea = true
      gain('energy', 14)
      gain('comfort', 7)
      h.dirty++
      break
    case 'coffee':
      if (!h.stock.кофе) return false
      h.stock.кофе--
      gain('energy', 26)
      h.dirty++
      break
    case 'eat':
      if (!h.meal) return false
      h.lastMeal = h.meal
      h.meal = ''
      h.portions++
      h.dirty++
      gain('full', 53)
      gain('energy', 8)
      break
    case 'apple':
      if (!h.stock.яблоко) return false
      h.stock.яблоко--
      gain('full', 12)
      break
    case 'shower':
      h.hygiene = 100
      gain('comfort', 8)
      break
    case 'sleep':
      h.energy = 100
      h.made = false
      gain('comfort', 12)
      break
    case 'nap':
      gain('energy', 29)
      break
    case 'make':
      once('made', 12)
      break
    case 'wash':
      if (!h.dirty) return false
      h.dirty = 0
      gain('comfort', 13)
      once('cleaned', 0)
      break
    case 'laundry':
      once('washed', 10)
      gain('hygiene', 6)
      break
    case 'sweep':
      once('swept', 12)
      break
    case 'water':
      once('watered', 8)
      break
    case 'rations':
      if (h.pickups) return false
      h.stock.овсянка += 2
      h.stock.молоко++
      h.stock.хлеб++
      h.pickups++
      break
    case 'lamp':
    case 'radio':
    case 'open':
      h[key] = !h[key]
      break
    case 'read':
      gain('comfort', 9)
      break
  }
  h.record[key] = (h.record[key] || 0) + 1
  return true
}

export const outdoorReward = (h) =>
  h.portions > 0 && Math.min(h.full, h.energy, h.hygiene, h.comfort) >= 50 ? 4 : 3
