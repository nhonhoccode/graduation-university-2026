import { h } from '../ui/dom.js'

const BEST_KEY = 'duan-lat-cap-best-v1'
const SYMBOLS = [
  { id: 'star', mark: '✦', name: 'ngôi sao' },
  { id: 'heart', mark: '♥', name: 'trái tim' },
  { id: 'sun', mark: '☀', name: 'mặt trời' },
  { id: 'music', mark: '♫', name: 'nốt nhạc' },
  { id: 'diamond', mark: '◆', name: 'kim cương' },
  { id: 'moon', mark: '☾', name: 'trăng khuyết' },
]
const PAIR_COUNT = SYMBOLS.length
const MISMATCH_MS = 760
const MATCH_MS = 300
let instanceNumber = 0

function readBest() {
  try {
    const best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null')
    if (Number.isInteger(best?.turns) && best.turns >= PAIR_COUNT &&
        Number.isInteger(best?.seconds) && best.seconds >= 0) return best
  } catch { /* Bộ nhớ trình duyệt có thể bị chặn. */ }
  return null
}

function saveBest(best) {
  try { localStorage.setItem(BEST_KEY, JSON.stringify(best)) } catch { /* Vẫn chơi được khi không lưu được. */ }
}

function shuffledDeck() {
  const deck = [...SYMBOLS, ...SYMBOLS]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const saved = deck[i]
    deck[i] = deck[j]
    deck[j] = saved
  }
  return deck
}

function bestLabel(best) {
  return best ? `${best.turns} lượt · ${best.seconds} giây` : 'Chưa có'
}

export function createMemoryGame() {
  const id = ++instanceNumber
  const best = readBest()
  const pairsValue = h('output', { class: 'memory-game-stat-value' }, `0/${PAIR_COUNT}`)
  const turnsValue = h('output', { class: 'memory-game-stat-value' }, '0')
  const timeValue = h('output', { class: 'memory-game-stat-value' }, '0s')
  const bestValue = h('span', { class: 'memory-game-best-value' }, bestLabel(best))
  const status = h('p', { class: 'memory-game-status', role: 'status', 'aria-live': 'polite' },
    'Sẵn sàng? Lật hai thẻ để tìm một cặp giống nhau.')
  const result = h('div', { class: 'memory-game-result', hidden: true, role: 'status' })
  const control = h('button', { class: 'memory-game-control', type: 'button' }, 'Bắt đầu lật thẻ')
  const replay = h('button', { class: 'memory-game-replay', type: 'button', hidden: true }, 'Xáo bài mới')
  const progress = Array.from({ length: PAIR_COUNT }, () => h('span', { class: 'memory-game-progress-piece', 'aria-hidden': 'true' }))
  const cards = Array.from({ length: PAIR_COUNT * 2 }, (_, index) => {
    const glyph = h('span', { class: 'memory-game-glyph' })
    const name = h('span', { class: 'memory-game-symbol-name' })
    const card = h('button', {
      class: 'memory-game-card', type: 'button', disabled: false,
      'aria-label': `Thẻ ${index + 1}, đang úp`,
    }, h('span', { class: 'memory-game-card-inner', 'aria-hidden': 'true' },
      h('span', { class: 'memory-game-face memory-game-face-back' },
        h('span', { class: 'memory-game-card-emblem' }, '?')),
      h('span', { class: 'memory-game-face memory-game-face-front' }, glyph, name)))
    card.addEventListener('click', event => flip(index,event.detail===0))
    return card
  })

  const element = h('section', { class: 'memory-game', 'aria-labelledby': `memory-game-title-${id}` },
    h('header', { class: 'memory-game-header' },
      h('div', { class: 'memory-game-heading' },
        h('span', { class: 'memory-game-eyebrow' }, 'TRÒ CHƠI TẬP TRUNG / 6 CẶP'),
        h('h2', { id: `memory-game-title-${id}` }, 'Lật trúng cặp'),
        h('p', null, 'Nhớ vị trí, tìm đúng đôi. Càng ít lượt càng giỏi!')),
      h('span', { class: 'memory-game-header-mark', 'aria-hidden': 'true' }, '✦')),
    h('div', { class: 'memory-game-body' },
      h('div', { class: 'memory-game-meta' },
        h('div', { class: 'memory-game-best' }, h('span', null, 'KỶ LỤC'), bestValue),
        h('p', { class: 'memory-game-hint' }, 'Chạm một thẻ để bắt đầu · Phím mũi tên để chọn thẻ.')),
      h('div', { class: 'memory-game-console' },
        h('div', { class: 'memory-game-stats' },
          h('div', { class: 'memory-game-stat' }, h('span', null, 'ĐÃ GHÉP'), pairsValue),
          h('div', { class: 'memory-game-stat' }, h('span', null, 'LƯỢT LẬT'), turnsValue),
          h('div', { class: 'memory-game-stat' }, h('span', null, 'THỜI GIAN'), timeValue)),
        h('div', { class: 'memory-game-progress', role: 'img', 'aria-label': 'Đã ghép 0 trên 6 cặp' }, ...progress),
        h('div', { class: 'memory-game-actions' }, control, replay),
        h('div', { class: 'memory-game-board', role: 'group', 'aria-label': 'Mười hai thẻ lật tìm cặp' }, ...cards),
        status,
        result)))

  let deck=shuffledDeck(),phase='idle',resumePhase='running',matched=new Set(),flipped=[],locked=false,turns=0
  let elapsedBefore=0,startedAt=0,clockId=0,currentBest=best,dialog=null,pending=null,lastSecond=-1,keyboardPick=false
  const board=element.querySelector('.memory-game-board')
  function elapsedMs(){return elapsedBefore+(phase==='running'?Math.max(0,performance.now()-startedAt):0)}
  function elapsedSeconds(){return Math.floor(elapsedMs()/1000)}
  function updateTime(){const second=elapsedSeconds();if(second!==lastSecond){lastSecond=second;timeValue.textContent=`${second}s`}}
  function updateStats(){
    const found=matched.size/2;pairsValue.textContent=`${found}/${PAIR_COUNT}`;turnsValue.textContent=String(turns);updateTime()
    progress.forEach((piece,index)=>piece.classList.toggle('is-filled',index<found))
    element.querySelector('.memory-game-progress').setAttribute('aria-label',`Đã ghép ${found} trên ${PAIR_COUNT} cặp`)
  }
  function updateCards(){
    element.classList.toggle('is-paused',phase==='paused');element.classList.toggle('is-shuffling',phase==='shuffling')
    control.disabled=phase==='shuffling';replay.disabled=phase==='shuffling'
    cards.forEach((card,index)=>{
      const found=matched.has(index),revealed=flipped.includes(index)||found
      card.classList.toggle('is-revealed',revealed);card.classList.toggle('is-matched',found)
      card.disabled=['paused','shuffling','won'].includes(phase)
      card.tabIndex=found?-1:0
      card.setAttribute('aria-disabled',String(card.disabled||revealed||locked));card.setAttribute('aria-pressed',String(revealed))
      card.setAttribute('aria-label',found?`Thẻ ${index+1}, ${deck[index].name}, đã ghép`:revealed?`Thẻ ${index+1}, ${deck[index].name}, đang mở`:`Thẻ ${index+1}, đang úp`)
    })
  }
  function assignDeck(){
    deck=shuffledDeck()
    cards.forEach((card,index)=>{card.dataset.symbol=deck[index].id;card.querySelector('.memory-game-glyph').textContent=deck[index].mark;card.querySelector('.memory-game-symbol-name').textContent=deck[index].name})
  }
  function stopClock(){if(clockId)clearInterval(clockId);clockId=0;if(phase==='running')elapsedBefore+=Math.max(0,performance.now()-startedAt);startedAt=0}
  function startClock(){startedAt=performance.now();clockId=setInterval(updateTime,250)}
  function clearPending(){if(pending?.id)clearTimeout(pending.id);pending=null}
  function schedule(kind,wait){pending={kind,remaining:wait,due:performance.now()+wait,id:setTimeout(()=>settle(kind),wait)}}
  function settle(kind){
    pending=null
    if(kind==='restart'){beginRound();return}
    if(phase!=='running')return
    if(kind==='match'){
      const [first,second]=flipped;matched.add(first);matched.add(second);flipped=[];locked=false;updateCards();updateStats()
      if(matched.size===cards.length){finish();return}
      status.textContent=`Trúng cặp ${deck[first].name}! Còn ${PAIR_COUNT-matched.size/2} cặp nữa.`
      if(keyboardPick){for(let step=1;step<=cards.length;step++){const next=(second+step)%cards.length;if(!matched.has(next)){cards[next].focus({preventScroll:true});break}}}
    }else{flipped=[];locked=false;updateCards();status.textContent='Hai thẻ đã úp lại. Thử tiếp nào!'}
  }
  function finish(){
    stopClock();clearPending();phase='won'
    const seconds=elapsedSeconds(),newBest=!currentBest||turns<currentBest.turns||(turns===currentBest.turns&&seconds<currentBest.seconds)
    if(newBest){currentBest={turns,seconds};bestValue.textContent=bestLabel(currentBest);saveBest(currentBest)}
    updateCards();updateStats();control.textContent='Chơi lại';replay.hidden=true;status.textContent='Ghép đủ sáu cặp rồi!';result.hidden=false
    result.textContent=`${turns===PAIR_COUNT?'Hoàn hảo! ':'Hay quá! '}Bạn ghép đủ ${PAIR_COUNT} cặp trong ${turns} lượt và ${seconds} giây.${newBest?' Kỷ lục mới!':''}`
  }
  function flip(index,keyboard=false){
    if(phase==='idle')start()
    if(phase!=='running'||locked||matched.has(index)||flipped.includes(index))return
    flipped.push(index);updateCards()
    if(flipped.length===1){status.textContent='Đã mở một thẻ. Chọn thêm thẻ thứ hai!';return}
    turns++;keyboardPick=keyboard;locked=true;updateCards();updateStats()
    const same=deck[flipped[0]].id===deck[flipped[1]].id
    status.textContent=same?'Đúng rồi, hai thẻ giống nhau!':'Nhìn kỹ vị trí hai thẻ nhé…'
    schedule(same?'match':'mismatch',same?MATCH_MS:MISMATCH_MS)
  }
  function bindDialog(){const closest=element.closest('dialog');if(closest&&closest!==dialog){dialog=closest;dialog.addEventListener('close',()=>pause('hidden'))}}
  function beginRound(){
    assignDeck();phase=document.hidden?'paused':'running';resumePhase='running';elapsedBefore=0;lastSecond=-1
    if(phase==='running')startClock()
    updateCards();updateStats();control.textContent=phase==='running'?'Tạm dừng':'Tiếp tục';replay.hidden=false
    status.textContent='Chọn hai thẻ để tìm cặp giống nhau.'
  }
  function start(){
    if(document.hidden||phase==='shuffling')return
    bindDialog();stopClock();clearPending()
    const hasOpen=matched.size>0||flipped.length>0
    matched=new Set();flipped=[];locked=false;turns=0;elapsedBefore=0;lastSecond=-1;result.hidden=true
    if(hasOpen){phase='shuffling';control.textContent='Đang xáo bài…';updateCards();updateStats();schedule('restart',280)}
    else beginRound()
  }
  function pause(reason='manual'){
    if(!['running','shuffling'].includes(phase))return
    stopClock();resumePhase=phase
    if(pending){pending.remaining=Math.max(0,pending.due-performance.now());clearTimeout(pending.id);pending.id=0}
    phase='paused';updateCards();updateStats();control.textContent='Tiếp tục'
    status.textContent=reason==='manual'?'Đã tạm dừng. Bấm Tiếp tục khi sẵn sàng.':'Đã giữ ván chơi. Bấm Tiếp tục khi quay lại.'
  }
  function resume(){
    if(phase!=='paused'||document.hidden)return
    bindDialog();phase=resumePhase
    if(phase==='running')startClock()
    if(pending){const {kind,remaining}=pending;schedule(kind,remaining)}
    updateCards();control.textContent=phase==='shuffling'?'Đang xáo bài…':'Tạm dừng';status.textContent='Tiếp tục tìm cặp nào!'
  }
  board.addEventListener('keydown',event=>{
    const index=cards.indexOf(document.activeElement),offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[event.key]
    if(index<0||!offset||phase!=='running')return
    event.preventDefault()
    for(let next=index+offset;next>=0&&next<cards.length;next+=offset){if(!matched.has(next)){cards[next].focus({preventScroll:true});break}}
  })
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(items=>{if(items.every(item=>!item.isIntersecting))pause('hidden')},{threshold:.06});observer.observe(element)}

  control.addEventListener('click', () => {
    if (phase === 'running') pause()
    else if (phase === 'paused') resume()
    else start()
  })
  replay.addEventListener('click', start)
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause('hidden') })

  assignDeck()
  updateCards()
  updateStats()

  return { element, pause }
}
