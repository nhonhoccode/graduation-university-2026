import * as THREE from '../so3d/three.module.min.js'
import { site, zones, ending, daTotNghiep } from '../content/story.js'
import { fill } from '../content/fill.js'
import { h, setKids } from '../ui/dom.js'
import { gameFor, play, readPage, interlude } from '../so3d/games.js'
import { createGameHub } from '../so3d/game-hub.js'
import { mapContext } from './context.js'
import { fullName } from '../ui/guest.js'
import { invitationRsvp } from '../ui/invitation-rsvp.js'
import { lienHeSection } from '../ui/lien-he.js'
import { personalCardDownload } from '../ui/personal-card.js'
import { guestbookSection } from '../ui/guestbook.js'
import { closingLetter } from '../ui/closing-letter.js'

// Các điểm là vị trí kể chuyện trong mô hình, không phải địa chỉ ngoài thực tế.
const spots = [
  [0,21],[-7,22],[-21,24], [-20,10],[-14,18],[-4,18],
  [-21,-7],[-14,-11],[-5,-11], [2,-11],[13,-11],[20,-5],[15,16],[14,20],
]
const memories = zones.flatMap(zone=>zone.memories.map((memory,i)=>({...memory,zone,first:i===0})))
const STORAGE='iuh-map-journey-v1'
const sentences=value=>(value.match(/[^.!?…]+[.!?…]+[”"]?|[^.!?…]+$/g)||[]).map(x=>x.trim()).filter(Boolean)

export function createJourney(scene,people,reduced=false,{onReturn=null,onAttend=null,playArrivalRide=null,playYearChange=null}={}){
  const {guest,returnPath}=mapContext(),text=value=>fill(value,guest)
  const panel=document.querySelector('#journey-panel'), progress=document.querySelector('#journey-progress')
  const title=document.querySelector('#journey-title'),hint=document.querySelector('#journey-hint')
  const startButton=document.querySelector('#story-start'),go=document.querySelector('#journey-go')
  const pick=document.querySelector('#journey-pick'),invite=document.querySelector('#journey-invite')
  const reset=document.querySelector('#journey-reset')
  const ceremony=document.querySelector('#ceremony-form'),status=document.querySelector('#walk-status')
  const pageAction=document.querySelector('#page-action'),distance=document.querySelector('#journey-distance')
  const meter=document.querySelector('#journey-meter'),chapter=document.querySelector('#journey-chapter')
  const years=document.querySelector('#journey-years'),item=document.querySelector('#journey-item')
  const pageNumber=document.querySelector('#journey-page-number'),pageLead=document.querySelector('#journey-page-lead')
  const reward=document.querySelector('#memory-reward'),rewardTitle=document.querySelector('#memory-reward-title')
  const rewardNext=document.querySelector('#memory-reward-next'),rewardGo=document.querySelector('#memory-reward-go')
  const review=document.querySelector('#journey-review'),back=document.querySelector('#journey-back')
  let index=0,active=false,busy=false
  let lastNear=null,lastDistance=-1
  try{index=Math.max(0,Math.min(memories.length,Number.parseInt(sessionStorage.getItem(STORAGE),10)||0))}catch{}

  // One large, legible page marker is redrawn only when the next memory changes.
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=320
  const ctx=canvas.getContext('2d')
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace
  texture.minFilter=THREE.LinearFilter
  const marker=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true}))
  marker.scale.set(2.65,3.3,1);marker.visible=false;scene.add(marker)
  const halo=new THREE.Mesh(new THREE.RingGeometry(1.1,1.24,40),new THREE.MeshBasicMaterial({color:'#c36980',transparent:true,opacity:.76,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}))
  halo.rotation.x=-Math.PI/2;halo.visible=false;halo.raycast=()=>{};scene.add(halo)
  let drawnIndex=-1,rewardTimer=0
  const yearChips=zones.map(zone=>h('span',{class:'journey-year',title:`${zone.title} · ${zone.subtitle}`},`N${zone.year}`))
  years.append(...yearChips)
  function drawMarker(memory,number){
    if(drawnIndex===number)return
    drawnIndex=number
    ctx.clearRect(0,0,256,320)
    ctx.fillStyle='#172e4b';ctx.beginPath();ctx.roundRect(24,16,208,284,12);ctx.fill()
    ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.roundRect(18,10,208,284,12);ctx.fill()
    ctx.strokeStyle='#b7677a';ctx.lineWidth=5;ctx.strokeRect(33,25,178,254)
    ctx.fillStyle='#743c53';ctx.font='700 19px "Be Vietnam Pro"';ctx.fillText(`NĂM ${memory.zone.year}`,48,60)
    ctx.fillStyle='#172e4b';ctx.font='700 90px "Be Vietnam Pro"';ctx.fillText(String(number+1).padStart(2,'0'),44,160)
    ctx.fillStyle='#b7677a';ctx.fillRect(48,180,130,4)
    ctx.fillStyle='#34465d';ctx.font='600 17px "Be Vietnam Pro"'
    const words=memory.title.split(' '),lines=['']
    for(const word of words){const last=lines[lines.length-1],next=`${last} ${word}`.trim();if(ctx.measureText(next).width>148&&last)lines.push(word);else lines[lines.length-1]=next}
    lines.slice(0,2).forEach((line,i)=>ctx.fillText(line,48,214+i*25))
    ctx.fillStyle='#743c53';ctx.font='600 15px "Be Vietnam Pro"';ctx.fillText(`TRANG ${number+1} / ${memories.length}`,48,267)
    texture.needsUpdate=true
  }
  function hideReward(){clearTimeout(rewardTimer);reward.hidden=true}
  rewardGo.addEventListener('click',()=>{hideReward();navigate()})
  function showReward(next){
    rewardTitle.textContent=`Đã kẹp trang ${index} / ${memories.length}`
    rewardNext.textContent=next?`Tiếp theo: ${text(next.title)}`:'Bốn năm ký ức đã nằm trong sổ.'
    rewardGo.hidden=!next
    reward.hidden=false
    clearTimeout(rewardTimer);rewardTimer=setTimeout(()=>{reward.hidden=true},6000)
  }

  let invitationDialog=null,arcade=null
  function postProgress(){
    if(window.parent!==window)window.parent.postMessage({type:'iuh-journey-progress',index},location.origin)
  }
  function openInvitation(){
    if(!invitationDialog){
      arcade=createGameHub()
      const close=h('button',{class:'story-close',type:'button'},'Đóng thiệp')
      const attend=onAttend&&h('button',{class:'story-attend',type:'button'},'Vào hội trường E4')
      const guestbook=h('button',{class:'story-guestbook',type:'button'},'Lưu bút')
      const c=site.ceremony
      const returnLink=h('a',{class:'story-return',href:returnPath},'Mở cuốn sổ và lưu bút ↗')
      if(onReturn)returnLink.addEventListener('click',event=>{event.preventDefault();onReturn(true)})
      const xong=daTotNghiep()
      invitationDialog=h('dialog',{class:'story-invite','aria-labelledby':'story-invite-title'},
        h('div',{class:'story-invite-head'},close,guestbook,attend),
        h('div',{class:'story-invite-body'},
          h('h2',{id:'story-invite-title'},xong?ending.invite.headingSau:ending.invite.heading),
          guest.name&&h('h3',null,xong?fullName(guest):`Mời ${fullName(guest)}`),
          h('p',null,text(xong?ending.invite.bodySau:ending.invite.body)),
          guest.note&&h('p',null,text(guest.note)),
          guest.letter&&h('p',null,text(guest.letter)),
          h('p',{class:'story-invite-when'},xong?`Đã diễn ra · ${c.dateText}`:`${c.dateText} · ${c.time}`),
          h('p',null,`${c.place} · ${c.address}`),
          // Khai đúng cỡ public/thiep.jpg: thiếu thì phần dưới bị đẩy xuống khi ảnh về trên mạng chậm.
          h('img',{src:'/thiep.jpg',alt:`Thiệp mời tốt nghiệp của ${site.owner.name}`,width:1086,height:1448}),
          personalCardDownload(guest),
          xong?lienHeSection(guest):invitationRsvp(guest),
          arcade.element,
          returnLink),guestbookSection(guest))
      document.body.append(invitationDialog)
      close.addEventListener('click',()=>invitationDialog.close())
      attend?.addEventListener('click',()=>{invitationDialog.close();onAttend()})
      guestbook.addEventListener('click',()=>invitationDialog.querySelector('#so-luu-but').scrollIntoView({block:'start',behavior:reduced?'auto':'smooth'}))
      invitationDialog.addEventListener('close',()=>arcade.pause())
    }
    people.stop();invitationDialog.showModal()
  }
  function save(){try{sessionStorage.setItem(STORAGE,String(index))}catch{}postProgress()}
  // Trang đã kẹp phải mở lại được. Trước đây chỉ có "Đọc lại từ trang đầu", mà nút đó đưa index về 0
  // và ghi đè luôn tiến độ trong sessionStorage — muốn xem lại một trang cũ là mất sạch phần đã đi.
  // Mỗi trang đã kẹp là một con tem số trong lưới, bấm vào là mở lại trang đó. Trước dùng <select>,
  // nhưng danh sách bung ra của trình duyệt không chỉnh được kiểu và nhìn lạc hẳn khỏi bảng hành trình.
  let listedPages=-1
  function fillReview(){
    const kept=index
    review.hidden=kept===0
    if(kept===0){setKids(back);listedPages=-1;return}
    if(listedPages===kept)return
    listedPages=kept
    setKids(back,...memories.slice(0,kept).map((m,i)=>{
      const name=text(m.title)
      return h('button',{type:'button',class:'journey-stamp',title:`Trang ${i+1} · ${name}`,
        'aria-label':`Đọc lại trang ${i+1}: ${name}`,onclick:()=>reread(i)},
        h('span',{class:'journey-stamp-no'},String(i+1).padStart(2,'0')))
    }))
  }
  async function reread(i){
    if(busy||!Number.isInteger(i)||i<0||i>=index)return
    // sync() vô hiệu hoá mọi con tem, kể cả con tem đang giữ focus — theo chuẩn HTML thì focus rơi
    // về <body>, nên đóng trang đọc lại xong khách bàn phím mất chỗ trong bảng. Nhớ lại rồi trả về.
    const focused=document.activeElement
    hideReward()
    busy=true;people.stop();sync()
    try{
      const m=memories[i]
      const presentation={index:i+1,total:memories.length,chapter:`${m.zone.title} · ${m.zone.subtitle}`,item:m.item,preview:m.photo?`/media/${m.photo}`:null}
      // Đọc lại thì bỏ trò chơi và cảnh dẫn: khách chơi rồi, giờ chỉ muốn xem lại chữ với tấm hình.
      await readPage(`${m.zone.title} · ${m.zone.subtitle} · trang ${i+1}/${memories.length}`,
        text(m.title),text(m.text),text(m.caption),'Đóng trang',m.photo?`/media/${m.photo}`:null,presentation)
    }finally{
      busy=false;sync()
      if(focused?.isConnected)focused.focus({preventScroll:true})
    }
  }
  function sync(){
    const done=index>=memories.length
    panel.hidden=!active;startButton.hidden=active
    ceremony.hidden=active&&!done
    marker.visible=halo.visible=active&&!done
    pageAction.hidden=true;lastNear=null;lastDistance=-1
    if(!active){startButton.textContent=index?'Tiếp tục hành trình':'Bắt đầu hành trình 14 trang';return}
    progress.textContent=`${index} / ${memories.length} trang đã kẹp`
    meter.style.width=`${index/memories.length*100}%`
    const memory=memories[index]
    title.textContent=done?'Bốn năm đã nằm trong sổ':text(memory.title)
    chapter.textContent=done?'Hẹn gặp ở lễ tốt nghiệp':`${memory.zone.title} · ${memory.zone.subtitle}`
    pageNumber.textContent=done?'ĐÃ ĐỦ 14 TRANG':`TRANG ${String(index+1).padStart(2,'0')} / ${memories.length}`
    pageLead.textContent=done?'Cảm ơn bạn đã đi trọn hành trình.':text(memory.title)
    item.hidden=done;if(!done)item.src=memory.photo?`/media/${memory.photo}`:`/art/vat/${memory.item}.png`
    yearChips.forEach((chip,i)=>{chip.classList.toggle('is-active',!done&&i===memory.zone.year-1);chip.classList.toggle('is-complete',done||i<memory.zone.year-1);if(!done&&i===memory.zone.year-1)chip.setAttribute('aria-current','step');else chip.removeAttribute('aria-current')})
    distance.textContent=''
    go.hidden=done;pick.hidden=done;invite.hidden=!done
    reset.hidden=index===0
    fillReview()
    for(const stamp of back.children)stamp.disabled=busy
    if(!done){
      const [x,z]=spots[index],ground=people.floor(x,z)
      drawMarker(memory,index);marker.position.set(x,ground+3.65,z);halo.position.set(x,ground+.08,z)
    }
  }
  async function start(){
    active=true;people.stop();sync()
    if(index===0)status.textContent='Gió làm bay 14 trang ký ức. Nhặt tờ giấy gần bạn để bắt đầu; cứ thong thả ghé những góc sân trên đường đi.'
    sync()
  }
  function stop(){active=false;hideReward();people.stop();sync()}
  function update(now){
    if(!active||index>=memories.length)return
    const [x,z]=spots[index],d=Math.hypot(people.player.position.x-x,people.player.position.z-z),near=d<2.7
    if(near!==lastNear){
      lastNear=near;pick.disabled=busy||!near;pageAction.hidden=busy||!near
      hint.textContent=`Trang ${index+1} · ${text(memories[index].title)}`
    }
    const steps=Math.round(d)
    if(steps!==lastDistance){lastDistance=steps;distance.textContent=near?'Ở ngay đây':`${steps} bước`}
    marker.position.y=people.floor(x,z)+3.65+(reduced?0:Math.sin(now/700)*.2)
    if(!reduced){const pulse=1+Math.sin(now/550)*.08;halo.scale.setScalar(pulse)}
  }
  function navigate(){
    if(!active||busy||index>=memories.length)return
    const [x,z]=spots[index]
    const moved=people.goTo(x,z,()=>{status.textContent='Tờ giấy ở ngay đây. Chạm “Nhặt trang” hoặc nhấn E để đọc.'})
    status.textContent=moved?'Đã đánh dấu đường đi. Bạn có thể đổi hướng bất cứ lúc nào.':'Chưa tìm được lối tới trang này. Bạn thử đi gần hơn rồi chọn lại nhé.'
    return moved
  }
  go.addEventListener('click',navigate)
  async function collect(){
    if(!active||busy||index>=memories.length||pick.disabled)return
    hideReward()
    busy=true;people.stop();sync();pick.disabled=true
    let collected=null,next=null
    try{
      const m=memories[index],game=gameFor(m.id),label=`${m.zone.title} · ${m.zone.subtitle} · trang ${index+1}/${memories.length}`
      const parts=sentences(text(m.text)),cut=game?game.setup:0
      const intro=m.first?`${text(m.zone.intro)}\n\n`:''
      const presentation={index:index+1,total:memories.length,chapter:`${m.zone.title} · ${m.zone.subtitle}`,item:m.item,preview:m.photo?`/media/${m.photo}`:null}
      const gameLabels={'trang-1':'Chơi xếp vali','trang-2':'Đoán chuyện gì xảy ra','trang-4':'Đoán cuộc gặp','trang-5':'Đoán điểm chung','trang-6':'Thử tắt đèn','trang-7':'Gỡ điểm mô hình','trang-12':'Thử câu TOEIC'}
      // Trang 3 là "Ngày nhập học" — ba chở tới trường làm thủ tục. Chiếu lại cảnh đó trước khi đọc,
      // để chuyện trên trang và thứ khách vừa thấy là một. Máy yếu hoặc chế độ giảm chuyển động thì bỏ qua.
      if(m.id==='trang-3'&&playArrivalRide){
        await playArrivalRide({title:'Ngày nhập học',sub:'Ba chở mình trên chiếc xe mượn của chị họ, tới cổng làm thủ tục.'})
      }
      if(game){await readPage(label,text(m.title),intro+parts.slice(0,cut).join(' '),'',gameLabels[m.id]||'Chơi một chút',null,presentation);await play(game,guest)}
      await readPage(label,text(m.title),(game?'':intro)+parts.slice(cut).join(' '),text(m.caption),`Kẹp trang ${index+1} vào sổ`,m.photo?`/media/${m.photo}`:null,presentation)
      index++;save()
      collected=m;next=memories[index]||null
      if(next&&next.zone!==m.zone){
        // Sang năm mới: cho máy quay lượn một vòng và đổi ánh sáng trước, rồi mới hiện thẻ chương.
        // Thẻ chữ hiện ngay lập tức như bản cũ thì bốn năm trôi qua mà sân trường không đổi gì.
        if(playYearChange)await playYearChange({year:next.zone.year})
        await interlude(`${next.zone.title} · ${next.zone.subtitle}`,[text(m.zone.bridge),text(next.zone.intro)],'Đi tìm trang tiếp','/nv/om-so.webp')
      }
      if(index===memories.length)await closingLetter(guest,{label:'Mở thiệp mời'})
      sync()
      if(index===memories.length)openInvitation()
    }finally{busy=false;sync();if(collected&&next&&active)showReward(next)}
  }
  pick.addEventListener('click',collect)
  invite.addEventListener('click',openInvitation)
  reset.addEventListener('click',()=>{if(busy)return;hideReward();people.stop();index=0;save();status.textContent='Mình cùng bắt đầu lại từ trang đầu tiên nhé.';sync()})
  document.querySelector('#journey-leave').addEventListener('click',stop)
  sync()
  postProgress()
  return {start,stop,update,openInvitation,navigate,collect,
    pick(raycaster){return marker.visible&&raycaster.intersectObject(marker).length>0},
    get target(){if(!active||index>=memories.length)return null;return {x:spots[index][0],z:spots[index][1]}},
    get near(){return active&&!busy&&lastNear===true},
    get active(){return active},get busy(){return busy}}
}
