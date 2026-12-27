import { villageDoors } from './villagePlan.js'
import { cityDoors } from './cityPlan.js'
export const buildings = [...villageDoors, ...cityDoors]
export const addresses = Object.fromEntries(buildings.map((d) => [d.id, d]))
export const rooms = Object.fromEntries(buildings.map((d) => [d.id, cityDoors.includes(d) ? 'tomsk' : 'village']))
export const hosts = {
  shop: 'ivan',
  bakery: 'ivan',
  farm: 'nina',
  greenhouse: 'nina',
  school: 'olga',
  cafeVillage: 'pavel',
  clinic: 'sveta',
  workshop: 'yuri',
  clock: 'boris',
  post: 'anya',
  energy: 'sveta',
  pharmacy: 'maria',
  cafe: 'pavel',
  cityMarket: 'anya',
  cathedral: 'boris',
  artisan: 'yuri',
  cityPost: 'pavel',
  florist: 'nina',
  bookshop: 'olga',
  cityPharmacy: 'sveta',
  theater: 'maria',
  cityHotel: 'anya',
}
export const hostFor = (id) => addresses[id]?.npc || hosts[id]
export const busLocations = {
  bus: [-3.72, 26.5],
  marketBus: [-21.5, 2.5],
  lakeBus: [21, 21.5],
  plantBus: [-26.8, -21.4],
  cedarBus: [-55, 3.25],
}
export const venueArt = {
  museum: '07',
  old: '09',
  library: '08',
  bunker: '13',
  shop: '04',
  clock: '02',
  energy: '14',
  home: '02',
}
// Each host asks the player to listen for a real object in this room.
// Keep nouns in dictionary form so the cue, word card and prop share one ID.
export const listening = {
  yuriHouse: 'тиски',
  pavelHouse: 'билет',
  olgaHouse: 'палитра',
  ninaHouse: 'саженец',
  ivanHouse: 'гитара',
  energy: 'теплообменник',
  clock: 'маятник',
  greenhouse: 'лейка',
  workshop: 'молоток',
  shop: 'весы',
  clinic: 'градусник',
  pharmacy: 'рецепт',
  bakery: 'тесто',
  post: 'марка',
  cafeVillage: 'самовар',
  school: 'глобус',
  farm: 'сыр',
  cafe: 'пряник',
  cityMarket: 'ценник',
  cathedral: 'витраж',
  artisan: 'матрёшка',
  cityPost: 'конверт',
  florist: 'букет',
  bookshop: 'закладка',
  cityPharmacy: 'бинт',
  theater: 'занавес',
  cityHotel: 'чемодан',
}
