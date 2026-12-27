import { hostAt, introduced } from '../world/occupancy.js'
import { hostFor } from '../world/addresses.js'
// A tool stays in the bag after use. A parcel belongs to a single delivery.
export const gear = {
  lens: ['лупа', 'Осмотри́те маке́т в музе́е.', 'Examine the model in the museum.'],
  drawing: ['чертёж', 'Све́рьте но́мер насо́са в ТГУ.', 'Check the pump number at the university.'],
  wrench: ['ключ', 'Почини́те скаме́йку у мастерско́й.', 'Repair the bench by the workshop.'],
  drive: ['флешка', 'Сохрани́те отчёт на дома́шнем компью́тере.', 'Save the report on your home computer.'],
  key: ['ключ', 'Откро́йте сейф в бу́нкере.', 'Unlock the safe in the bunker.'],
  tape: ['кассета', 'Вста́вьте кассе́ту в магнитофо́н.', 'Insert the tape in the recorder.'],
  report: ['отчёт', 'Прочита́йте отчёт на пло́щади.', 'Present the report on the square.'],
  rolls: ['булочка', 'Отнеси́те бу́лочки О́льге в шко́лу.', 'Take the rolls to Olga at school.'],
  herbs: ['книга', 'Отнеси́те кни́гу Ни́не в тепли́цу.', 'Take the book to Nina at the greenhouse.'],
  honey: ['мёд', 'Отнеси́те мёд Ива́ну в пека́рню.', 'Take the honey to Ivan at the bakery.'],
  flask: [
    'термос',
    'Горя́чий чай вернёт си́лы. Напо́лните термо́с у ча́йника.',
    'Drink tea for energy. Refill at the kettle.',
  ],
}
export const deliveries = [
  { id: 'rolls', origin: 'bakery', to: 'school', person: 'ivan' },
  { id: 'herbs', origin: 'school', to: 'greenhouse', person: 'olga' },
  { id: 'honey', origin: 'greenhouse', to: 'bakery', person: 'nina' },
]
// Do not offer an errand until both people have been introduced.
// A parcel can stay in the backpack overnight without losing progress.
export function availableJob(s, job) {
  return introduced(job.person, s) && introduced(hostFor(job.to), s)
}
export function canDeliver(s, job) {
  return job.to === s.area && hostAt(job.to, s) === hostFor(job.to) && availableJob(s, job)
}
const rewards = {
  q2_2: ['lens'],
  q3_3: ['drawing'],
  q4_0: ['wrench'],
  q5_1: ['drive'],
  q5_2: ['key', 'tape'],
  q5_3: ['report'],
}
export const needs = {
  q2_3: 'lens',
  q3_4: 'drawing',
  q4_1: 'wrench',
  q5_3: 'drive',
  q6_0: 'key',
  q6_1: 'tape',
  q7_0: 'report',
}
export const makeBag = () => ({ items: ['flask'], held: '', used: {}, done: {}, tea: 2 })
export function give(bag, id) {
  if (!gear[id] || bag.items.includes(id)) return false
  bag.items.push(id)
  return true
}
export function receive(s, key) {
  const gifts = rewards[key] || []
  return gifts.filter((id) => give(s.bag, id))
}
export function migrateBag(s) {
  s.bag = { ...makeBag(), ...s.bag }
  const b = s.bag
  b.items = b.items.filter((k) => gear[k])
  if (!b.items.includes(b.held)) b.held = ''
  for (const key in rewards) if (s.flags[key]) receive(s, key)
  return s
}
export function putOn(s, id) {
  if (!s.bag.items.includes(id)) return false
  s.bag.held = s.bag.held === id ? '' : id
  return true
}
export function useGear(s, id, quest, area) {
  const b = s.bag
  if (!b.items.includes(id) || b.held !== id) return false
  const delivery = deliveries.find((d) => d.id === id)
  if (delivery) {
    if (delivery.to !== area || !canDeliver(s, delivery) || b.done[id]) return false
    b.done[id] = true
    b.items = b.items.filter((k) => k !== id)
    s.money += 6
  } else if (id === 'flask') {
    if (!b.tea) return false
    b.tea--
    s.life.energy = Math.min(100, s.life.energy + 22)
    s.life.comfort = Math.min(100, s.life.comfort + 8)
  } else {
    if (needs[quest] !== id) return false
    b.used[quest] = id
  }
  b.held = ''
  return true
}
