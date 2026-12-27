import './style.css'
import {
  Play,
  Backpack,
  Search,
  KeyRound,
  Wrench,
  Usb,
  CassetteTape,
  Coffee,
  Croissant,
  Package,
  BookOpen,
  Settings2,
  ChevronRight,
  MapPin,
  MousePointer2,
  Volume2,
  VolumeX,
  X,
  House,
  BusFront,
  ChefHat,
  LogOut,
  FileText,
  Sun,
  CloudSnow,
  CloudFog,
  Moon,
  Star,
  Coins,
  Leaf,
  Footprints,
  Save,
  ArrowLeft,
  RotateCcw,
  Headphones,
  MessageCircle,
  Timer,
  Check,
  Images,
  Users,
  Route,
  Hand,
  Lock,
  ArrowRight,
  Menu,
  CircleHelp,
  Compass,
  Languages,
  Sparkles,
  Pause,
  BookMarked,
  Repeat2,
  Navigation,
} from 'lucide'
import {
  S,
  fresh,
  save,
  read,
  restoreSlots,
  learn,
  on,
  emit,
  clock,
  mastery,
  practiced,
  allowed,
  collect,
  tick,
  zones,
} from './core/state.js'
import {
  cast,
  districts,
  lex,
  words,
  chapter,
  chapters,
  step,
  advance,
  scripts,
  district,
  currentDistrict,
  syllabus,
  completeChore,
} from './narrative/story.js'
import { changeLife, dishes, canCook, cook, groceries, outdoorReward } from './core/life.js'
import { buildings, addresses, listening, hostFor } from './world/addresses.js'
import {
  people,
  whereabouts,
  assignments,
  shifts,
  hostAt,
  nextShift,
  stage,
  accessible,
  viewable,
  reconcile,
  introduced,
} from './world/occupancy.js'
import staff from './data/staff.json'
import gathering from './data/gathering.json'
import asides from './data/asides.json'
import { plan, mapEntries } from './world/plan.js'
import { gear, deliveries, availableJob, canDeliver, putOn, needs, useGear, give } from './core/bag.js'
import neighbours from './data/neighbors.json'
import { destinations, rooms, districtFor, objective, access } from './world/routes.js'
import { speak, start, stopVoice, mute, muted, foley, domestic } from './audio/mix.js'
const $ = (id) => document.getElementById(id)
const html = (id, s) => {
  const e = $(id)
  if (e.dataset.content !== s) {
    e.innerHTML = s
    e.dataset.content = s
  }
}
function icon(path) {
  return (
    '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    path
      .map(
        ([name, attrs]) =>
          '<' +
          name +
          ' ' +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(' ') +
          '/>',
      )
      .join('') +
    '</svg>'
  )
}
const bi = (ru, en) =>
  typeof ru === 'object'
    ? bi(ru.ru, ru.en)
    : '<span class="bi"><span lang="ru" class="ru">' +
      ru +
      '</span><span class="en" lang="en">' +
      en +
      '</span></span>'
const btn = (cmd, text, ic, cls = '', label = '') =>
  '<button data-cmd="' +
  cmd +
  '" class="' +
  cls +
  '"' +
  (label ? ' aria-label="' + label + '" title="' + label + '"' : '') +
  '>' +
  (ic ? icon(ic) : '') +
  text +
  '</button>'
const ib = (cmd, ic, label) => btn(cmd, '', ic, 'round', label)
const tr = (ru, en) => (document.body.classList.contains('english') ? en : ru)
const photo = (id) => '<img src="./art/' + id + '.webp" alt="">'
const headline = (t, back = 'close') =>
  '<header><h2>' + t + '</h2>' + ib(back, X, 'Закрыть / Close') + '</header>'
const mutedText = (t) => '<span class="muted">' + t + '</span>'
const number = (n) => String(n).padStart(2, '0')
const tier = ['Но́вое', 'Знако́мое', 'Пра́ктика', 'Усво́ено']
const controls = () => btn('go', bi('Идти́ к це́ли', 'Walk to objective'), Navigation, 'secondary')
let game,
  view = 'title',
  near,
  busy = false,
  selected,
  backTo,
  talk,
  toastTime,
  actionWord,
  lessonZone,
  search = '',
  replay = false
let currentTopic = '',
  stick = false,
  english = false,
  loading = false,
  place = 'station'
restoreSlots()
function toast(s) {
  clearTimeout(toastTime)
  $('toast').innerHTML = '<span>' + s + '</span>'
  toastTime = setTimeout(() => $('toast').replaceChildren(), 2600)
}
function top() {
  const playing = S.mode === 'EXPLORE'
  $('global').classList.toggle('inworld', playing)
  $('global').hidden = !playing && S.mode !== 'TITLE'
  html(
    'global',
    btn('language', english ? 'EN' : 'РУ', Languages, 'chip', 'Русский / English') +
      ib('mute', muted() ? VolumeX : Volume2, 'Звук / Audio') +
      (playing
        ? ib('bag', Backpack, 'Рюкзак / Backpack · I') +
          ib('book', BookOpen, 'Блокнот / Notebook · B') +
          ib('menu', Menu, 'Меню / Menu · Esc')
        : ''),
  )
}
function setMode(mode) {
  S.mode = mode
  stopVoice()
  if (mode !== 'EXPLORE') {
    for (const k of ['quest', 'way', 'interact', 'label']) html(k, '')
  }
  $('hud').hidden = mode !== 'EXPLORE'
  $('film').hidden = mode !== 'FILM'
  $('home').hidden = mode !== 'TITLE'
  $('layer').hidden = true
  $('layer').className = ''
  $('layer').replaceChildren()
  top()
  emit('mode')
}
function panel(kind, markup, narrow = false) {
  $('layer').hidden = false
  $('layer').className = kind
  $('layer').innerHTML =
    '<section role="dialog" aria-modal="true" class="panel ' +
    (narrow ? 'narrow' : '') +
    '">' +
    markup +
    '</section>'
}
function displayTitle() {
  view = 'title'
  setMode('TITLE')
  html('welcome', bi('Добро пожаловать в', 'Welcome to'))
  $('home').querySelector('h1').innerHTML = bi('Городок', 'Gorodok')
  html('where', icon(MapPin) + bi('Томская область · Сибирь', 'Tomsk region · Siberia'))
  html('hint', icon(MousePointer2) + bi('Наведите на текст для перевода', 'Hover over Russian for English'))
  titleButtons()
}
function titleButtons() {
  html(
    'titleMenu',
    btn(
      'start',
      bi(read() ? 'Продолжить' : 'Начать игру', read() ? 'Continue' : 'Start game') + icon(ArrowRight),
      Play,
      'primary',
    ) +
      btn('saves', bi('Загрузить игру', 'Load game'), BookMarked) +
      btn('help', bi('Как играть', 'How to play'), CircleHelp),
  )
}
function flakes() {
  const c = $('flakes'),
    ctx = c.getContext('2d')
  const f = Array.from({ length: 96 }, () => [
    Math.random(),
    Math.random(),
    Math.random() * 1.75 + 0.45,
    Math.random() * 0.6 + 0.2,
  ])
  function draw(ms) {
    if (!$('home').hidden) {
      if (c.width !== innerWidth || c.height !== innerHeight) {
        c.width = innerWidth
        c.height = innerHeight
      }
      ctx.clearRect(0, 0, c.width, c.height)
      ctx.fillStyle = '#fff'
      for (const [x, y, r, a] of f) {
        ctx.globalAlpha = a
        ctx.beginPath()
        ctx.arc(
          (x * c.width + Math.sin(ms / 4200 + x * 70) * 26 + ms * 0.004) % c.width,
          (y * c.height + ms * r * 0.019) % c.height,
          r,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
    }
    requestAnimationFrame(draw)
  }
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) requestAnimationFrame(draw)
}
async function launch(slot) {
  if (loading) return
  loading = true
  start()
  const data = slot === 'new' ? null : read(slot)
  if (!game) {
    displayTitle()
    $('global').hidden = true
    const progress = (n) =>
      html(
        'titleMenu',
        '<div class="stack" role="status">' +
          bi('Открыва́ем городо́к…', 'Loading the village…') +
          '<progress value="' +
          n +
          '" max="1"></progress></div>',
      )
    progress(0.02)
    try {
      const { createWorld } = await import('./world/world.js')
      game = await createWorld($('world'), progress)
    } catch (e) {
      console.error(e)
      loading = false
      top()
      titleButtons()
      toast(
        bi(
          'Не удало́сь загрузи́ть мир. Прове́рьте WebGL 2 и соедине́ние.',
          'Could not load the world. Check WebGL 2 and your connection.',
        ),
      )
      return
    }
  }
  Object.assign(S, reconcile(data || fresh()))
  loading = false
  game.reset()
  busy = false
  near = null
  selected = null
  view = 'play'
  if (!data) {
    save('morning')
    save()
    game.cut(0)
  } else explore()
}
function explore() {
  if (selected?.person) selected.play('Idle')
  view = 'play'
  setMode('EXPLORE')
  near = null
  game.world.refresh()
  save()
}
function close() {
  if (S.mode === 'FILM') return game.finish()
  if (S.mode === 'TITLE') {
    displayTitle()
    return
  }
  if (S.mode === 'EXPLORE') {
    if (busy) return
    return menu()
  }
  if (view === 'photo') return notebook('album')
  if (view === 'word' && backTo === 'book') return notebook('words')
  if (view === 'word' && backTo === 'lesson') return lesson(lessonZone, currentTopic)
  if (view === 'title') {
    displayTitle()
    return
  }
  // Closing an answered question is equivalent to Continue. Cancelling
  // before choosing a reply still lets the player leave and come back.
  if (S.mode === 'DIALOGUE' && talk.key && (talk.choice || !talk.node.choices.length)) return next()
  if (S.mode === 'DIALOGUE' && selected?.type === 'npc') selected.play('Idle')
  explore()
}
function menu() {
  view = 'menu'
  setMode('NOTEBOOK')
  panel(
    '',
    headline(bi('Пау́за', 'Paused')) +
      '<div class="scroll stack">' +
      btn('close', bi('Продолжи́ть', 'Resume'), Play, 'primary') +
      btn('book', bi('Блокно́т', 'Notebook'), BookOpen, 'answer') +
      btn('bag', bi('Рюкза́к', 'Backpack'), Backpack, 'answer') +
      btn('places', bi('Ка́рта', 'Map'), Compass, 'answer') +
      btn('saves', bi('Сохрани́ть или загрузи́ть', 'Save or load'), Save, 'answer') +
      btn('help', bi('Как игра́ть', 'How to play'), CircleHelp, 'answer') +
      btn('title', bi('Гла́вное меню́', 'Title screen'), ArrowLeft, 'answer') +
      '</div>',
    true,
  )
}
function overlay(body) {
  if (view !== 'title') setMode('NOTEBOOK')
  panel('', body, true)
}
function help() {
  overlay(
    headline(bi('Как игра́ть', 'How to play')) +
      '<div class="scroll stack">' +
      [
        [
          House,
          'M — ка́рта. Вы́берите но́мер и́ли а́дрес. Внутри́ M открыва́ет спи́сок предме́тов.',
          'M opens the map. Choose a number or address. Inside, M lists objects and the exit.',
        ],
        [
          Backpack,
          'I — рюкза́к. Вы́берите «Взять», а у це́ли — «Испо́льзовать». За про́сьбами загляни́те в пека́рню.',
          'I opens the backpack. Equip the item, then choose Use at the target. Visit the bakery for errands.',
        ],
        [
          Footprints,
          'WASD или стрелки — идти. Shift — бежать. Тяните экран, чтобы оглядеться. На телефоне используйте левый джойстик.',
          'Walk with WASD or arrows. Hold Shift to run. Drag to look around. On a phone use the left joystick.',
        ],
        [
          Compass,
          'Нажмите на задание или золотую метку. Алексей сам дойдёт до цели. Клавиша E — говорить или действовать.',
          'Click the quest or gold marker to walk to it. Press E to talk or interact.',
        ],
        [
          Languages,
          'Наведите курсор на текст или нажмите РУ для перевода. Щёлкните по предмету, чтобы услышать слово.',
          'Hover over a passage or tap РУ to translate. Click a prop or building to hear its name.',
        ],
        [
          BookOpen,
          'B — блокнот. Практикуйте слова во время уборки и на прогулках. Повторите через 10 и 45 игровых минут.',
          'B opens the notebook. Practice on chores and walks. Review after 10 and 45 game minutes.',
        ],
        [
          Leaf,
          'Уберите мусор и помогите соседям. Новые дела появляются каждый день. На скамейке можно дождаться утра.',
          'Sort litter and help neighbours. Jobs return daily. A bench lets you wait until morning.',
        ],
        [
          Save,
          'Esc — пауза и сохранение. Прогресс хранится в этом браузере.',
          'Esc pauses and opens save slots. Progress stays in this browser.',
        ],
      ]
        .map(
          ([ic, r, e]) =>
            '<div class="flex"><span class="gold">' + icon(ic) + '</span>' + bi(r, e) + '</div>',
        )
        .join('') +
      '</div><footer>' +
      btn('language', english ? 'Русский' : 'English', Languages, 'secondary') +
      btn('close', bi('Поня́тно', 'Got it'), Check, 'primary') +
      '</footer>',
  )
}
function slots() {
  const playing = view !== 'title'
  overlay(
    headline(bi('Сохране́ния', 'Save slots')) +
      '<div class="scroll stack">' +
      ['resume', 'morning', 1, 2, 3]
        .map((k) => {
          const a = read(k)
          return (
            '<div class="entry"><div class="fill">' +
            (k === 'morning'
              ? bi('На рассве́те', 'Morning')
              : k === 'resume'
                ? bi('Автосохране́ние', 'Autosave')
                : bi('Слот ', 'Slot ') + k) +
            '<br><small>' +
            (a
              ? bi('Глава́ ', 'Chapter ') +
                (a.chapter + 1) +
                ' · ' +
                bi('День ', 'Day ') +
                a.day +
                ' · ' +
                clock(a.time)
              : bi('Пусто́', 'Empty')) +
            '</small></div>' +
            (a ? ib('load:' + k, Play, 'Загрузить / Load') : '') +
            (playing && Number(k) ? ib('save:' + k, Save, 'Сохранить / Save') : '') +
            '</div>'
          )
        })
        .join('') +
      '</div><footer>' +
      mutedText(bi('На э́том устро́йстве', 'On this device')) +
      btn('new', bi('Но́вая игра́', 'New game'), RotateCcw, 'secondary') +
      '</footer>',
  )
}
function confirmAction(cmd) {
  overlay(
    headline(bi('Подтверди́ть', 'Confirm')) +
      '<div class="scroll">' +
      bi('Замени́ть теку́щее сохране́ние?', 'Replace the current save?') +
      '</div><footer>' +
      btn('saves', bi('Отме́на', 'Cancel'), ArrowLeft, 'secondary') +
      btn(cmd, bi('Да', 'Yes'), Check, 'primary') +
      '</footer>',
  )
}
function describeLocation(z) {
  return z === 'library' ? bi('Библиоте́ка', 'Library') : bi(districts[z] || districts.park)
}
const progress = () =>
  '<span class="overline">' +
  bi('Глава́', 'Chapter') +
  ' ' +
  number(S.chapter + 1) +
  ' / 07 · ' +
  bi(chapter().title) +
  '</span>'
const call = () => {
  if (!step()) return bi('Свобо́дная прогу́лка', 'Free exploration')
  const a = objective().area
  if (a !== S.area) {
    if (rooms[S.area]) return bi('Вы́йти на у́лицу', 'Go outside')
    if (districtFor(a) !== S.area)
      return S.area === 'tomsk'
        ? bi('На авто́бусе в посёлок', 'Take the bus to the village')
        : bi('Сесть на авто́бус в Томск', 'Catch the bus to Tomsk')
    return bi('Войти́', 'Enter') + ' · ' + bi(...roomNames[a])
  }
  return bi(step().task)
}
function hud({ nearest, goal, project, walking, acting, triangles }) {
  near = nearest
  busy = acting
  place = currentDistrict()
  html(
    'quest',
    progress() +
      btn(
        walking ? 'stop' : step() ? 'go' : 'book',
        walking ? bi('Останови́ться', 'Stop walking') : call(),
        walking ? Pause : Navigation,
      ),
  )
  html(
    'places',
    btn(
      'places',
      rooms[S.area] ? locationTitle() : bi('Ка́рта', 'Map'),
      S.area === 'home' ? House : Compass,
      'chip',
      'Куда идти / Places · M',
    ),
  )
  $('hud').dataset.area = S.area
  $('hud').dataset.target = goal?.id || ''
  $('hud').dataset.host = game.world.here().items.host?.person || ''
  const dark = S.time < 390 || S.time > 1090
  html(
    'status',
    '<i>' +
      icon(dark ? Moon : S.weather === 'snow' ? CloudSnow : S.weather === 'mist' ? CloudFog : Sun) +
      clock(S.time) +
      '</i><i>' +
      (S.area === 'village'
        ? icon(Leaf) + S.clean[place] + '%'
        : icon(Footprints) + Math.round(S.life.energy) + '%') +
      ' </i><i>' +
      icon(Coins) +
      S.money +
      '</i>',
  )
  html(
    'controls',
    btn('lesson', describeLocation(place), MapPin) +
      btn('book', Object.keys(S.words).length + ' / ' + words.length, BookOpen),
  )
  const marker = goal && !acting && !(rooms[S.area] && goal.id === 'exit')
  $('way').hidden = !marker
  $('label').hidden = rooms[S.area] || !near || near === goal || acting
  function mark(id, e, text, always) {
    const el = $(id),
      p = project(e)
    if (!p || (!always && p.behind)) {
      el.hidden = true
      return
    }
    const off = p.behind || p.x < 65 || p.x > innerWidth - 65 || p.y < 126
    const b = off && always ? btn('go', Math.round(p.d) + ' м', Compass) : text
    html(id, b)
    const x = p.behind
      ? innerWidth * 0.5
      : Math.min(innerWidth - el.clientWidth / 2 - 10, Math.max(el.clientWidth / 2 + 10, p.x))
    el.style.left = x + 'px'
    el.style.top =
      (off && always ? Math.min(158, innerHeight * 0.36) : Math.max(106, Math.min(innerHeight * 0.7, p.y))) +
      'px'
  }
  if (marker)
    mark(
      'way',
      goal,
      btn(
        'go',
        (goal.name ? bi(goal.name) : goal.word ? bi(goal.word) : '') +
          ' · ' +
          Math.ceil(project(goal).d) +
          ' м',
        Star,
      ),
      true,
    )
  if (!rooms[S.area] && near && near !== goal && !acting) {
    let text = near.name ? bi(near.name) : placard(near.word)
    mark('label', near, btn('interact', text), false)
  }
  $('interact').hidden = !near || walking || acting
  if (near)
    html(
      'interact',
      btn(
        'interact',
        '<kbd>E</kbd>' +
          (rooms[S.area]
            ? bi(near.name || near.word)
            : bi(
                near.type === 'door'
                  ? 'Войти́'
                  : near.type === 'npc' || near.person
                    ? 'Говори́ть'
                    : near.type === 'wait'
                      ? 'Отдохну́ть'
                      : 'Осмотре́ть',
                near.type === 'door'
                  ? 'Enter'
                  : near.type === 'npc' || near.person
                    ? 'Talk'
                    : near.type === 'wait'
                      ? 'Rest'
                      : 'Inspect',
              )),
      ),
    )
  html(
    'held',
    (S.listeningAt === S.area
      ? btn('listenAgain', bi('Найти́ на слух', 'Find by ear'), Volume2, 'chip')
      : '') + (S.bag.held ? btn('bag', itemName(S.bag.held), artIcons[S.bag.held], 'chip') : ''),
  )
  $('world').dataset.triangles = triangles
}
function placard(w) {
  if (!w) return ''
  const i = (Number(w.wordId.slice(1)) - 1) % 75
  return (
    '<span class="wordprint" style="background-image:url(./art/words/' +
    w.audioBank +
    '.webp);background-position:' +
    (i % 5) * 25 +
    '% ' +
    (Math.floor(i / 5) / 14) * 100 +
    '%"></span><span class="translate">' +
    w.en +
    '</span>'
  )
}
function filmUI(i) {
  setMode('FILM')
  const c = chapters[i],
    memory = i === 8
  $('film').innerHTML =
    btn('skip', bi('Пропусти́ть', 'Skip'), ChevronRight, 'chip') +
    '<div class="caption"><div class="overline">' +
    (c
      ? bi('Глава́', 'Chapter') + ' ' + number(i + 1) + ' · ' + bi(c.title)
      : memory
        ? bi('Архи́в · Два го́да наза́д', 'Archive · Two years earlier')
        : bi('Эпило́г', 'Epilogue')) +
    '</div>' +
    (c
      ? bi(c.opening)
      : memory
        ? bi(
            'Я вста́вил кассе́ту. На этике́тке одно́ сло́во, вы́веденное от руки́. «Серёже».',
            'I put the tape in. Two words were handwritten on the label. “For Seryozha.”',
          )
        : bi(
            'Тепло́ от се́рверов тепе́рь идёт в шко́лу. На о́зере сно́ва лёд.',
            'The servers heat the school now. Ice has returned to the lake.',
          )) +
    '</div><i></i>'
  if (c) speak(c.opening, 1, 'aleksei')
  if (memory) foley('metal', ...S.pos, 0.25)
}
function ending() {
  setMode('NOTEBOOK')
  const ending = S.flags.q7_1_1
    ? bi(
        'В тепли́це у Ни́ны созре́ла пе́рвая клубни́ка.',
        'Nina’s first strawberries have ripened in the greenhouse.',
      )
    : bi(
        'В шко́ле тепло́. На уро́ках ребя́та следя́т за расхо́дом воды́.',
        'The school is warm. In class the children monitor water use.',
      )
  panel(
    '',
    headline(bi('Я до́ма', 'I’m home')) +
      '<div class="scroll"><div class="mount">' +
      photo('lake') +
      '<h3>' +
      bi('Городо́к', 'Gorodok') +
      '</h3></div><p>' +
      ending +
      ' ' +
      (S.flags.q7_2_1
        ? bi('Оте́ц Серге́я сошёл с ве́чернего авто́буса.', 'Sergey’s father stepped off the evening bus.')
        : bi('За́втра на о́зеро. Я уже́ взял две кру́жки.', 'The lake tomorrow. I’ve already packed two mugs.')) +
      '</p>' +
      bi('Дел сде́лано', 'Chores completed') +
      ' · ' +
      S.chores +
      '　' +
      bi('Слов', 'Words') +
      ' · ' +
      Object.keys(S.words).length +
      '</div><footer>' +
      btn('close', bi('Продолжи́ть прогу́лку', 'Keep exploring'), Footprints, 'primary') +
      '</footer>',
  )
}
const portrait = (id) => ['aleksei', 'maria', 'sergey', 'ivan', 'olga', 'elena', 'father'].includes(id)
function remember(id) {
  if (!S.known.includes(id)) S.known.push(id)
  if (portrait(id)) collect(id)
}
function use(e) {
  if (!e || busy || S.mode !== 'EXPLORE') return
  if (e.type === 'npc' && (!e.root.visible || whereabouts(e.id, S)?.area !== S.area)) return unavailable()
  if (e.person && !present(e)) return unavailable()
  selected = e
  const qNow = step(),
    need = qNow && needs[qNow.key]
  if (need && objective().area === S.area && e === game.world.goal() && S.bag.used[qNow.key] !== need) {
    return needItem(
      need,
      () => {
        explore()
        if (qNow.key === 'q6_1') {
          game.cut(8)
          return
        }
        use(e)
      },
      qNow.key,
    )
  }
  if (e.type === 'fixture') return fixture(e)
  if (destinations[e.id]) return rideMenu(e.id)
  if (rooms[e.id]) return enterRoom(e.id)

  if (e.type === 'npc' && introduced(e.id, S)) remember(e.id)
  if (e.word) learn(e.word.wordId)
  if (e.art && viewable(e.art, S)) collect(e.art)
  if (e.id === 'father') collect('father')

  if (e.type === 'wait' && !(step()?.target === 'sort' && e === game.world.goal())) {
    waiting()
    speak(e.word)
    return
  }
  if (e.type === 'study') {
    lesson(e.zone)
    speak(e.word)
    return
  }
  const q = step(),
    active = q && e === game.world.goal() && objective().area === S.area
  if (e.type === 'npc' || (active && (e.type === 'site' || S.done[e.id] || e.type === 'wait'))) {
    const id = active ? q.speaker : e.id,
      tree = scripts[id]
    const node = active ? tree[q.key] : { line: smallTalk(id), choices: [] }
    talk = { id, node, key: active ? q.key : null, line: node.line }
    view = 'dialogue'
    setMode('DIALOGUE')
    game.face(e)
    if (e.type === 'site') foley('door', ...e.pos, 0.2)
    dialogue()
    return
  }
  if (e.type === 'site' || S.done[e.id]) return wordPage(e.word, 'game', e)
  chore(e)
}
function smallTalk(id) {
  const at = stage(S)
  if (staff[id]) return staff[id].walk
  if (at === 700 || at === 701) return id === 'maria' && at === 700 ? asides.meeting : gathering[id]
  if (at >= 600 && at <= 602 && (id === 'maria' || id === 'sergey'))
    return gathering[id + (at === 602 ? 'Return' : 'Bunker')]
  if (id === 'maria') {
    const reminder = {
      101: 'bottle',
      102: 'shop',
      103: 'kettle',
      104: 'mail',
      200: 'shore',
    }[at]
    if (reminder) return asides[reminder]
  }
  if (id === 'yuri' && at === 401) return asides.pump
  const tree = scripts[id]
  const greeting = S.time >= 1140 || S.time < 400 ? tree.night : S.weather === 'snow' ? tree.snow : null
  return greeting || tree.hello
}
function linkedWords(line) {
  const ids = [
    ...new Set(
      (
        line.ru
          .toLowerCase()
          .replaceAll('́', '')
          .match(/[а-яё]+/gu) || []
      ).filter((k) => k.length > 2 && lex[k] && lex[k].level <= S.chapter + 1),
    ),
  ]
  if (!ids.length) return ''
  return (
    '<div class="links">' +
    ids
      .slice(0, 4)
      .map((k) => btn('hear:' + lex[k].wordId, bi(lex[k]), Volume2, 'inline-word'))
      .join('') +
    '</div>'
  )
}
function dialogue() {
  const { id, node, choice, line, key } = talk
  const who = people[id],
    isActor = selected.type === 'npc',
    image = key && !rooms[S.area] ? step()?.art : null
  const branch = !choice && node.choices.length > 0
  let buttons = branch
    ? '<div class="answers">' +
      node.choices
        .map((c, i) => {
          const ok = allowed(c.gate)
          const gate = c.gate || {}
          const needs = []
          if (practiced() < gate.practiced)
            needs.push(bi('Пра́ктика', 'Practice') + ' ' + practiced() + '/' + gate.practiced)
          if (S.chores < gate.chores) needs.push(bi('Дела́', 'Chores') + ' ' + S.chores + '/' + gate.chores)
          if (gate.zone && S.clean[gate.zone] < gate.atLeast)
            needs.push(
              describeLocation(gate.zone) +
                ' · ' +
                bi('Чистота́', 'Cleanliness') +
                ' ' +
                S.clean[gate.zone] +
                '% / ' +
                gate.atLeast +
                '%',
            )
          if (gate.flag && !S.flags[gate.flag])
            needs.push(bi('Нужны́ заме́ры у о́зера из второ́й главы́', 'Requires lake readings from chapter two'))
          const help = ok ? '' : '<small>' + needs.join(' · ') + '</small>'
          return (
            '<div class="row">' +
            btn(
              (ok ? 'reply:' : 'locked:') + i,
              '<div>' + bi(c.text) + '<br>' + help + '</div>',
              ok ? ChevronRight : Lock,
              'answer',
            ) +
            ib('sayChoice:' + i, Volume2, 'Слушать / Listen') +
            '</div>'
          )
        })
        .join('') +
      '</div>'
    : btn('next', bi('Да́льше', 'Continue'), ChevronRight, 'primary')
  const avatar = portrait(id)
    ? photo(id)
    : '<div class="avatar" style="display:grid;place-items:center">' + icon(MessageCircle) + '</div>'
  const clip = line.audioBank
    ? ib('sayLine', Volume2, 'Повтори́ть / Replay') + btn('slowLine', '0.75×', null, 'chip')
    : mutedText(bi('Расшифро́вка', 'Transcript'))
  panel(
    'dialogue',
    '<div class="scroll">' +
      (!isActor && image ? '<div class="mount cover">' + photo(image) + '</div>' : '') +
      '<div class="speaker">' +
      avatar +
      '<div class="fill"><h3>' +
      bi(who.name) +
      '</h3>' +
      mutedText(bi(who.role)) +
      '</div>' +
      clip +
      ib('language', Languages, 'Перевод / Translate') +
      ib('close', X, 'Закрыть / Close') +
      '</div><div class="prose">' +
      bi(line) +
      '</div>' +
      linkedWords(line) +
      buttons +
      '</div>',
  )
  if (line.audioBank) speak(line, 1, id, isActor ? selected.pos : null)
}
function respond(index) {
  const choice = talk.node.choices[index]
  if (!allowed(choice.gate)) return
  talk.choice = choice
  talk.line = choice.reply
  dialogue()
}
function next() {
  if (S.mode !== 'DIALOGUE' || (talk.node.choices.length && !talk.choice)) return
  const key = talk.key
  if (selected.type === 'npc') {
    selected.play('Idle')
    remember(talk.id)
    if (!S.flags['met_' + talk.id + '_' + S.day] || key)
      S.bonds[talk.id] = Math.min(5, (S.bonds[talk.id] || 0) + 1)
    S.flags['met_' + talk.id + '_' + S.day] = true
  }
  explore()
  if (key && advance(key, talk.choice) && S.mode === 'EXPLORE') game.reset()
}
function waiting() {
  view = 'rest'
  setMode('NOTEBOOK')
  panel(
    '',
    headline(bi('На скаме́йке', 'On the bench')) +
      '<div class="scroll stack"><div class="mount">' +
      photo('06') +
      '<h3>' +
      clock(S.time) +
      '</h3></div>' +
      btn('wait:60', bi('Подожда́ть час', 'Wait one hour'), Timer, 'answer') +
      btn('wait:240', bi('Подожда́ть четы́ре часа́', 'Wait four hours'), Timer, 'answer') +
      btn('wait:morning', bi('До у́тра · 08:00', 'Until morning · 08:00'), Sun, 'answer') +
      '</div>',
    true,
  )
}
function waitFor(value) {
  explore()
  const advance = value === 'morning' ? (S.time < 480 ? 480 : 1920) - S.time : Number(value)
  function skip() {
    tick(advance)
    game.reset()
    save()
    toast(bi('День ', 'Day ') + S.day + ' · ' + clock(S.time))
  }
  if (selected?.type === 'wait') {
    busy = true
    game.perform(selected, skip)
  } else skip()
}
const tools = {
  pick: ['щипцы', Hand],
  repair: ['ключ', Settings2],
  sweep: ['метла', Sparkles],
  water: ['лейка', Leaf],
}
const waste = ['пластик', 'металл', 'бумага', 'стекло', 'органика']
function form(w, k) {
  return w.forms?.[k] ? { ...w.forms[k], audioBank: 'zone_' + k, clipKey: w.wordId } : w
}
function speakButtons() {
  return (
    '<div class="flex">' +
    ib('say', Volume2, 'Слушать / Listen') +
    btn('slow', '0.75×', null, 'chip') +
    '</div>'
  )
}
function wordHead(w) {
  const state = mastery(S.words[w.wordId])
  return (
    '<div class="row"><div><div class="overline">' +
    bi(tier[state], ['New', 'Heard', 'Practiced', 'Mastered'][state]) +
    '</div><h2>' +
    bi(w) +
    '</h2>' +
    (state < 2 ? mutedText(w.en) : '') +
    '</div>' +
    speakButtons() +
    '</div>'
  )
}
function forms(w) {
  if (!w.forms) return ''
  return ['inspect', 'action'].map((k) => btn('form:' + k, bi(w.forms[k]), Volume2, 'answer')).join('')
}
function chore(e) {
  actionWord = e.word
  const w = e.word
  view = 'chore'
  setMode('NOTEBOOK')
  speak(w)
  const isSort = e.type === 'sort'
  const opts = isSort ? waste : ['щипцы', 'ключ', 'метла', 'лейка']
  const label = isSort ? bi('Куда́ вы́бросить?', 'Which recycling bin?') : bi('Что взять?', 'Which tool?')
  const hint = isSort
    ? bi('Вы́бери материа́л.', 'Choose the material.')
    : bi('Подбери́ инструме́нт.', 'Choose the right tool.')
  const k = mastery(S.words[w.wordId])
  const answer = isSort ? w.waste.toLowerCase() : tools[e.type][0]
  panel(
    '',
    headline(label) +
      '<div class="scroll stack">' +
      wordHead(w) +
      forms(w) +
      '<div id="feedback">' +
      (k < 2 ? hint + ' <span class="gold">' + bi(lex[answer]) + '</span>' : hint) +
      '</div><div class="answers">' +
      opts.map((x) => btn('chore:' + x, bi(lex[x]), null, 'answer')).join('') +
      '</div></div>',
    true,
  )
}
function doChore(str) {
  const e = selected,
    sort = e.type === 'sort',
    tool = sort ? 'pick' : e.type,
    w = lex[str]
  if (!w || S.done[e.id]) return
  const correct = sort ? str === e.word.waste.toLowerCase() : str === tools[tool][0]
  if (!correct) {
    learn(w.wordId)
    speak(w)
    $('feedback').innerHTML =
      '<span class="wrong">' + bi('Попро́буй ещё раз.', 'Try again.') + '</span> ' + bi(w)
    return
  }
  learn(w.wordId, true)
  S.tool = tool
  if (!S.tools.includes(tool)) S.tools.push(tool)
  const target = step()?.target
  explore()
  busy = true
  foley({ металл: 'metal', бумага: 'paper', стекло: 'glass' }[str] || tool, ...e.pos)
  speak(form(e.word, 'action'))
  game.perform(e, () => {
    completeChore(e, e.word)
    busy = false
    toast(
      bi('Гото́во', 'Done') +
        ' · +' +
        outdoorReward(S.life) +
        ' ' +
        icon(Coins) +
        ' · ' +
        describeLocation(e.zone) +
        ' ' +
        S.clean[e.zone] +
        '%',
    )
    if ((sort && target === 'sort') || (target === 'repair' && e.id === 'workshop-maintain')) {
      const q = step()
      talk = { id: 'aleksei', node: scripts.aleksei[q.key], key: q.key, line: scripts.aleksei[q.key].line }
      view = 'dialogue'
      setMode('DIALOGUE')
      dialogue()
    }
  })
}
function wordPage(w, back = 'game', obj = null) {
  if (!w) return
  backTo = back
  view = 'word'
  actionWord = w
  learn(w.wordId)
  setMode('NOTEBOOK')
  speak(w)
  panel(
    '',
    headline(describeLocation(obj?.zone || w.zoneId)) +
      '<div class="scroll stack">' +
      (obj?.art && viewable(obj.art, S) ? '<div class="mount">' + photo(obj.art) + '</div>' : '') +
      wordHead(w) +
      forms(w) +
      '</div><footer>' +
      btn('quiz:' + w.wordId, bi('Прове́рить себя́', 'Practice'), Headphones, 'secondary') +
      btn('close', bi('Назад', 'Back'), ArrowLeft, 'primary') +
      '</footer>',
    true,
  )
}
const allTopics = [...new Set(words.map((w) => w.topic))]
const topicsEn =
  'Arrival|Street|Square|Park|Sorting|Tools|By the water|Forest edge|Places|Introductions|New friends|Family|Helping|Market stall|Tea time|Materials|Color and size|Trail|Conversation|Together|Old house|Study|Library|Garden|Time|Calendar|Directions|Search|Weather|Mystery|Computing center|Energy|Hands-on work|Water circuit|Numbers|Measurements|Comparisons|Controls|Power sources|Steps|Village in trouble|Breakdown|Pollution|Recycling|Neighbours|Debate|Resistance|Night shift|Urgent news|Repair|Underground|Laboratory|Evidence|Conspiracy|Return|Promise|Witnesses|Describing people|Landmarks|Theories|The vote|Teamwork|Artificial intelligence|Conservation|District heating|Living forest|Balance|Spring|Cause and effect|Festival|At home|In the kitchen|Breakfast and lunch|Bath and laundry|Housework|At the bus station|On the road|Around Tomsk|At the university|At the archives|From bakery to café|Neighbours|Theatre and crafts|At the workshop|In the backpack'.split(
    '|',
  )
function lesson(z, topic = '') {
  currentTopic = topic
  lessonZone = z
  view = 'lesson'
  setMode('NOTEBOOK')
  const districtWords = words.filter((w) => w.zoneId === z && w.level <= S.chapter + 1)
  const topics = [...new Set(districtWords.map((w) => w.topic))]
  const available = topic ? districtWords.filter((w) => w.topic === topic) : syllabus(z, 6)
  const choices =
    '<div class="flow">' +
    btn('topic', bi('К повторе́нию', 'For review'), Repeat2, 'topic ' + (!topic ? 'selected' : '')) +
    topics
      .map((t) =>
        btn(
          'topic:' + t,
          bi(t, topicsEn[allTopics.indexOf(t)]),
          null,
          'topic ' + (topic === t ? 'selected' : ''),
        ),
      )
      .join('') +
    '</div>'
  panel(
    '',
    headline(describeLocation(z)) +
      '<div class="scroll stack"><div class="overline">' +
      bi('Слова́ на прогу́лке', 'Words on this walk') +
      '</div>' +
      mutedText(
        bi(
          'Послу́шай и подбери́ перево́д. Но́вые слова́ появля́ются в ка́ждой главе́.',
          'Listen and choose a meaning. Each chapter adds new words.',
        ),
      ) +
      choices +
      available
        .map((w) =>
          btn(
            'look:' + w.wordId,
            placard(w) + mutedText(mastery(S.words[w.wordId]) < 2 ? w.en : bi('Перево́д', w.en)),
            Volume2,
            'answer lesson-word',
          ),
        )
        .join('') +
      '</div><footer>' +
      btn('book:words', bi('Слова́рь', 'Dictionary'), BookOpen, 'secondary') +
      btn('quiz:' + available[0].wordId, bi('На слу́х', 'By ear'), Headphones, 'primary') +
      '</footer>',
    true,
  )
}
function quiz(w) {
  view = 'quiz'
  actionWord = w
  lessonZone = w.zoneId
  setMode('NOTEBOOK')
  speak(w)
  const pool = words.filter(
    (x) =>
      x.wordId !== w.wordId &&
      x.zoneId === w.zoneId &&
      x.level <= Math.max(S.chapter + 1, w.level) &&
      x.en !== w.en,
  )
  const choices = [w]
  while (choices.length < 4 && pool.length)
    choices.splice(
      Math.floor(Math.random() * (choices.length + 1)),
      0,
      pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
    )
  learn(w.wordId)
  panel(
    '',
    headline(bi('Что вы слы́шите?', 'What do you hear?')) +
      '<div class="scroll stack"><div class="row"><h3>' +
      describeLocation(w.zoneId) +
      '</h3>' +
      speakButtons() +
      '</div><div id="feedback" class="muted">' +
      bi('Вы́берите перево́д.', 'Choose the meaning.') +
      '</div><div class="answers" id="quiz">' +
      choices.map((x) => btn('check:' + x.wordId, x.en, null, 'answer')).join('') +
      '</div></div>',
    true,
  )
}
function check(id) {
  const w = actionWord
  if (id !== w.wordId) {
    $('feedback').innerHTML = bi('Послу́шайте ещё раз.', 'Listen again.')
    speak(w, 0.75)
    return
  }
  const m = learn(id, true),
    a = syllabus(lessonZone, 3).find((x) => x.wordId !== id)
  $('feedback').innerHTML =
    '<h3 class="mark">' +
    icon(Check) +
    ' ' +
    w.ru +
    ' · ' +
    w.en +
    '</h3>' +
    bi(tier[mastery(m)], ['New', 'Heard', 'Practiced', 'Mastered'][mastery(m)]) +
    ' · ' +
    Math.min(3, m.right) +
    '/3'
  $('quiz').innerHTML =
    btn('close', bi('Гото́во', 'Done'), Check, 'secondary') +
    btn('quiz:' + a.wordId, bi('Да́льше', 'Next'), ChevronRight, 'primary')
  save()
}
const artNames = {
  town: 'Городо́к|Village',
  lake: 'О́зеро|Lake',
  '01': 'Остано́вка|Bus stop',
  '02': 'Центр|Village center',
  '03': 'О́пушка|Forest edge',
  '04': 'Ла́вка|Shop',
  '05': 'Ры́нок|Market',
  '06': 'Парк|Park',
  '07': 'Музе́й|Museum',
  '08': 'Библиоте́ка|Library',
  '09': 'Ста́рый дом|Old house',
  10: 'Сад|Garden',
  11: 'Кабине́т|Study',
  12: 'Подва́л|Basement',
  13: 'Бу́нкер|Bunker',
  14: 'Энергоце́нтр|Energy center',
}
const artName = (id) => (cast[id] ? bi(cast[id].name) : bi(...artNames[id].split('|')))
const tabs = [
  ['journal', 'Зада́ния', 'Quests', Route],
  ['words', 'Слова́', 'Words', BookOpen],
  ['people', 'Жи́тели', 'People', Users],
  ['album', 'Альбо́м', 'Album', Images],
  ['tools', 'Дела́', 'Chores', Leaf],
]
function wordList() {
  const q = search.toLowerCase().replaceAll('́', '')
  const list = words.filter(
    (w) => S.words[w.wordId] && (w.plain.includes(q) || w.en.toLowerCase().includes(q)),
  )
  $('wordList').innerHTML =
    list
      .map((w) =>
        btn(
          'open:' + w.wordId,
          '<span>' + bi(w) + '</span>' + mutedText(['', '●', '●●', '●●●'][mastery(S.words[w.wordId])]),
          Volume2,
          'entry',
        ),
      )
      .join('') || bi('Щёлкните по предме́ту, что́бы записа́ть сло́во.', 'Click an object to record a word.')
}
function notebook(tab = 'journal') {
  view = 'book'
  setMode('NOTEBOOK')
  const header =
    headline(bi('Блокно́т', 'Notebook')) +
    '<div class="tabs">' +
    tabs.map(([k, r, e, i]) => btn('book:' + k, bi(r, e), i, k === tab ? 'active' : '')).join('') +
    '</div>'
  let content = ''
  if (tab === 'journal') {
    content =
      '<div class="flow">' +
      btn('places', bi('Дом и пое́здки', 'Home and travel'), House, 'secondary') +
      btn('jobs', bi('Про́сьбы сосе́дей', 'Errands'), Package, 'secondary') +
      '</div>' +
      '<div class="mount">' +
      photo(chapter().art) +
      progress() +
      '<h3>' +
      call() +
      '</h3></div><div class="row">' +
      mutedText(bi('День ', 'Day ') + S.day + ' · ' + clock(S.time)) +
      (step() ? controls() : '') +
      '</div>'
    content += chapters
      .map(
        (c, i) =>
          '<div class="entry"><div class="fill">' +
          number(i + 1) +
          '　' +
          bi(c.title) +
          '</div>' +
          (i <= S.chapter ? ib('replay:' + i, Play, 'Повторить сцену / Replay') : icon(Lock)) +
          '</div>',
      )
      .join('')
    if (S.flags.q3_3)
      content += '<div class="entry">' + icon(FileText) + bi('Насо́с · Р-17', 'Pump · Р-17') + '</div>'
    if (S.flags.q2_1_1)
      content +=
        '<div class="entry">' + icon(CloudSnow) + bi('Вода́ в о́зере · +8 °C', 'Lake water · +8 °C') + '</div>'
    if (S.bag.used.q6_1) content += btn('replay:8', bi('Архи́в Никола́я', 'Nikolai’s archive'), Play, 'answer')
    if (S.ended) content += btn('replay:7', bi('Эпило́г', 'Epilogue'), Play, 'answer')
  } else if (tab === 'words') {
    content =
      '<div class="row"><h3>' +
      Object.keys(S.words).length +
      ' / ' +
      words.length +
      '</h3>' +
      btn('lesson', bi('Слова́ ря́дом', 'Local words'), Headphones, 'secondary') +
      '</div><input type="search" id="search" placeholder="Поиск · Search"><div id="wordList" class="stack"></div>'
  } else if (tab === 'people') {
    content =
      S.known
        .map((id) => {
          const a = people[id]
          const current = whereabouts(id, S)
          const workplace = assignments[id]?.[0]
          const target = current?.area || workplace
          const place = current?.zoneId
            ? describeLocation(current.zoneId)
            : current
              ? bi(...roomNames[current.area])
              : bi('Сейча́с нет на ме́сте', 'Away')
          const hours = (assignments[id] || [])
            .filter((area) => area !== 'bunker' || S.ended)
            .map((area) => '<small>' + bi(addresses[area]) + ' · ' + shiftLabel(area) + '</small>')
            .join('<br>')
          return (
            '<div class="entry">' +
            (portrait(id) ? photo(id) : icon(Users)) +
            '<div class="fill"><h3>' +
            bi(a.name) +
            '</h3>' +
            mutedText(bi(a.role)) +
            '<br>' +
            '<strong>' +
            place +
            '</strong>' +
            (hours ? '<br>' + hours : '') +
            '</div>' +
            (target ? ib('find:' + id, Navigation, 'Найти / Find') : '') +
            '</div>'
          )
        })
        .join('') || bi('Здесь бу́дут расписа́ния знако́мых.', 'Meet neighbours to learn their schedules.')
  } else if (tab === 'album') {
    content =
      '<div class="gallery">' +
      S.album.map((id) => btn('photo:' + id, photo(id) + artName(id), null, 'stack')).join('') +
      '</div>'
  } else {
    content =
      '<div class="overline">' +
      bi('Чистота́', 'Cleanliness') +
      ' · ' +
      S.chores +
      ' ' +
      icon(Check) +
      '</div>' +
      zones
        .map((z) =>
          btn(
            'local:' + z,
            '<span>' + describeLocation(z) + '</span><span>' + S.clean[z] + '%</span>',
            Leaf,
            'entry',
          ),
        )
        .join('') +
      '<div class="overline">' +
      bi('Инструме́нты', 'Tools') +
      '</div><div class="flow">' +
      Object.entries(tools)
        .map(([k, [w, i]]) =>
          btn('open:' + lex[w].wordId, bi(lex[w]), S.tools.includes(k) ? i : Lock, 'secondary'),
        )
        .join('') +
      '</div>' +
      mutedText(
        bi(
          'Пра́вильный вы́бор инструме́нта добавля́ет его́ в рюкза́к.',
          'Pick the right tool on a job to add it to your pack.',
        ),
      )
  }
  panel('', header + '<div class="scroll stack">' + content + '</div>')
  if (tab === 'words') {
    $('search').value = search
    $('search').oninput = (e) => {
      search = e.target.value
      wordList()
    }
    wordList()
  }
}
// Travel and home life use the same action dispatch and bilingual controls as quests.
const roomNames = {
  home: ['Мой дом', 'Home'],
  old: ['Кабине́т', 'Old study'],
  library: ['Подва́л библиоте́ки', 'Library basement'],
  bunker: ['Лаборато́рия', 'Laboratory'],
  museum: ['Музе́й', 'Museum'],
  archive: ['Чита́льный зал', 'Reading room'],
  university: ['Лаборато́рия ТГУ', 'University lab'],
  tomsk: ['Томск', 'Tomsk'],
  village: ['Городо́к', 'Village'],
}
const locationTitle = () => bi(...roomNames[S.area])
for (const d of buildings) roomNames[d.id] ??= [d.ru, d.en]
const travelNames = {
  ...destinations,
  bus: ['Авто́бус № 17', 'Bus no. 17'],
  market: ['Ры́ночная пло́щадь', 'Market square'],
  garden: ['Сад', 'Garden'],
  lake: ['О́зеро', 'Lake'],
}
const stats = () =>
  '<div class="lifeStats">' +
  [
    ['full', 'Сы́тость', 'Fullness'],
    ['energy', 'Си́лы', 'Energy'],
    ['hygiene', 'Чистота́', 'Hygiene'],
    ['comfort', 'Ую́т', 'Comfort'],
  ]
    .map(
      ([id, r, e]) =>
        '<div>' +
        bi(r, e) +
        '<b>' +
        Math.round(S.life[id]) +
        '</b><meter min="0" max="100" value="' +
        S.life[id] +
        '"></meter></div>',
    )
    .join('') +
  '</div>'
function smallPanel(title, body, footer = '', kind = '') {
  view = 'life'
  setMode('NOTEBOOK')
  panel(
    kind,
    headline(title) +
      '<div class="scroll stack">' +
      body +
      '</div>' +
      (footer ? '<footer>' + footer + '</footer>' : ''),
    true,
  )
}
function speakWord(text) {
  const w = lex[text]
  if (w) {
    learn(w.wordId)
    speak(w)
  }
}
const present = (e) => !!e?.person && e === game.world.here().items.host && e.person === hostAt(S.area, S)
function unavailable() {
  toast(
    bi(
      'Здесь уже́ никого́ нет. Прове́рьте расписа́ние в блокно́те.',
      'They’ve left. Check the notebook for their schedule.',
    ),
  )
}
const shiftLabel = (area) => shifts[area].map(([a, b]) => clock(a * 60) + '–' + clock(b * 60)).join(' · ')
function deskStatus(area) {
  const id = hostFor(area)
  if (!id) return ''
  const atWork = hostAt(area, S)
  const wait = atWork ? null : nextShift(area, S)
  if (!atWork && !wait) {
    const nearby = step()?.target === id
    if (nearby)
      return mutedText(
        bi(people[id].name) +
          ' · ' +
          bi('На у́лице. Нажми́те G, что́бы найти́.', 'Outside. Press G to find them.'),
      )
    if (stage(S) === 700 || stage(S) === 701)
      return mutedText(bi('Все на собра́нии на пло́щади.', 'Everyone’s at the hearing on the square.'))
    return mutedText(
      bi('Сейча́с здесь никого́ нет. Продолжа́йте исто́рию.', 'Nobody’s here right now. Continue the story.'),
    )
  }
  const summary =
    (atWork ? bi(people[id].name) : bi('Никого́ нет', 'Nobody’s here')) + ' · ' + shiftLabel(area)
  const label =
    wait &&
    (S.time + wait >= 1440
      ? bi('Подожда́ть до за́втра', 'Wait until tomorrow')
      : bi('Подожда́ть до', 'Wait until'))
  return (
    '<div class="row">' +
    icon(Timer) +
    summary +
    '</div>' +
    (wait ? btn('waitHost', label + ' ' + clock(Math.round(S.time + wait) % 1440), Timer, 'answer') : '')
  )
}
function findPerson(id) {
  if (!S.known.includes(id)) return
  const current = whereabouts(id, S)
  const area = current?.area || assignments[id]?.[0]
  if (!area) return unavailable()
  goHere(access(S.area, area, rooms[area] ? 'host' : id))
}
function goHere(id) {
  const e = game.world.here().items[id]
  if (!e && id === 'host' && rooms[S.area]) return locations()
  if (!e) return unavailable()
  go(e)
}
const artIcons = {
  lens: Search,
  drawing: FileText,
  key: KeyRound,
  wrench: Wrench,
  drive: Usb,
  tape: CassetteTape,
  report: FileText,
  flask: Coffee,
  rolls: Croissant,
  herbs: BookOpen,
  honey: Package,
}
const itemName = (k) =>
  k === 'wrench'
    ? bi('Га́ечный ключ', 'Wrench')
    : k === 'key'
      ? bi('Ключ от се́йфа', 'Safe key')
      : bi(lex[gear[k][0]])
let itemContext = null
function inventory(context = null) {
  itemContext = context
  const b = S.bag
  const title = icon(Backpack) + bi('Рюкза́к', 'Backpack')
  const asked = context?.key
  const label = asked
    ? '<div class="ticket">' + bi('Нужный предме́т', 'Required item') + ' · ' + itemName(asked) + '</div>'
    : ''
  const first = asked || b.held
  const cards = [...b.items]
    .sort((a, b) => Number(b === first) - Number(a === first))
    .map((k) => {
      const item = gear[k],
        active = b.held === k
      const giveTo = deliveries.find((d) => d.id === k)?.to
      const goTo =
        giveTo &&
        (rooms[S.area] ? (S.area === giveTo ? 'host' : 'exit') : S.area === 'village' ? giveTo : 'tomskBus')
      return (
        '<article class="gear ' +
        (k === asked ? 'required' : '') +
        '"><div class="row"><span class="badge">' +
        icon(artIcons[k]) +
        '</span><h3 class="fill">' +
        itemName(k) +
        (k === 'flask' ? ' × ' + b.tea : '') +
        '</h3>' +
        ib('hear:' + lex[item[0]].wordId, Volume2, 'Слу́шать / Listen') +
        '</div>' +
        mutedText(bi(item[1], item[2])) +
        '<div class="flow">' +
        btn(
          'hold:' + k,
          active ? bi('Убра́ть', 'Put away') : bi('Взять', 'Equip'),
          active ? Check : Hand,
          active ? 'secondary' : 'answer',
        ) +
        (active && (k === asked || k === 'flask')
          ? btn('apply:' + k, bi('Испо́льзовать', 'Use'), Check, 'primary')
          : '') +
        (goTo && !asked ? btn('walk:' + goTo, bi('Отнести́', 'Deliver'), Navigation, 'secondary') : '') +
        '</div></article>'
      )
    })
    .join('')
  smallPanel(
    title,
    label + cards,
    btn('jobs', bi('Про́сьбы сосе́дей', 'Errands'), Route, 'secondary') +
      btn('close', bi('Закры́ть', 'Close'), X, 'secondary'),
  )
}
function needItem(id, fn, quest = null) {
  inventory({ key: id, quest, fn, area: S.area })
}
function applyHeld(id) {
  const ctx = itemContext
  const match = ctx?.key === id && ctx.area === S.area
  if (!match && id !== 'flask') return
  if (!useGear(S, id, match ? ctx.quest : null, S.area)) {
    if (id !== 'flask') return unavailable()
    toast(bi('Термо́с пуст. Нале́йте чай до́ма.', 'The flask is empty. Make tea at home.'))
    return
  }
  learn(lex[gear[id][0]].wordId, true)
  save()
  foley('pick', ...S.pos)
  if (match) {
    itemContext = null
    ctx.fn()
    return
  }
  inventory(ctx)
  toast(bi('Чай согрева́ет.', 'That tea warms me up.'))
}
function errands() {
  const rows = deliveries
    .map((d) => {
      const done = S.bag.done[d.id],
        have = S.bag.items.includes(d.id),
        next = have ? d.to : d.origin
      const goTo = rooms[S.area]
        ? S.area === next
          ? 'host'
          : 'exit'
        : S.area === 'village'
          ? next
          : 'tomskBus'
      return (
        '<div class="gear"><div class="row">' +
        icon(done ? Check : artIcons[d.id]) +
        itemName(d.id) +
        '</div><p>' +
        bi(addresses[d.origin]) +
        ' → ' +
        bi(addresses[d.to]) +
        '</p>' +
        (!done && !availableJob(S, d)
          ? mutedText(
              bi('Снача́ла познако́мьтесь с сосе́дями по сюже́ту.', 'Meet the neighbours in the story first.'),
            )
          : done
            ? bi('Доста́влено', 'Delivered')
            : (hostAt(next, S)
                ? ''
                : mutedText(nextShift(next, S) ? shiftLabel(next) : bi('Нет на ме́сте', 'Away'))) +
              btn(
                'walk:' + goTo,
                rooms[S.area] && S.area !== next
                  ? bi('Вы́йти', 'Go outside')
                  : S.area === 'tomsk'
                    ? bi('К авто́бусу', 'To the bus')
                    : bi(addresses[next]),
                Navigation,
                'answer',
              )) +
        '</div>'
      )
    })
    .join('')
  const challenges = Object.keys(listening),
    count = challenges.filter((id) => S.found[id]).length
  const summary =
    '<div class="row">' +
    icon(Headphones) +
    bi('На слух', 'By ear') +
    ' · ' +
    count +
    ' / ' +
    challenges.length +
    '</div>' +
    mutedText(
      bi(
        'Спроси́те у хозя́ина, что найти́. За ка́ждое но́вое сло́во — два жето́на.',
        'Ask the host for a listening challenge. Find the matching object to earn two tokens.',
      ),
    )
  smallPanel(
    bi('Про́сьбы сосе́дей', 'Errands'),
    summary +
      mutedText(
        bi(
          'Поговори́те с хозя́ином вну́три. За доста́вку даю́т шесть жето́нов.',
          'Talk to the person inside. Each delivery pays six tokens.',
        ),
      ) +
      rows,
    btn('bag', bi('Рюкза́к', 'Backpack'), Backpack, 'secondary'),
  )
}
function chatHost(e, kind = 'welcome') {
  if (!present(e)) return unavailable()
  const id = e.person,
    at = S.area,
    npc = people[id],
    job = deliveries.find((d) => d.origin === at && d.person === id && availableJob(S, d)),
    parcel = deliveries.find((d) => canDeliver(S, d) && S.bag.items.includes(d.id))
  if (kind === 'welcome' && staff[id]) kind = S.routines[id] ? 'again' : 'hello'
  const greeting = () => {
    if (staff[id]) return npc[kind]
    if (kind === 'thanks') return neighbours[id][2]
    if (kind === 'offer') return neighbours[id][1]
    if (at === 'greenhouse') return asides.greenhouse
    if (at === 'old') return gathering.sergeyStudy
    if (at === 'bunker') return gathering.elenaLab
    return job ? neighbours[id][0] : scripts[id].hello
  }
  const line = greeting()
  const question = job && !S.bag.done[job.id] && !S.bag.items.includes(job.id) && hostAt(job.to, S)
  S.routines[id] = true
  let buttons = ''
  if (staff[id] && kind !== 'tip')
    buttons += btn(
      'hostLine:tip',
      bi('Расскажи́те о рабо́те', 'Tell me about your work'),
      MessageCircle,
      'answer',
    )
  if (parcel)
    buttons += btn(
      'deliver:' + parcel.id,
      bi('Переда́ть', 'Hand over') + ' · ' + itemName(parcel.id),
      Package,
      'primary',
    )
  if (question)
    buttons +=
      kind === 'offer'
        ? btn('accept:' + job.id, bi('Коне́чно!', 'Of course!'), Check, 'primary')
        : btn('offer', bi('Вам помо́чь?', 'Can I help?'), Hand, 'answer')
  if (job && !question && !S.bag.items.includes(job.id) && !S.bag.done[job.id]) {
    buttons += mutedText(
      bi(
        'Для доста́вки ну́жно заста́ть сосе́да на рабо́те.',
        'For this delivery the recipient needs to be at work.',
      ) +
        ' ' +
        bi(addresses[job.to]) +
        ' · ' +
        shiftLabel(job.to),
    )
  }
  if (listening[at]) {
    buttons += S.found[at]
      ? '<span class="gold">' + icon(Check) + bi('Сло́во на́йдено', 'Word found') + '</span>'
      : btn('findSound', bi('Найти́ на слух', 'Find by ear'), Headphones, 'answer')
  }
  if (kind === 'thanks') buttons = '<span class="gold">+6 ' + icon(Coins) + '</span>' + buttons
  remember(id)
  view = 'host'
  setMode('NOTEBOOK')
  game.face(e)
  panel(
    'dialogue',
    '<div class="scroll"><div class="speaker">' +
      (portrait(id) ? photo(id) : icon(MessageCircle)) +
      '<div class="fill"><h3>' +
      bi(npc.name) +
      '</h3>' +
      mutedText(bi(npc.role)) +
      ' · ' +
      locationTitle() +
      '</div>' +
      ib('hostLine:' + kind, Volume2, 'Слушать / Listen') +
      ib('close', X, 'Закрыть / Close') +
      '</div><p class="prose">' +
      bi(line) +
      '</p><div class="answers hostActions">' +
      buttons +
      btn('nearLesson', bi('Что здесь есть?', 'What’s here?'), BookOpen, 'answer') +
      btn('close', bi('До встре́чи!', 'See you!'), LogOut, 'secondary') +
      '</div></div>',
  )
  speak(line, 1, id, [e.at[0], e.at[2]])
}
function startListening() {
  const word = listening[S.area]
  if (!word || S.found[S.area] || !hostAt(S.area, S)) return
  S.listeningAt = S.area
  explore()
  toast(bi('Послу́шайте и найди́те предме́т в ко́мнате.', 'Listen and find the object in this room.'))
  speakWord(word)
}
function localLesson() {
  const r = game.world.here()
  const list = [...new Set(r.all.filter((e) => !['exit', 'host'].includes(e.id)).map((e) => e.word.plain))]
  smallPanel(
    locationTitle(),
    '<div class="flow">' + wordChips(list) + '</div>',
    btn('places', bi('Найти́', 'Find'), Compass, 'answer'),
  )
}

function streetMap(r) {
  const city = S.area === 'tomsk',
    goal = game.world.goal(),
    entries = mapEntries(r, city, goal)
  const label = (e) => (travelNames[e.id] ? bi(...travelNames[e.id]) : bi(e.name || e.word))
  const previewPath = (e) => {
    const path = r.nav.path(S.pos, e.pos)
    const metres = path.reduce(
      (sum, p, i) => sum + Math.hypot(p[0] - (path[i - 1] || S.pos)[0], p[1] - (path[i - 1] || S.pos)[1]),
      0,
    )
    return { path, metres: Math.ceil(metres) }
  }
  const paths = new Map(entries.map((e) => [e, previewPath(e)]))
  const list = entries
    .map((e, i) =>
      btn(
        'walk:' + e.id,
        '<b>' +
          number(i + 1) +
          '</b>' +
          label(e) +
          (S.found[e.id] ? icon(Check) : '') +
          (!accessible(e.id, S) ? icon(Lock) : hostFor(e.id) && !hostAt(e.id, S) ? icon(Timer) : '') +
          '<small>' +
          paths.get(e).metres +
          ' ' +
          bi('м', 'm') +
          '</small>',
        null,
        'entry' + (e === goal ? ' selected' : ''),
      ),
    )
    .join('')
  view = 'map'
  setMode('NOTEBOOK')
  panel(
    'map',
    headline(icon(Compass) + locationTitle()) +
      '<div class="atlas"><div><div class="mapIntro">' +
      bi('Вы́берите но́мер и́ли а́дрес.', 'Pick a number or address.') +
      '</div>' +
      plan(r, city, S.pos, goal, S.bag, english, S) +
      '<div class="legend">' +
      [
        ['#e76442', 'Вы', 'You'],
        ['#ffbd75', 'Цель', 'Goal'],
        ['#438fea', 'Авто́бус', 'Bus'],
        ['#66efba', 'Про́сьба', 'Errand'],
      ]
        .map(([c, ru, en]) => '<span><i style="background:' + c + '"></i>' + bi(ru, en) + '</span>')
        .join('') +
      '</div><div class="legend">' +
      icon(Timer) +
      bi('Никого́ нет', 'Away') +
      icon(Lock) +
      bi('Заперто́', 'Locked') +
      '</div></div><div class="scroll addresses">' +
      list +
      '</div></div>' +
      '<footer>' +
      btn('jobs', bi('Про́сьбы', 'Errands'), Package, 'secondary') +
      (step() ? controls() : '') +
      '</footer>',
  )
  let highlighted = null
  const preview = (target) => {
    const b = target.closest('[data-cmd^="walk:"]')
    if (!b) return
    const e = r.items[b.dataset.cmd.slice(5)]
    if (!e || highlighted === e) return
    highlighted = e
    if (innerWidth > 745 && b.matches('.marker')) {
      const match = [...atlas.querySelectorAll('.entry')].find((el) => el.dataset.cmd === b.dataset.cmd)
      if (match) match.scrollIntoView({ block: 'nearest' })
    }
    const line = $('routePreview'),
      { path, metres } = paths.get(e)
    atlas.querySelector('.mapIntro').innerHTML =
      '<b>' + number(entries.indexOf(e) + 1) + '</b> · ' + label(e) + ' · ' + metres + ' ' + bi('м', 'm')
    if (line)
      line.setAttribute('d', path.length ? 'M' + [S.pos, ...path].map((p) => p.join(' ')).join(' L') : '')
    document
      .querySelectorAll('.map [data-cmd^="walk:"]')
      .forEach((el) => el.classList.toggle('highlight', el.dataset.cmd === b.dataset.cmd))
  }
  const atlas = $('layer').querySelector('.atlas')
  atlas.onpointerover = (e) => preview(e.target)
  atlas.onfocusin = (e) => preview(e.target)
  if (goal) {
    const b = [...atlas.querySelectorAll('.entry')].find((b) => b.dataset.cmd === 'walk:' + goal.id)
    if (b) {
      preview(b)
      if (innerWidth > 745)
        b.parentNode.scrollTop = b.offsetTop - b.parentNode.offsetTop - b.parentNode.clientHeight * 0.45
    }
  }
}
function locations() {
  const r = game.world.here()
  if (!rooms[S.area]) return streetMap(r)
  const isHome = S.area === 'home'
  const seen = new Set()
  const arr = r.all
    .filter((e) => {
      if (isHome && e.id === 'dishes' && !r.hasDishes()) return false
      const label = e.name?.ru || e.word.plain
      if (seen.has(label) && e !== game.world.goal()) return false
      seen.add(label)
      return true
    })
    .sort((a, b) => ['exit', 'host', 'counter'].indexOf(b.id) - ['exit', 'host', 'counter'].indexOf(a.id))
  const h = S.life
  const list = arr
    .filter(Boolean)
    .map((e) => {
      const label = bi(e.name || e.word)
      return btn(
        'walk:' + e.id,
        label,
        e.id === 'exit' ? LogOut : destinations[e.id] ? BusFront : e.id === 'home' ? House : MapPin,
        'answer',
      )
    })
    .join('')
  smallPanel(
    locationTitle(),
    (isHome
      ? stats() +
        '<div class="row">' +
        bi('Блю́д пригото́влено', 'Meals cooked') +
        ' ' +
        Object.values(h.recipes).reduce((a, b) => a + b, 0) +
        ' · ' +
        bi('Посу́да', 'Dishes') +
        ' ' +
        h.dirty +
        '</div>' +
        mutedText(
          bi(
            'По́сле еды́ вы получа́ете на жето́н бо́льше за по́мощь в посёлке, е́сли все пока́затели не ни́же 50.',
            'Eat a meal and keep all four stats at 50 or higher to earn an extra token for each village job.',
          ),
        )
      : deskStatus(S.area)) +
      '<div class="overline">' +
      bi('Куда́ пойти́?', 'Where to walk?') +
      '</div><div class="answers">' +
      list +
      '</div>',
    (step() ? controls() : '') +
      btn(isHome ? 'lesson' : 'nearLesson', bi('Слова́ ря́дом', 'Local words'), Headphones, 'secondary'),
  )
}
function enterRoom(id) {
  if (!accessible(id, S))
    return toast(icon(Lock) + bi('Заперто́. Продолжа́йте исто́рию.', 'Locked. Continue the story.'))
  S.listeningAt = ''
  domestic('door')
  if (rooms[id]) {
    const art = game.world.here().items[id]?.art
    if (art && viewable(art, S)) collect(art)
    S.visits[id] = (S.visits[id] || 0) + 1
    game.transfer(id)
  } else {
    const next = rooms[S.area],
      dest = game.world.ensure(next).items[S.area]
    game.transfer(next, dest.pos, (dest.yaw ?? 0) - Math.PI)
  }
  explore()
  toast(
    locationTitle() +
      (hostFor(id) && !hostAt(id, S)
        ? ' · ' + bi('Никого́ нет · М — расписа́ние', 'Nobody’s here · M for hours')
        : ''),
  )
}
let boarding,
  chosenRecipe,
  recipeStep = 0,
  askedWord = ''
const stopName = (id) => bi(...destinations[id].slice(0, 2))
const travelMinutes = (a, b) => Math.abs(destinations[a][2] - destinations[b][2])
function rideMenu(id) {
  boarding = id
  const next = Math.ceil(S.time / 30) * 30
  const recommended = districtFor(objective().area) === 'tomsk' ? 'tomskBus' : id === 'tomskBus' ? 'bus' : ''
  const time = bi('Отправле́ние', 'Departure') + ' · ' + clock(next % 1440)
  smallPanel(
    icon(BusFront) + ' № 17',
    '<div class="row"><h3>' +
      stopName(id) +
      '</h3><span class="gold">' +
      time +
      '</span></div>' +
      '<div class="ticket">' +
      bi('Проездно́й жи́теля', 'Resident pass') +
      ' · ' +
      bi('Без опла́ты', 'No fare') +
      '</div>' +
      Object.keys(destinations)
        .filter((k) => k !== id)
        .map((k) =>
          btn(
            'ride:' + k,
            stopName(k) + '<small>' + clock((next + travelMinutes(id, k)) % 1440) + '</small>',
            k === recommended ? Star : MapPin,
            'entry' + (k === recommended ? ' selected' : ''),
          ),
        )
        .join('') +
      '<div class="flow">' +
      wordChips(['билет', 'маршрут', 'автобус', 'водитель', 'пассажир', 'чемодан']) +
      '</div>',
  )
  speakWord('автобус')
}
function shortFilm(label, caption) {
  setMode('FILM')
  $('film').innerHTML =
    btn('skip', bi('Пропусти́ть', 'Skip'), ChevronRight, 'chip') +
    '<div class="caption"><div class="overline">' +
    label +
    '</div>' +
    caption +
    '</div><i></i>'
}
function ride(id) {
  const source = boarding
  const minutes = travelMinutes(source, id) + Math.ceil(S.time / 30) * 30 - S.time
  shortFilm(
    bi('Авто́бус', 'Bus') + ' № 17 · ' + clock((S.time + minutes) % 1440),
    stopName(source) + ' → ' + stopName(id),
  )
  game.bus(() => {
    const town = id === 'tomskBus',
      region = town ? 'tomsk' : 'village'
    const stop = game.world.ensure(region).items[id]
    game.transfer(region, town ? [0, 18] : [stop.pos[0] + 1.03, stop.pos[1] + 0.1])
    S.life.trips++
    tick(minutes)
    learn(lex['автобус'].wordId)
    explore()
    toast(stopName(id) + ' · ' + clock(S.time))
  })
}
function wordChips(list) {
  return list
    .filter((k) => lex[k])
    .map((k) => btn('hear:' + lex[k].wordId, bi(lex[k]), Volume2, 'inline-word'))
    .join('')
}
const actions = {
  kettle: [
    ['tea', 'Завари́ть чай', 'Brew tea', 6, 'заварить'],
    ['coffee', 'Свари́ть ко́фе', 'Make coffee', 5, 'кофе'],
  ],
  cup: [['tea', 'Вы́пить чай', 'Have tea', 6, 'чай']],
  fridge: [
    ['open', 'Откры́ть или закры́ть', 'Open or close', 0, 'холодильник'],
    ['apple', 'Съесть я́блоко', 'Eat an apple', 4, 'яблоко'],
    ['rations', 'Взять паёк на день', 'Collect daily staples', 1, 'хлеб'],
  ],
  stove: [['cook', 'Пригото́вить еду́', 'Cook a meal', 15, 'сварить']],
  table: [
    ['eat', 'Пообе́дать', 'Eat a meal', 15, 'обед'],
    ['tea', 'Вы́пить чай', 'Drink tea', 5, 'чай'],
  ],
  sink: [['wash', 'Вы́мыть посу́ду', 'Wash dishes', 8, 'посуда']],
  dishes: [['wash', 'Вы́мыть посу́ду', 'Wash dishes', 8, 'мыть']],
  shower: [['shower', 'Приня́ть душ', 'Take a shower', 15, 'душ']],
  mirror: [['shower', 'Умы́ться', 'Wash up', 5, 'мыло']],
  laundry: [['laundry', 'Постира́ть бельё', 'Do the laundry', 35, 'стирать']],
  bed: [
    ['sleep', 'Спать до восьми́', 'Sleep until 08:00', 0, 'кровать'],
    ['make', 'Застели́ть крова́ть', 'Make the bed', 3, 'застелить'],
  ],
  pillow: [['nap', 'Вздремну́ть', 'Take a nap', 60, 'подушка']],
  sofa: [
    ['nap', 'Отдохну́ть', 'Rest', 50, 'отдыхать'],
    ['read', 'Почита́ть', 'Read', 20, 'читать'],
  ],
  radio: [['radio', 'Включи́ть или вы́ключить', 'Turn radio on or off', 0, 'радио']],
  books: [['read', 'Почита́ть кни́гу', 'Read a book', 20, 'книга']],
  lamp: [['lamp', 'Переключи́ть свет', 'Switch the light', 0, 'свет']],
  plant: [['water', 'Поли́ть цвето́к', 'Water the plant', 2, 'полить']],
  mop: [['sweep', 'Вы́мыть пол', 'Mop the floor', 8, 'швабра']],
  desk: [
    ['mail', 'Прове́рить по́чту', 'Check mail', 5, 'почта'],
    ['backup', 'Сохрани́ть отчёт', 'Back up report', 5, 'документ'],
  ],
}
const groupWords = {
  kettle: ['чашка', 'чай', 'кофе', 'сахар', 'мёд', 'ложка'],
  sink: ['губка', 'тарелка', 'стакан', 'мойка', 'ложка'],
  dishes: ['миска', 'вилка', 'тарелка', 'нож'],
  stove: ['кастрюля', 'сковорода', 'духовка', 'соль', 'половник'],
  laundry: ['порошок', 'бельё', 'стирка', 'корзина', 'сушилка'],
  shower: ['мыло', 'полотенце', 'шампунь', 'вода'],
  mirror: ['зуб', 'паста', 'мыло'],
  bed: ['одеяло', 'подушка', 'матрас', 'простыня'],
  sofa: ['гостиная', 'диван', 'светильник'],
  table: ['скатерть', 'хлеб', 'тарелка', 'кружка', 'салфетка'],
  mop: ['ведро', 'тряпка', 'щётка', 'веник', 'совок'],
  desk: ['компьютер', 'тетрадь', 'письмо', 'телефон'],
  books: ['читать', 'тетрадь', 'учебник', 'студент'],
  radio: ['слушать', 'музыка', 'радио'],
  plant: ['цветок', 'корень', 'лист', 'полить'],
}
function household(e) {
  const h = S.life,
    info =
      e.id === 'fridge'
        ? '<div class="flow">' +
          Object.keys(h.stock)
            .map((k) => btn('hear:' + lex[k].wordId, bi(lex[k]) + ' × ' + h.stock[k], Volume2, 'inline-word'))
            .join('') +
          '</div>'
        : '<div class="flow">' + wordChips(groupWords[e.id] || []) + '</div>'
  let extra = ''
  if (e.id === 'desk') {
    extra =
      stage(S) >= 502
        ? bi('Входя́щие · Копи́я отчёта Серге́я', 'Inbox · Sergey’s copy of the report')
        : stage(S) !== 104
          ? bi('Но́вых пи́сем нет.', 'No new messages.')
          : bi('Мари́я · Приве́т! Загляни́ за́втра на о́зеро.', 'Maria · Hi! Come by the lake tomorrow.')
  }
  if (e.id === 'radio')
    extra = h.radio
      ? bi('В эфи́ре · «На ку́хне»', 'On air · In the Kitchen')
      : bi('Ра́дио вы́ключено', 'Radio off')
  if (e.id === 'sink' || e.id === 'dishes') extra = bi('Посу́да', 'Dishes') + ' · ' + h.dirty
  if (e.id === 'stove' || e.id === 'table')
    extra = h.meal ? bi(lex[h.meal]) : bi('Стол пуст', 'The table is empty')
  if (e.id === 'plant' && h.watered) extra = bi('Земля́ ещё вла́жная.', 'The soil is still damp.')
  let rows = actions[e.id]
    .filter(([key]) => (key !== 'backup' || stage(S) === 503) && (key !== 'mail' || stage(S) >= 104))
    .map(([key, ru, en, min]) =>
      btn(
        'do:' + key,
        bi(ru, en) + (min ? '<small>' + min + ' ' + bi('мин', 'min') + '</small>' : ''),
        step()?.action === key ? Star : ChevronRight,
        'entry' + (step()?.action === key ? ' selected' : ''),
      ),
    )
    .join('')
  if ((e.id === 'stove' && h.meal) || (e.id === 'table' && !h.meal))
    rows += btn(
      'walk:' + (h.meal ? 'table' : 'stove'),
      h.meal ? bi('К столу́', 'Go to table') : bi('К плите́', 'Go to stove'),
      Footprints,
      'answer',
    )
  if (e.id === 'stove' && step()?.action === 'cook')
    rows =
      '<div class="gold">' +
      bi('У́жин для волонтёров · Пригото́вьте любо́е блю́до.', 'Supper for the volunteers · Prepare any dish.') +
      '</div>' +
      rows
  smallPanel(
    bi(e.word),
    stats() + extra + rows + info,
    btn('hear:' + e.word.wordId, bi('Послу́шать', 'Listen'), Volume2, 'secondary') +
      btn('places', bi('Мой дом', 'My home'), House, 'secondary'),
    'object',
  )
  speakWord(e.word.plain)
}
function grocery(cafe = false) {
  if (!hostAt(S.area, S)) return locations()
  const h = S.life
  const list = cafe ? ['чай', 'кофе', 'блин', 'бутерброд', 'суп'] : Object.keys(h.stock)
  smallPanel(
    cafe ? bi('Кафе́ у реки́', 'Riverside Café') : bi('Проду́кты', 'Groceries'),
    '<div class="row"><div>' +
      bi(cafe ? 'Одна́ по́рция' : 'Две по́рции', cafe ? 'One serving' : 'Two servings') +
      ' · ' +
      (cafe ? 2 : 1) +
      ' ' +
      icon(Coins) +
      '</div><h3>' +
      S.money +
      ' ' +
      icon(Coins) +
      '</h3></div>' +
      '<div class="answers">' +
      list
        .map(
          (k) =>
            '<div class="row">' +
            btn(
              (cafe ? 'order:' : 'buy:') + k,
              bi(lex[k]) + (cafe ? '' : ' ×' + h.stock[k]),
              null,
              'answer',
            ) +
            ib('hear:' + lex[k].wordId, Volume2, 'Слу́шать / Listen') +
            '</div>',
        )
        .join('') +
      '</div>',
  )
}
function recipes() {
  const h = S.life
  if (h.meal) {
    toast(bi('Сперва́ пое́шьте за столо́м.', 'Eat the meal on the table first.'))
    return
  }
  const rows = Object.keys(dishes)
    .map((k) =>
      btn(
        'recipe:' + k,
        '<span>' +
          bi(lex[k]) +
          '<br><small>' +
          dishes[k].map((v) => bi(lex[v])).join(' · ') +
          '</small></span>',
        canCook(h, k) ? ChefHat : Lock,
        'answer',
      ),
    )
    .join('')
  smallPanel(
    bi('Меню́', 'Menu'),
    mutedText(
      bi('Вы́берите блю́до. Водопрово́дная вода́ есть всегда́.', 'Pick a dish. Tap water is always available.'),
    ) + rows,
    btn('walk:fridge', bi('Холоди́льник', 'Fridge'), ChevronRight, 'answer'),
  )
}
function ingredient() {
  const targets = dishes[chosenRecipe]
  askedWord = targets[recipeStep]
  const pool = Object.keys(S.life.stock).filter((w) => !targets.includes(w))
  const options = [askedWord]
  while (options.length < 4)
    options.splice(
      Math.floor(Math.random() * (options.length + 1)),
      0,
      pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
    )
  smallPanel(
    bi(lex[chosenRecipe]),
    '<div class="overline">' +
      bi('Шаг', 'Step') +
      ' ' +
      (recipeStep + 1) +
      ' / ' +
      targets.length +
      '</div>' +
      '<p>' +
      bi('До́бавьте проду́кт на слух.', 'Listen and add the ingredient.') +
      '</p>' +
      btn('hear:' + lex[askedWord].wordId, bi('Ещё раз', 'Listen again'), Volume2, 'secondary') +
      '<div class="answers">' +
      options.map((k) => btn('add:' + k, bi(lex[k]), null, 'answer')).join('') +
      '</div><div id="hintFood"></div>',
    btn('recipes', bi('К меню́', 'Menu'), ArrowLeft, 'secondary') +
      btn('hintFood', bi('Подска́зка', 'Hint'), BookOpen, 'secondary'),
  )
  speakWord(askedWord)
}
function startRecipe(key) {
  if (!canCook(S.life, key)) {
    toast(bi('Не хвата́ет проду́ктов. Зайди́те в магази́н.', 'Missing ingredients. Visit the grocery shop.'))
    return
  }
  chosenRecipe = key
  recipeStep = 0
  ingredient()
}
function addIngredient(k) {
  if (k !== askedWord) {
    $('hintFood').innerHTML = bi('Э́то не то. Ещё раз!', 'Try listening once more.')
    speak(lex[askedWord], 0.75)
    return
  }
  learn(lex[k].wordId, true)
  if (++recipeStep < dishes[chosenRecipe].length) return ingredient()
  if (!cook(S.life, chosenRecipe)) return recipes()
  learn(lex[chosenRecipe].wordId, true)
  domestic('cook')
  tick(15)
  save()
  shortFilm(locationTitle(), bi('Гото́влю', 'Cooking') + ' · ' + bi(lex[chosenRecipe]))
  game.gesture('Stir', finishCooking)
}
function finishCooking() {
  if (step()?.action === 'cook') {
    if (S.time < 1080) tick(1080 - S.time)
    changeLife(S, 'eat')
    return moment('Eat', bi('У́жин с друзья́ми', 'Supper with friends'), () => storyAt(selected), true)
  }
  explore()
  toast(bi(lex[chosenRecipe]) + ' · ' + bi('На столе́', 'On the table'))
}
function moment(animation, caption, done, supper = false) {
  shortFilm(locationTitle(), caption)
  game.moment(animation, done, supper)
}
function domesticAction(key) {
  const spec = actions[selected.id]?.find((a) => a[0] === key)
  if (!spec) return
  if (key === 'cook') return recipes()
  const [, ru, en, minutes, word] = spec
  if (!changeLife(S, key)) {
    toast(bi('Сейча́с нельзя́. Прове́рьте запа́сы и дела́.', 'Unavailable. Check your supplies and tasks.'))
    return
  }
  if (key === 'tea') S.bag.tea = 2
  tick(key === 'sleep' ? (S.time < 480 ? 480 : 1920) - S.time : minutes)
  if (key === 'sleep') S.life.energy = 100
  if (key === 'nap') S.life.energy = Math.min(100, S.life.energy + 4)
  const fx = {
    tea: 'water',
    wash: 'water',
    water: 'water',
    shower: 'water',
    sweep: 'sweep',
    open: 'open',
    laundry: 'laundry',
    lamp: 'metal',
    make: 'paper',
    read: 'paper',
    backup: 'end',
  }
  if (fx[key]) domestic(fx[key])
  const current = step(),
    eligible = current?.action === key && objective().area === S.area && current.target === selected.id
  const done = () => {
    if (eligible) return storyAt(selected)
    explore()
    if (key === 'read') return lesson('home')
    if (key === 'mail') return notebook()
    toast(bi(ru, en) + ' · ' + clock(S.time))
    speakWord(word)
  }
  save()
  if (
    key === 'tea' ||
    key === 'coffee' ||
    key === 'eat' ||
    key === 'sleep' ||
    (key === 'nap' && selected.id === 'pillow')
  )
    return moment(
      key === 'sleep' || key === 'nap' ? 'Sleep' : key === 'eat' ? 'Eat' : 'Drink',
      bi(ru, en),
      done,
    )
  const clip =
    {
      wash: 'Scrub',
      shower: 'Rinse',
      laundry: 'Stow',
      sweep: 'Sweep',
      make: 'Fold',
      water: 'Water',
      backup: 'Type',
      mail: 'Type',
      read: 'Read',
      rations: 'Stow',
      apple: 'Reach',
      nap: 'Sit',
    }[key] || 'Reach'
  shortFilm(locationTitle(), bi(ru, en))
  game.gesture(clip, done)
}
function storyAt(e) {
  const q = step(),
    node = scripts[q.speaker][q.key]
  selected = e
  if (q.art) collect(q.art)
  if (q.speaker === 'father') collect('father')
  talk = { id: q.speaker, node, key: q.key, line: node.line }
  view = 'dialogue'
  setMode('DIALOGUE')
  dialogue()
}
function fixture(e) {
  if (e.id === 'exit') return enterRoom('exit')
  if (e.id === 'host') return chatHost(e)
  if (e.id === 'bag') return inventory()
  if (
    hostAt(S.area, S) &&
    S.listeningAt === S.area &&
    e.word.plain === listening[S.area] &&
    !S.found[S.area]
  ) {
    S.found[S.area] = true
    S.listeningAt = ''
    S.money += 2
    learn(e.word.wordId, true)
    save()
    wordPage(e.word, 'game', e)
    toast(icon(Check) + bi('Ве́рно!', 'Correct!') + ' · +2 ' + icon(Coins))
    return
  }
  const kind = addresses[S.area]?.kind
  if (e.id === 'counter' || ['касса', 'прилавок', 'меню'].includes(e.word.plain)) {
    if (['shop', 'market', 'bakery', 'cafe'].includes(kind)) {
      grocery(kind === 'cafe')
      speakWord(e.word.plain)
      return
    }
  }
  if (S.area === 'home' && actions[e.id]) return household(e)
  if (e === game.world.goal()) {
    if (e.id === 'plans' || e.id === 'verify') {
      const atArchive = e.id === 'plans'
      smallPanel(
        locationTitle(),
        '<div class="overline">' +
          bi('Теплосе́ть · Фонд 7', 'District heating · Collection 7') +
          '</div>' +
          (atArchive
            ? bi(
                'На чертеже́ есть но́мер насо́са. Запиши́те его́.',
                'Find the pump number on the plan. Write it down.',
              )
            : bi('Како́й насо́с был на чертеже́ из архи́ва?', 'Which pump appeared in the archive plan?')) +
          (atArchive
            ? btn('number:17', bi('Записа́ть', 'Record') + ' · Р-17', FileText, 'answer')
            : ['71', '12', '17'].map((v) => btn('number:' + v, 'Р-' + v, null, 'answer')).join('')) +
          '<div class="flow">' +
          wordChips(['насос', 'чертёж', 'архив', 'номер']) +
          '</div>',
        '',
        'object',
      )
      speakWord(e.word.plain)
      return
    }
    return storyAt(e)
  }
  wordPage(e.word, 'game', e)
}

function go(e = game.world.goal()) {
  if (e && S.area !== 'village' && !game.world.here().all.includes(e)) {
    e = game.world.here().items[rooms[S.area] ? 'exit' : 'tomskBus']
  }
  if (S.mode !== 'EXPLORE') explore()
  if (e) game.travel(e)
}
function dispatch(line) {
  const [cmd, arg] = line.split(':')
  if (loading || (busy && S.mode === 'EXPLORE' && !['mute', 'language'].includes(cmd))) return
  switch (cmd) {
    case 'bag':
      inventory()
      break
    case 'hold':
      if (putOn(S, arg)) {
        save()
        inventory(itemContext)
        speakWord(gear[arg][0])
      }
      break
    case 'apply':
      applyHeld(arg)
      break
    case 'hostLine':
      chatHost(selected, arg)
      break
    case 'jobs':
      errands()
      break
    case 'nearLesson':
      localLesson()
      break
    case 'findSound':
    case 'listenAgain':
      startListening()
      break
    case 'offer':
      chatHost(selected, 'offer')
      break
    case 'accept': {
      const job = deliveries.find((d) => d.id === arg && d.origin === S.area)
      if (
        job &&
        present(selected) &&
        job.person === selected.person &&
        availableJob(S, job) &&
        hostAt(job.to, S) &&
        !S.bag.done[arg] &&
        give(S.bag, arg)
      ) {
        selected.play('Idle')
        save()
        inventory()
        speakWord(gear[arg][0])
      }
      break
    }
    case 'deliver': {
      const npc = selected
      if (!present(npc) || !deliveries.some((d) => d.id === arg && canDeliver(S, d))) return unavailable()
      needItem(arg, () => chatHost(npc, 'thanks'))
      break
    }
    case 'waitHost': {
      const wait = nextShift(S.area, S)
      if (wait && !hostAt(S.area, S)) {
        waitFor(wait)
        locations()
      }
      break
    }
    case 'places':
      locations()
      break
    case 'walk':
      goHere(arg)
      break
    case 'ride':
      ride(arg)
      break
    case 'do':
      domesticAction(arg)
      break
    case 'recipes':
      recipes()
      break
    case 'recipe':
      startRecipe(arg)
      break
    case 'add':
      addIngredient(arg)
      break
    case 'hintFood':
      $('hintFood').innerHTML = bi(lex[askedWord])
      break
    case 'buy':
      if (!hostAt(S.area, S)) return locations()
      if (groceries(S, arg)) {
        learn(lex[arg].wordId, true)
        save()
        grocery()
        speakWord(arg)
      } else toast(bi('Не хвата́ет жето́нов.', 'You need more tokens.'))
      break
    case 'order':
      if (!hostAt(S.area, S)) return locations()
      if (S.money < 2) toast(bi('Не хвата́ет жето́нов.', 'You need more tokens.'))
      else {
        S.money -= 2
        S.life.full = Math.min(100, S.life.full + 33)
        S.life.energy = Math.min(100, S.life.energy + 12)
        tick(14)
        learn(lex[arg].wordId, true)
        explore()
        toast(bi('Прия́тного аппети́та!', 'Enjoy!'))
        speakWord(arg)
      }
      break
    case 'number':
      if (arg === '17') {
        learn(lex['насос'].wordId, true)
        storyAt(selected)
      } else toast(bi('Подска́зка · Р-17', 'Hint · Р-17'))
      break
    case 'language':
      english = !english
      document.body.classList.toggle('english', english)
      top()
      if ($('layer').hidden === false && view === 'title' && $('layer').querySelector('[data-cmd=language]'))
        help()
      break
    case 'mute':
      mute()
      top()
      break
    case 'title':
      save()
      displayTitle()
      break
    case 'start':
      launch(read() ? 'resume' : 'new')
      break
    case 'new':
      read() ? confirmAction('load:new') : launch('new')
      break
    case 'load':
      launch(arg)
      break
    case 'saves':
      slots()
      break
    case 'save':
      if (read(arg)) {
        confirmAction('write:' + arg)
        break
      }
    case 'write':
      save(arg)
      slots()
      break
    case 'close':
      close()
      break
    case 'menu':
      if (!busy) menu()
      break
    case 'help':
      help()
      break
    case 'book':
      if (!busy) notebook(arg)
      break
    case 'photo':
      view = 'photo'
      panel(
        '',
        headline(artName(arg)) +
          '<div class="scroll"><img class="plate" src="./art/' +
          arg +
          '.webp" alt=""></div>',
      )
      break
    case 'skip':
      game.finish()
      break
    case 'replay':
      replay = true
      game.cut(Number(arg))
      break
    case 'stop':
      game.cancel()
      break
    case 'interact':
      if (near && !busy) go(near)
      break
    case 'go':
      if (!busy) go()
      break
    case 'find':
      findPerson(arg)
      break
    case 'local':
      go(
        game.world.all.find(
          (e) => e.zone === arg && ['sort', 'water', 'sweep', 'repair'].includes(e.type) && !S.done[e.id],
        ) || game.world.items[arg + '-box'],
      )
      break
    case 'reply':
      respond(Number(arg))
      break
    case 'locked': {
      const g = talk.node.choices[arg].gate
      if (g.flag && !S.flags[g.flag])
        toast(bi('Мы не замеря́ли температу́ру воды́.', 'We didn’t take a water temperature reading.'))
      else if (g.zone && S.clean[g.zone] < g.atLeast)
        toast(bi('Блокно́т → Дела́ → О́зеро', 'Notebook → Chores → Lake'))
      else
        toast(
          bi('Снача́ла повтори́те слова́ или помоги́те сосе́дям.', 'Practice more words or finish chores first.'),
        )
      break
    }
    case 'next':
      next()
      break
    case 'hear': {
      const w = lex[arg]
      learn(arg)
      speak(w)
      toast(w.ru + ' · ' + w.en)
      break
    }
    case 'sayChoice':
      speak(talk.node.choices[arg].text, 1, 'aleksei')
      break
    case 'slowLine':
    case 'sayLine':
      speak(talk.line, cmd === 'slowLine' ? 0.75 : 1, talk.id)
      break
    case 'say':
    case 'slow':
      speak(actionWord, cmd === 'slow' ? 0.75 : 1)
      break
    case 'form':
      speak(form(actionWord, arg))
      break
    case 'wait':
      waitFor(arg)
      break
    case 'chore':
      doChore(arg)
      break
    case 'lesson':
      if (!busy) lesson(currentDistrict())
      break
    case 'topic':
      lesson(lessonZone, arg)
      break
    case 'open':
      wordPage(lex[arg], 'book')
      break
    case 'look':
      wordPage(lex[arg], 'lesson')
      break
    case 'quiz':
      quiz(lex[arg])
      break
    case 'check':
      check(arg)
      break
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cmd]')
  if (b) dispatch(b.dataset.cmd)
  else if (e.target === $('layer')) close()
})
document.addEventListener('keydown', (e) => {
  if (view === 'map' && e.target.closest?.('.marker') && ['Space', 'Enter'].includes(e.code)) {
    e.preventDefault()
    dispatch(e.target.closest('.marker').dataset.cmd)
    return
  }
  if (e.repeat || loading || (e.target.tagName === 'INPUT' && e.code !== 'Escape')) return
  if (e.code === 'Escape') {
    e.preventDefault()
    close()
    return
  }
  if (S.mode === 'EXPLORE') {
    if (e.code === 'KeyE' && !busy && near) go(near)
    if (e.code === 'KeyB' && !busy) notebook()
    if (e.code === 'KeyI' && !busy) inventory()
    if (e.code === 'KeyM' && !busy) locations()
    if (e.code === 'KeyG' && !busy) go()
  } else if (S.mode === 'FILM' && ['Space', 'Enter'].includes(e.code)) game.finish()
  else if (S.mode === 'DIALOGUE' && e.code === 'Enter' && document.activeElement.tagName !== 'BUTTON')
    $('layer').querySelector('[data-cmd=next]')?.click()
})
const pad = $('pad')
function stickMove(e) {
  if (!stick) return
  const r = pad.getBoundingClientRect(),
    x = e.clientX - r.x - r.width * 0.5,
    y = e.clientY - r.y - r.height * 0.5,
    s = Math.max(34, Math.hypot(x, y))
  game.axes.x = x / s
  game.axes.y = -y / s
  pad.firstChild.style.transform = 'translate(' + (x / s) * 33 + 'px,' + (y / s) * 33 + 'px)'
}
pad.onpointerdown = (e) => {
  stick = true
  pad.setPointerCapture(e.pointerId)
  stickMove(e)
}
pad.onpointermove = stickMove
pad.onlostpointercapture = () => {
  game.axes.x = game.axes.y = 0
  stick = false
  pad.firstChild.style.transform = ''
}
on('gifts', (items) => toast(icon(Backpack) + ' ' + items.map(itemName).join(' · ')))
on('render', hud)
on('use', use)
on('hear', (w) => {
  learn(w.wordId)
  speak(w)
})
on('inspect', (e) => wordPage(e.word, 'game', e))
on('unavailable', unavailable)
on('blocked', () => toast(bi('Подойди́те бли́же', 'Try moving closer')))
on('cinema', filmUI)
on('filmTime', (t) => {
  const i = $('film').querySelector('i')
  if (i) i.style.width = t * 10 + '%'
})
on('chapter', () => game.cut(S.chapter))
on('finale', () => game.cut(7))
on('endFilm', (i) => {
  if (replay) {
    replay = false
    notebook()
  } else if (i === 8 && step()?.key === 'q6_1') storyAt(selected)
  else if (i === 7) ending()
  else explore()
})
on('morning', () => save('morning'))
on('storeError', () => toast(bi('Не удало́сь сохрани́ть игру́', 'Could not save locally')))
addEventListener('pagehide', () => {
  if (S.mode !== 'TITLE' && game) save()
})
displayTitle()
flakes()
setTimeout(() => {
  if (view === 'title' && !loading) titleButtons()
}, 700)
