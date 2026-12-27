import './style.css'
import {
  Play,
  BookOpen,
  Settings2,
  ChevronRight,
  MapPin,
  MousePointer2,
  Volume2,
  VolumeX,
  X,
  Notebook,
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
  syllabus,
  completeChore,
} from './narrative/story.js'
import { speak, start, stopVoice, mute, muted, foley } from './audio/mix.js'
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
const headline = (t, back = 'close') => '<header><h2>' + t + '</h2>' + ib(back, X, 'Закрыть / Close') + '</header>'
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
      (playing ? ib('book', BookOpen, 'Блокнот / Notebook · B') + ib('menu', Menu, 'Меню / Menu · Esc') : ''),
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
  Object.assign(S, data || fresh())
  loading = false
  game.reset()
  busy = false
  near = null
  view = 'play'
  if (!data) {
    save('morning')
    save()
    game.cut(0)
  } else explore()
}
function explore() {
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
        .map(([ic, r, e]) => '<div class="flex"><span class="gold">' + icon(ic) + '</span>' + bi(r, e) + '</div>')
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
const call = () => (step() ? bi(step().task) : bi('Свобо́дная прогу́лка', 'Free exploration'))
function hud({ nearest, goal, project, walking, acting, triangles }) {
  near = nearest
  busy = acting
  place = district(S.pos)
  html(
    'quest',
    progress() +
      btn(
        walking ? 'stop' : step() ? 'go' : 'book',
        walking ? bi('Останови́ться', 'Stop walking') : call(),
        walking ? Pause : Navigation,
      ),
  )
  const dark = S.time < 390 || S.time > 1090
  html(
    'status',
    '<i>' +
      icon(dark ? Moon : S.weather === 'snow' ? CloudSnow : S.weather === 'mist' ? CloudFog : Sun) +
      clock(S.time) +
      '</i><i>' +
      icon(Leaf) +
      S.clean[place] +
      '%</i><i>' +
      icon(Coins) +
      S.money +
      '</i>',
  )
  html(
    'controls',
    btn('lesson', describeLocation(place), MapPin) +
      btn('book', Object.keys(S.words).length + ' / 1050', BookOpen),
  )
  $('way').hidden = !goal || acting
  $('label').hidden = !near || near === goal || acting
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
      (off && always ? Math.min(158, innerHeight * 0.36) : Math.max(106, Math.min(innerHeight * 0.7, p.y))) + 'px'
  }
  if (goal && !acting)
    mark(
      'way',
      goal,
      btn(
        'go',
        (goal.name ? bi(goal.name) : goal.word ? bi(goal.word) : '') + ' · ' + Math.ceil(project(goal).d) + ' м',
        Star,
      ),
      true,
    )
  if (near && near !== goal && !acting) {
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
          bi(
            near.type === 'npc' ? 'Говори́ть' : near.type === 'wait' ? 'Отдохну́ть' : 'Осмотре́ть',
            near.type === 'npc' ? 'Talk' : near.type === 'wait' ? 'Rest' : 'Inspect',
          ),
      ),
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
            'В коро́бке лежа́ла кассе́та. На этике́тке одно́ сло́во, вы́веденное от руки́. «Серёже».',
            'Inside the box was a cassette. Someone had written just two words on the label. “For Seryozha.”',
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
    ? bi('В тепли́це у Ни́ны созре́ла пе́рвая клубни́ка.', 'Nina’s first strawberries have ripened in the greenhouse.')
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
function use(e) {
  if (!e || busy || S.mode !== 'EXPLORE') return
  selected = e
  if (e.type === 'npc') {
    if (!S.known.includes(e.id)) S.known.push(e.id)
    if (portrait(e.id)) collect(e.id)
    if (e.id === 'ivan' && (S.time < 420 || S.time >= 1140)) return waiting(true)
  }
  if (e.word) learn(e.word.wordId)
  if (e.art) collect(e.art)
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
    active = q && e === game.world.goal()
  if (e.type === 'npc' || (active && (e.type === 'site' || S.done[e.id] || e.type === 'wait'))) {
    const id = active ? q.speaker : e.id,
      tree = scripts[id]
    const greeting = S.time >= 1140 || S.time < 400 ? tree.night : S.weather === 'snow' ? tree.snow : null
    const node = active ? tree[q.key] : { line: greeting || tree.hello, choices: [] }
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
  const who = cast[id],
    isActor = selected.type === 'npc',
    image = key ? step()?.art : null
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
  const key = talk.key
  if (selected.type === 'npc') {
    selected.play('Idle')
    if (!S.flags['met_' + talk.id + '_' + S.day] || key)
      S.bonds[talk.id] = Math.min(5, (S.bonds[talk.id] || 0) + 1)
    S.flags['met_' + talk.id + '_' + S.day] = true
  }
  explore()
  if (key && advance(key, talk.choice) && key === 'q6_0') game.cut(8)
}
function waiting(shop = false) {
  view = 'rest'
  setMode('NOTEBOOK')
  panel(
    '',
    headline(shop ? bi('Ла́вка закры́та', 'Shop closed') : bi('На скаме́йке', 'On the bench')) +
      '<div class="scroll stack"><div class="mount">' +
      photo(shop ? '04' : '06') +
      '<h3>' +
      clock(S.time) +
      '</h3></div>' +
      (shop ? bi('Ива́н рабо́тает с 07:00 до 19:00.', 'Ivan works from 07:00 to 19:00.') : '') +
      btn('wait:60', bi('Подожда́ть час', 'Wait one hour'), Timer, 'answer') +
      btn('wait:240', bi('Подожда́ть четы́ре часа́', 'Wait four hours'), Timer, 'answer') +
      btn('wait:morning', bi('До у́тра · 08:00', 'Until morning · 08:00'), Sun, 'answer') +
      '</div>',
    true,
  )
}
function waitFor(value) {
  explore()
  const advance = value === 'morning' ? (1440 + 480 - S.time) % 1440 || 1440 : Number(value)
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
    '<div class="flex">' + ib('say', Volume2, 'Слушать / Listen') + btn('slow', '0.75×', null, 'chip') + '</div>'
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
    $('feedback').innerHTML = '<span class="wrong">' + bi('Попро́буй ещё раз.', 'Try again.') + '</span> ' + bi(w)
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
        ' · +3 ' +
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
      (obj?.art ? '<div class="mount">' + photo(obj.art) + '</div>' : '') +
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
  'Arrival|Street|Square|Park|Sorting|Tools|By the water|Forest edge|Places|Introductions|New friends|Family|Helping|Market stall|Tea time|Materials|Color and size|Trail|Conversation|Together|Old house|Study|Library|Garden|Time|Calendar|Directions|Search|Weather|Mystery|Computing center|Energy|Hands-on work|Water circuit|Numbers|Measurements|Comparisons|Controls|Power sources|Steps|Village in trouble|Breakdown|Pollution|Recycling|Neighbours|Debate|Resistance|Night shift|Urgent news|Repair|Underground|Laboratory|Evidence|Conspiracy|Return|Promise|Witnesses|Describing people|Landmarks|Theories|The vote|Teamwork|Artificial intelligence|Conservation|District heating|Living forest|Balance|Spring|Cause and effect|Festival'.split(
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
        btn('topic:' + t, bi(t, topicsEn[allTopics.indexOf(t)]), null, 'topic ' + (topic === t ? 'selected' : '')),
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
  const list = words.filter((w) => S.words[w.wordId] && (w.plain.includes(q) || w.en.toLowerCase().includes(q)))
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
    if (S.flags.q2_1_1)
      content +=
        '<div class="entry">' + icon(CloudSnow) + bi('Вода́ в о́зере · +8 °C', 'Lake water · +8 °C') + '</div>'
    if (S.flags.q6_0) content += btn('replay:8', bi('Архи́в Никола́я', 'Nikolai’s archive'), Play, 'answer')
    if (S.ended) content += btn('replay:7', bi('Эпило́г', 'Epilogue'), Play, 'answer')
  } else if (tab === 'words') {
    content =
      '<div class="row"><h3>' +
      Object.keys(S.words).length +
      ' / 1050</h3>' +
      btn('lesson', bi('Слова́ ря́дом', 'Local words'), Headphones, 'secondary') +
      '</div><input type="search" id="search" placeholder="Поиск · Search"><div id="wordList" class="stack"></div>'
  } else if (tab === 'people') {
    content =
      S.known
        .map((id) => {
          const a = cast[id]
          return (
            '<div class="entry">' +
            (portrait(id) ? photo(id) : icon(Users)) +
            '<div class="fill"><h3>' +
            bi(a.name) +
            '</h3>' +
            mutedText(bi(a.role)) +
            '<br>' +
            a.route
              .map((s) => '<small>' + clock(s.time) + ' ' + describeLocation(s.zoneId) + '</small>')
              .join(' · ') +
            '</div>' +
            ib('find:' + id, Navigation, 'Найти / Find') +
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
function go(e = game.world.goal()) {
  if (S.mode !== 'EXPLORE') explore()
  if (e) game.travel(e)
}
function dispatch(line) {
  const [cmd, arg] = line.split(':')
  if (loading || (busy && S.mode === 'EXPLORE' && !['mute', 'language'].includes(cmd))) return
  switch (cmd) {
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
      use(near)
      break
    case 'go':
      if (!busy) go()
      break
    case 'find':
      go(game.world.items[arg])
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
        toast(bi('Снача́ла повтори́те слова́ или помоги́те сосе́дям.', 'Practice more words or finish chores first.'))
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
      if (!busy) lesson(district(S.pos))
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
  if (e.repeat || e.target.tagName === 'INPUT' || loading) return
  if (e.code === 'Escape') {
    e.preventDefault()
    close()
    return
  }
  if (S.mode === 'EXPLORE') {
    if (e.code === 'KeyE') use(near)
    if (e.code === 'KeyB' && !busy) notebook()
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
on('render', hud)
on('use', use)
on('hear', (w) => {
  learn(w.wordId)
  speak(w)
})
on('inspect', (e) => wordPage(e.word, 'game', e))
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
  } else if (i === 7) ending()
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
