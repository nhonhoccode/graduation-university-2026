import { fill } from '../content/fill.js'
import { ending, site, zones } from '../content/story.js'
import { h, paragraphs } from './dom.js'
import { pageText, stuckPhoto } from './paper.js'

export function readingView({ guest }) {
  const f = (text) => fill(text, guest)
  const years = zones.map((zone) => {
    const id = `doc-nam-${zone.year}`
    return h('section', { id, class: 'doc-nam', 'aria-labelledby': `${id}-ten` },
      h('h2', { id: `${id}-ten`, class: 'tieu-trang' }, f(zone.title)),
      zone.subtitle && h('p', { class: 'chu-thich' }, f(zone.subtitle)),
      paragraphs(f(zone.intro)),
      zone.memories.map((memory) => {
        const caption = memory.caption && f(memory.caption)
        return h('article', { class: 'doc-trang' },
          stuckPhoto({ photo: memory.photo && f(memory.photo), caption, item: memory.item }),
          h('h3', { class: 'tieu-24' }, f(memory.title)),
          pageText({ photo: memory.photo, caption, body: paragraphs(f(memory.text)) }))
      }),
      zone.npcs.filter((npc) => npc.lines.length).map((npc) => h('div', { class: 'doc-npc' },
        h('h3', { class: 'tieu-24' }, f(npc.name)),
        npc.lines.map((line) => h('p', null, f(line))))),
      h('p', { class: 'doc-noi' }, f(zone.bridge)))
  })

  const jump = (year) => () => document.getElementById(`doc-nam-${year}`).scrollIntoView()
  const yearBtn = (zone) => h('button', { class: 'lien-ket doc-so', type: 'button', onclick: jump(zone.year), 'aria-label': `Năm ${zone.year}` }, String(zone.year))

  return h('section', { class: 'doc' },
    h('nav', { class: 'doc-thanh', 'aria-label': 'Các năm' },
      h('p', { class: 'doc-nav' },
        h('span', { class: 'doc-chu' }, 'Năm'),
        zones.map(yearBtn)),
      h('a', { class: 'nut nut-44 doc-thiep', href: '#thiep' }, 'Xem thiệp ngay')),
    h('div', { class: 'doc-cot' },
      h('h1', { class: 'tieu-de', tabindex: -1 }, f(site.intro.title)),
      site.intro.lines.map((line) => h('p', null, f(line))),
      years,
      h('section', { class: 'doc-cuoi' },
        ending.hallLines.map((line) => h('p', null, f(line))),
        h('a', { class: 'nut', href: '#thiep' }, 'Mở thiệp'))))
}
