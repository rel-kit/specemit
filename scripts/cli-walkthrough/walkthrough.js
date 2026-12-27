/*
 * The walkthrough timeline. Everything on screen is real material handed in by
 * data.js (written by render.ts): the interactive session of `specemit` from
 * apps/docs/app/components/landing/cli-session.ts, the 152 file lines of the
 * real run it was taken from, the output of a real `specemit preview`, and the
 * screenshots `bun run capture:cli-previews` just produced. One paused GSAP
 * timeline; typing is a stepped width tween, so any frame is a pure function
 * of time.
 */
const W = window.WALK
const tl = gsap.timeline({ paused: true })
const $ = (id) => document.getElementById(id)
const make = (tag, cls, text) => {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}

/** Reveal `node`'s text character by character (monospace, so `ch` is exact). */
const type = (node, at, seconds) => {
  const count = node.textContent.length
  tl.fromTo(
    node,
    { width: '0ch' },
    { width: count + 'ch', duration: seconds, ease: 'steps(' + count + ')' },
    at,
  )
}
const show = (node, at, seconds = 0.2) =>
  tl.fromTo(
    node,
    { autoAlpha: 0, y: 6 },
    { autoAlpha: 1, y: 0, duration: seconds, ease: 'power2.out' },
    at,
  )

/** One shell prompt line: `$ ` then the typed command. */
const prompt = (pane, command) => {
  const line = make('div', 'out')
  line.append(make('span', 'sh', '$ '))
  const typed = make('span', 'typed', command)
  line.append(typed)
  pane.append(line)
  return { line, typed }
}

// ── Scene 1: title ─────────────────────────────────────────────────────────
// Visible from the first frame (it is the thumbnail); the motion is a settle, not an entrance from nothing.
tl.fromTo(
  '#t-name',
  { y: 18, filter: 'blur(8px)' },
  { y: 0, filter: 'blur(0px)', duration: 0.7, ease: 'power3.out' },
  0,
)
tl.fromTo('#t-sub', { y: 12 }, { y: 0, duration: 0.6, ease: 'power2.out' }, 0.2)
tl.to('#s-title', { opacity: 0, duration: 0.4, ease: 'power1.in' }, 3.4)

// ── Scene 2a: `specemit` and its prompts ───────────────────────────────────
const gen = $('pane-gen')
const scroll = make('div', 'scroll')
gen.append(scroll)
tl.fromTo(
  '#term',
  { autoAlpha: 0, y: 24 },
  { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' },
  3.4,
)
const cmd = prompt(scroll, 'npx specemit')
type(cmd.typed, 4.0, 0.9)

const rows = []
const addRow = (cls, text, glyph) => {
  const row = make('div', 'row ' + cls)
  if (glyph) row.append(make('i', 'glyph ' + glyph))
  row.append(make('span', '', text))
  scroll.append(row)
  gsap.set(row, { autoAlpha: 0 })
  rows.push(row)
  return row
}
let c = 5.4
let noteAt = 0
for (const item of W.session) {
  if (item.kind === 'intro') {
    show(addRow('first strong', item.text, 'end'), c)
    c += 0.5
  } else if (item.kind === 'step') {
    show(addRow('', item.text, 'done'), c)
    if (item.answer) {
      const answer = addRow('answer', item.answer)
      const typed = answer.querySelector('span')
      typed.className = 'typed'
      show(answer, c + 0.45, 0.01)
      type(typed, c + 0.45, Math.min(0.7, 0.03 * item.answer.length))
      c += 1.15
    } else c += 0.8
  } else if (item.kind === 'note') {
    // The real note lists every file the run wrote; the box scrolls through all of them.
    const box = make('div', 'note')
    box.append(make('div', 'strong', 'Wrote ./specemit'))
    const files = make('div', 'files')
    files.setAttribute('data-layout-ignore', '')
    const list = make('div')
    for (const path of W.files) list.append(make('div', '', '+ ' + path))
    files.append(list)
    box.append(files)
    box.append(
      make('div', 'manifest', 'Manifest: specemit/specemit.manifest.json'),
    )
    scroll.append(box)
    gsap.set(box, { autoAlpha: 0 })
    const heading = addRow('', 'generate', 'done')
    scroll.insertBefore(heading, box)
    show(heading, c)
    show(box, c + 0.15, 0.3)
    tl.fromTo(
      list,
      { y: 0 },
      { y: -(W.files.length * 40 - 240), duration: 2.4, ease: 'power2.inOut' },
      c + 0.5,
    )
    noteAt = c
    c += 3.2
  } else if (item.kind === 'outro') {
    show(addRow('last strong', item.text, 'end'), c)
    c += 0.6
  }
}
// Keep the newest lines on screen: move the whole column up once the note is in.
const overflow = scroll.offsetHeight - gen.offsetHeight
if (overflow > 0)
  tl.to(
    scroll,
    { y: -(overflow + 12), duration: 0.6, ease: 'power2.inOut' },
    noteAt + 0.1,
  )
tl.to(gen, { autoAlpha: 0, duration: 0.3 }, 18.6)

// ── Scene 2b: `specemit preview` ───────────────────────────────────────────
const pv = $('pane-preview')
gsap.set(pv, { autoAlpha: 0 })
tl.set(pv, { autoAlpha: 1 }, 18.9)
const pcmd = prompt(pv, 'npx specemit preview')
type(pcmd.typed, 19.0, 1.1)
W.preview.forEach((text, index) => {
  const line = make('div', 'out' + (index === 0 ? '' : ' muted'), text)
  pv.append(line)
  gsap.set(line, { autoAlpha: 0 })
  show(line, 20.4 + index * 0.4)
})
tl.to('#s-term', { opacity: 0, duration: 0.4, ease: 'power1.in' }, 23.9)

// ── Scene 3: the six views ─────────────────────────────────────────────────
const stage = $('stage')
const side = $('side')
const url = $('url')
const start = 24.1
const hold = 2.0
tl.fromTo(
  '.browser',
  { autoAlpha: 0, y: 20 },
  { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' },
  23.5,
)
tl.fromTo('#side', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 23.7)
W.shots.forEach((shot, index) => {
  const image = make('img')
  image.src = shot.src
  image.alt = ''
  stage.append(image)
  const address = make('span', '', 'localhost:4400' + shot.route)
  address.style.cssText =
    'position:absolute;left:20px;right:20px;white-space:nowrap'
  url.style.position = 'relative'
  url.append(address)
  const item = make('div', 'item')
  item.append(make('b', '', shot.label), make('span', '', shot.theme))
  side.append(item)
  const at = start + index * hold
  gsap.set([image, address], { autoAlpha: 0 })
  tl.to([image, address], { autoAlpha: 1, duration: 0.3 }, at)
  tl.to(
    item,
    {
      color: '#f2f2f3',
      borderColor: '#2b2b30',
      backgroundColor: '#141416',
      duration: 0.25,
    },
    at,
  )
  tl.to(item.querySelector('span'), { color: '#6ee7a8', duration: 0.25 }, at)
  if (index < W.shots.length - 1) {
    tl.to([image, address], { autoAlpha: 0, duration: 0.3 }, at + hold)
    tl.to(
      item,
      {
        color: '#8b8b93',
        borderColor: 'rgba(0,0,0,0)',
        backgroundColor: 'rgba(0,0,0,0)',
        duration: 0.25,
      },
      at + hold,
    )
    tl.to(
      item.querySelector('span'),
      { color: '#8b8b93', duration: 0.25 },
      at + hold,
    )
  }
})
tl.to('#s-browser', { opacity: 0, duration: 0.4, ease: 'power1.in' }, 36.1)

// ── Scene 4: close ─────────────────────────────────────────────────────────
tl.fromTo(
  '#e-title',
  { autoAlpha: 0, y: 20 },
  { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' },
  36.4,
)
tl.fromTo(
  '#e-cmd',
  { autoAlpha: 0, y: 14 },
  { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' },
  36.9,
)

window.__timelines['main'] = tl
tl.seek(0)
