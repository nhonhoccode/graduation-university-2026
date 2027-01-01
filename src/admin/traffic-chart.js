const NS = 'http://www.w3.org/2000/svg'
const svgNode = (tag, attributes, parent, text) => {
  const node = document.createElementNS(NS, tag)
  for (const [key, value] of Object.entries(attributes || {})) node.setAttribute(key, value)
  if (text !== undefined) node.textContent = text
  parent?.append(node)
  return node
}
const dayLabel = day => `${day.slice(8,10)}/${day.slice(5,7)}`

// SVG stays at the measured CSS width, so 12px axis labels stay readable on
// phones. All points come from D1; empty days remain zero.
export function createTrafficChart(container, output) {
  let points = [], selected = -1, signature = ''
  function draw() {
    container.replaceChildren()
    if (!points.length) return
    const width = Math.max(260, container.clientWidth || 600), height = width < 500 ? 190 : 230
    const left = 34, right = width-12, top = 14, bottom = height-28
    const maximum = Math.max(0, ...points.flatMap(point => [point.entries, point.exits]))
    const rawStep = Math.max(1, maximum / 4), magnitude = 10 ** Math.floor(Math.log10(rawStep))
    const step = [1,2,5,10].map(value => value*magnitude).find(value => value >= rawStep) || magnitude*10
    const upper = Math.max(1, Math.ceil(maximum/step)*step)
    const x = index => left + index*(right-left)/Math.max(1,points.length-1)
    const y = value => bottom - value/upper*(bottom-top)
    const chart = svgNode('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', height, role: 'group', 'aria-label': 'Lượt vào và lượt rời trang theo ngày, giờ Việt Nam' }, container)
    const grid = svgNode('g', { class: 'traffic-grid' }, chart)
    for (let value = 0; value <= upper; value += step) {
      svgNode('line', { x1: left, x2: right, y1: y(value), y2: y(value) }, grid)
      svgNode('text', { x: left-8, y: y(value)+4, 'text-anchor': 'end' }, grid, String(value))
    }
    const labelStep = Math.max(1, Math.ceil((points.length-1)/Math.max(2,Math.floor((right-left)/70))))
    for (let index = 0; index < points.length; index += labelStep) {
      svgNode('text', { x: x(index), y: height-6, 'text-anchor': index === 0 ? 'start' : index === points.length-1 ? 'end' : 'middle', class: 'traffic-axis' }, chart, dayLabel(points[index].day))
    }
    for (const field of ['entries','exits']) svgNode('polyline', {
      points: points.map((point,index) => `${x(index)},${y(point[field])}`).join(' '),
      class: `traffic-series traffic-${field}`, fill: 'none', 'vector-effect': 'non-scaling-stroke',
    }, chart)
    const cursor = svgNode('line', { y1: top, y2: bottom, class: 'traffic-cursor' }, chart)
    const dots = ['entries','exits'].map(field => svgNode('circle', { r: 4, class: `traffic-dot traffic-${field}` }, chart))
    const targets = []
    const choose = index => {
      selected = index
      cursor.setAttribute('x1', x(index)); cursor.setAttribute('x2', x(index))
      dots.forEach((dot, n) => { dot.setAttribute('cx', x(index)); dot.setAttribute('cy', y(points[index][n ? 'exits' : 'entries'])) })
      for (let n=0;n<targets.length;n++) targets[n].setAttribute('tabindex', n === index ? '0' : '-1')
      output.textContent = `${dayLabel(points[index].day)} · ${points[index].entries} lượt vào · ${points[index].exits} lượt rời`
    }
    points.forEach((point,index) => {
      const half = (right-left)/Math.max(1,points.length-1)/2
      const target = svgNode('rect', { x: Math.max(left,x(index)-half), y: top, width: index === 0 || index === points.length-1 ? half : half*2, height: bottom-top,
        fill: 'transparent', class: 'traffic-target', tabindex: '-1', role: 'button', 'aria-label': `${point.day}: ${point.entries} lượt vào, ${point.exits} lượt rời` }, chart)
      targets.push(target)
      target.addEventListener('pointerenter', () => choose(index))
      target.addEventListener('focus', () => choose(index))
      target.addEventListener('click', () => choose(index))
      target.addEventListener('keydown', event => {
        let next
        if (event.key === 'ArrowRight') next = Math.min(points.length-1,index+1)
        else if (event.key === 'ArrowLeft') next = Math.max(0,index-1)
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = points.length-1
        else if (event.key === 'Enter' || event.key === ' ') next = index
        if (next === undefined) return
        event.preventDefault(); choose(next); targets[next].focus()
      })
    })
    choose(selected >= 0 && selected < points.length ? selected : points.length-1)
  }
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(container)
  else addEventListener('resize', draw, { passive: true })
  return {
    render(data) { const next = JSON.stringify(data); if(next===signature)return;signature=next;points = data; selected = -1; draw() },
    clear() { points = []; selected = -1; signature='';container.replaceChildren(); output.textContent = '' },
  }
}
