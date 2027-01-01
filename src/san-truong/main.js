import * as THREE from '../so3d/three.module.min.js'
import { createGarden } from './garden.js'
import { createCity } from './city.js'
import { createPeople } from './people.js'
import { createJourney } from './journey.js'
import { createHall } from './hall-e4.js'
import { mapContext } from './context.js'
import { optimizeStaticScene } from './static-batch.js'
import { createExploration } from './exploration.js'
import { createArrivalRide } from './arrival-ride.js'
import { createNavigation } from './navigation.js'
import { createNoel } from './noel.js'
import { createNhacNen } from './nhac-nen.js'
import { showCeremonyResult } from './ceremony-result.js'
import { site } from '../content/story.js'
import { showAtlasFlight } from './atlas-flight.js'
import { AUTO, askQuality, autoLadder, levelOf, pixelRatioFor, rememberQuality, savedQuality } from './quality.js'
import { startVisitTracking } from '../ui/visit-tracker.js'
import { createCeremonyAudio, createCeremonyAudioBridge } from '../ui/ceremony-audio.js'

async function bootstrap(){try {
  await Promise.all([400,600,700].map(weight=>document.fonts.load(`${weight} 16px "Be Vietnam Pro"`,'Đang đưa bạn đến hội trường E4')))
  start()
} catch (error) {
  console.error('Không thể mở bản đồ 3D', error)
  document.querySelector('#fallback').hidden = false
  if(new URLSearchParams(location.search).get('trong-so')==='1'&&window.parent!==window)window.parent.postMessage({type:'iuh-map-error'},location.origin)
}}
bootstrap()

function start() {
  const embedded=new URLSearchParams(location.search).get('trong-so')==='1'&&window.parent!==window
  const entry=new URLSearchParams(location.search).get('bat-dau')==='explore'?'explore':'ceremony'
  const {guest}=mapContext()
  if(!embedded)startVisitTracking(guest).screen('map')
  const sendToBook=(type,extra={})=>{if(embedded)window.parent.postMessage({type,...extra},location.origin)}
  const ceremonyAudio=embedded?createCeremonyAudioBridge(sendToBook):createCeremonyAudio()
  // Nhạc nền hộp nhạc. Trình duyệt chặn phát trước khi khách tương tác, nên chỉ mở sau cú chạm
  // đầu tiên — bắt ở `pointerdown` trên cả trang, một lần rồi thôi.
  const nhac=createNhacNen()
  const nhacButton=document.querySelector('#map-nhac')
  function veNhac(){
    nhacButton?.setAttribute('aria-pressed',String(nhac.dangBat))
    if(nhacButton){
      nhacButton.textContent=nhac.dangBat?'♪':'♪̸'
      nhacButton.setAttribute('aria-label',nhac.dangBat?'Tắt nhạc nền':'Bật nhạc nền')
    }
  }
  nhacButton?.addEventListener('click',()=>{nhac.datBat(!nhac.dangBat);veNhac()})
  // ĐỪNG đổi lại thành {once:true}. Trình duyệt từ chối phát nhạc ở cú tương tác đầu khá thường:
  // phím bổ trợ (Shift, Ctrl) không được tính là tương tác thật, và vài trình duyệt nhúng còn
  // khắt khe hơn. Gỡ người nghe ngay sau lần đầu nghĩa là hỏng một lần là mất nhạc cả phiên, mà
  // khách không hề biết để sửa. Giữ lại tới khi nhạc thật sự kêu; batDau() gọi lại nhiều lần vô hại.
  const moNhac=()=>{
    nhac.batDau()
    if(nhac.dangPhat||!nhac.dangBat){
      removeEventListener('pointerdown',moNhac)
      removeEventListener('keydown',moNhac)
    }
  }
  addEventListener('pointerdown',moNhac)
  addEventListener('keydown',moNhac)
  veNhac()
  const soundControl=document.querySelector('#ceremony-sound')
  const skipCeremony=document.querySelector('#ceremony-skip')
  soundControl.addEventListener('click',()=>ceremonyAudio.toggle())
  skipCeremony.addEventListener('click',()=>{if(ceremonyRunning){ceremonyAudio.stop();hall?.skip()}})
  ceremonyAudio.subscribe(({enabled,blocked})=>{
    soundControl.textContent=blocked&&enabled?'Bật âm thanh':`Âm thanh: ${enabled?'Bật':'Tắt'}`
    soundControl.setAttribute('aria-pressed',String(enabled&&!blocked))
  })
  const returnToBook=(openInvite=false)=>{
    if(entry==='ceremony'&&ceremonyWaiting&&!openInvite){openMemoryBook();return}
    sendToBook('iuh-return-to-book',{openInvite:openInvite||(entry==='ceremony'&&!ceremonyWaiting)})
  }
  const returnPath=mapContext().returnPath
  document.querySelector('.brand').href=returnPath
  document.querySelector('.back-link').href=returnPath
  if(embedded){
    document.body.classList.add('in-book')
    document.querySelector('.brand').textContent=entry==='ceremony'?'Ngày tốt nghiệp ở IUH':'Hành trình trong sổ'
    document.querySelector('.brand').setAttribute('aria-label',entry==='ceremony'?'Về thiệp mời':'Về cuốn sổ')
    if(entry==='ceremony')document.querySelector('.back-link').textContent='Về thiệp mời'
    document.querySelector('#walk-title').textContent='Một chiều ở IUH'
    document.querySelector('.journey-note').textContent='Những trang đã nhặt sẽ được kẹp lại vào sổ.'
    document.querySelectorAll('.brand,.back-link').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();returnToBook()}))
  }
  const canvas = document.querySelector('#map'), stage = canvas.parentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace // tỉ lệ điểm ảnh do applyQuality() đặt, xem quality.js
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02
  // Camera bay rất cao: mặt phẳng gần đủ lớn giúp tránh nhấp nháy các lớp đường ở xa.
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 2, 1800)
  scene.background=new THREE.Color('#e3eaf0')
  scene.add(new THREE.HemisphereLight('#fff5eb', '#557562', 1.45))
  const sun = new THREE.DirectionalLight('#fff0df', 2.35)
  sun.position.set(-45, 90, 45); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 220 })
  sun.shadow.bias = -.0003; scene.add(sun)
  const garden = createGarden(scene)
  const city = createCity(scene, garden.world); garden.particles.position.z = 6
  const qualityButton=document.querySelector('#map-quality')
  // Mức đồ hoạ: khách chọn thẳng độ phân giải thay vì chỉ có một nút bật/tắt "tiết kiệm máy".
  // economy giữ lại cho phần bóng đổ và đồng hồ fps bên dưới: mức 480p coi như chế độ nhẹ.
  let qualityId=savedQuality()??AUTO.id,economy=false,qualityFrames=0,qualityTime=0,lastQualityChange=performance.now()
  // Chế độ tự động đi xuống theo thang này, không bao giờ tự đi lên: nhảy qua nhảy lại giữa hai mức
  // còn khó chịu hơn là ở hẳn mức thấp.
  const AUTO_LADDER=autoLadder()
  let autoStep=0
  const qualityLevel=()=>(qualityId===AUTO.id?levelOf(AUTO_LADDER[autoStep]):levelOf(qualityId))
  // resetWatchdog = false khi chỉ đổi cỡ cửa sổ: xoay máy hay hiện bàn phím cũng gọi resize, mà mỗi
  // lần gọi lại đặt đồng hồ đo giật về 0 thì chế độ Tự động không bao giờ kịp đủ mẫu để hạ mức.
  // Khai trước applyQuality: lớp Noel dựng mãi phía dưới (cần `scene` và `city`), mà applyQuality
  // chạy ngay từ đây. Dùng `const` đặt dưới là lần gọi đầu vấp TDZ.
  let noel = null
  function applyQuality({resetWatchdog=true}={}){
    const level=qualityLevel(),height=stage.getBoundingClientRect().height
    renderer.setPixelRatio(pixelRatioFor(level,height))
    economy=!level.shadows
    renderer.shadowMap.enabled=level.shadows;renderer.shadowMap.needsUpdate=true
    // Xe cộ bật ở mọi mức: cảnh ngoài trời nghẽn ở khâu tô điểm ảnh chứ không phải số lượt vẽ,
    // nên mươi chiếc xe nhỏ không đổi được fps. Chỉ tắt khi khách bật giảm chuyển động.
    city?.setTraffic(!reduced)
    // Tuyết dày ăn vào khâu tô điểm ảnh, đúng chỗ máy yếu nghẽn — nên mức 480p thưa tuyết đi.
    noel?.setDensity(level.shadows ? 1 : .4)
    qualityButton.textContent=qualityId===AUTO.id?`Đồ hoạ: tự động · ${level.res}`:`Đồ hoạ: ${level.res}`
    qualityButton.title=`${level.name} — ${level.note} Bấm để đổi mức.`
    if(resetWatchdog){lastQualityChange=performance.now();qualityFrames=0;qualityTime=0}
  }
  function setQuality(id,{remember=true}={}){
    qualityId=id;autoStep=0;applyQuality()
    if(remember)rememberQuality(id)
  }
  applyQuality()
  qualityButton.addEventListener('click',async()=>{
    const picked=await askQuality({current:qualityId})
    setQuality(picked)
  })
  optimizeStaticScene(scene,{garden:garden.world,city:city.city})
  // Lớp Noel dựng SAU optimizeStaticScene: hàm đó gộp hình tĩnh lại, chen vào trước thì nhóm Noel
  // bị gộp theo và mất khả năng bật/tắt bằng `visible`.
  noel = createNoel(scene, { reduced })
  // Nhà phố trang trí sau: city.js phải tải xong mẫu mới biết chiều cao mái thật.
  // Khối nhà trong trường có sẵn toạ độ, trang trí ngay. Nhà phố phải đợi mẫu tải xong mới biết
  // chiều cao mái thật.
  const nhaNoelReady = Promise.all([
    noel.trangTriTruong(city.buildings),
    city.nhaSanSang.then(ds => noel.trangTriNha(ds)),
  ]).catch(error => { console.warn('Chưa trang trí được nhà', error) })
  // Áp lại mức đồ hoạ: lần applyQuality đầu chạy trước khi có lớp Noel nên chưa chỉnh được tuyết.
  applyQuality({ resetWatchdog: false })
  // Ba chở Nhơn tới cổng trường ở chặng cuối đoạn mở đầu. Dựng sau city để dùng chung con đường x = 0.
  const ride = createArrivalRide(scene, { reduced })
  const people = createPeople(scene, city.buildings, reduced)
  // Trang 3 "Ngày nhập học": trước khi đọc trang, chiếu lại đúng cảnh ba chở tới cổng.
  // Đây là một đoạn cắt cảnh ngắn, máy quay rời nhân vật rồi trả về đúng chỗ cũ.
  let cinematic = null
  function playArrivalRide({ title, sub, seconds = 6 } = {}) {
    if (reduced || cinematic) return Promise.resolve()
    const saved = { radius: current.radius, theta: current.theta, phi: current.phi, target: current.target.clone() }
    const panel = document.querySelector('#flyover')
    document.querySelector('#flyover-title').textContent = title
    document.querySelector('#flyover-sub').textContent = sub
    panel.hidden = false
    document.body.classList.add('ride-cinematic')
    ride.setProgress(0); ride.setVisible(true)
    const begin = performance.now()
    return new Promise(resolve => {
      const finish = () => {
        if (!cinematic) return
        cinematic = null
        ride.setVisible(false); panel.hidden = true
        document.body.classList.remove('ride-cinematic')
        // Trả máy quay về đúng khung hình trước khi cắt cảnh, rồi để nhịp giảm chấn quen thuộc chạy tiếp.
        copyState(current, saved); copyState(desired, saved)
        resolve()
      }
      cinematic = {
        finish,
        step(now, dt) {
          const p = Math.min(1, (now - begin) / (seconds * 1000))
          const at = ride.setProgress(p, dt)
          const blend = THREE.MathUtils.smoothstep(p, 0, .18)
          current.radius = THREE.MathUtils.lerp(saved.radius, 30, blend)
          current.theta = THREE.MathUtils.lerp(saved.theta, .42, blend)
          current.phi = THREE.MathUtils.lerp(saved.phi, .98, blend)
          rideTarget.set(at.x, at.y + 2.2, at.z - 7)
          current.target.lerp(rideTarget, blend)
          document.querySelector('#flyover-progress').style.transform = `scaleX(${p})`
          if (p >= 1) finish()
        },
      }
    })
  }
  // Hết một năm, sân trường đổi ánh sáng và máy quay lượn một vòng trước khi sang chương mới.
  // Bốn năm tương ứng bốn thời điểm trong ngày: sáng sớm, trưa, xế chiều, rồi hoàng hôn ngày ra trường.
  const SEASONS = [
    { sky: '#e3eaf0', sun: '#fff0df', sky2: '#fff5eb', ground: '#557562', power: 2.35 },
    { sky: '#dfeaf2', sun: '#fff7ea', sky2: '#fffaf2', ground: '#5c7d68', power: 2.5 },
    { sky: '#efe6dc', sun: '#ffe6c2', sky2: '#fff0dc', ground: '#6b7a5e', power: 2.2 },
    { sky: '#f3dfd2', sun: '#ffd3a4', sky2: '#ffe5cd', ground: '#77705c', power: 2.0 },
  ]
  // Tông Noel: trời xám lạnh, nắng nhạt và yếu hơn, nền trời dội lên màu tuyết.
  const NOEL_TONE = { sky: '#cdd9e6', sun: '#eef4ff', sky2: '#e6eff9', ground: '#b4c7c0', power: 1.8 }
  const hemi = scene.children.find(node => node.isHemisphereLight)
  const season = { sky: new THREE.Color(SEASONS[0].sky), sun: new THREE.Color(SEASONS[0].sun), sky2: new THREE.Color(SEASONS[0].sky2), ground: new THREE.Color(SEASONS[0].ground), power: SEASONS[0].power }
  let seasonIndex = 0, noelOn = false
  function paintSeason(index, mix = 1) {
    const to = SEASONS[Math.max(0, Math.min(SEASONS.length - 1, index))]
    // Bật Noel thì vẫn ghi sổ tông của năm nhưng KHÔNG vẽ ra cảnh: cắt cảnh sang năm mới vẫn chạy,
    // chỉ là ánh sáng giữ nguyên tông mùa đông. Tắt Noel là trả về đúng tông năm đang đọc.
    if (!noelOn) {
      scene.background.copy(season.sky).lerp(new THREE.Color(to.sky), mix)
      sun.color.copy(season.sun).lerp(new THREE.Color(to.sun), mix)
      sun.intensity = THREE.MathUtils.lerp(season.power, to.power, mix)
      if (hemi) { hemi.color.copy(season.sky2).lerp(new THREE.Color(to.sky2), mix); hemi.groundColor.copy(season.ground).lerp(new THREE.Color(to.ground), mix) }
    }
    if (mix >= 1) {
      season.sky.set(to.sky); season.sun.set(to.sun); season.sky2.set(to.sky2); season.ground.set(to.ground); season.power = to.power
      seasonIndex = Math.max(0, Math.min(SEASONS.length - 1, index))
    }
  }
  function paintNoelTone() {
    scene.background.set(NOEL_TONE.sky)
    sun.color.set(NOEL_TONE.sun)
    sun.intensity = NOEL_TONE.power
    if (hemi) { hemi.color.set(NOEL_TONE.sky2); hemi.groundColor.set(NOEL_TONE.ground) }
  }
  // Sân trường CỐ ĐỊNH là cảnh Noel — không còn nút bật/tắt, không còn lựa chọn theo ngày.
  // Vẫn giữ một hàm vì hội trường dựng chậm (ensureHall) nên phải áp lại trạng thái sau khi dựng.
  function batNoel() {
    noelOn = true
    noel.setVisible(true)
    city.setWinter(true)
    garden.setWinter(true)
    people?.setNoel(true)
    hall?.setNoel(true)
    paintNoelTone()
  }
  // Cắt cảnh sang năm mới: máy quay nhấc lên cao, lượn ngang sân rồi hạ về đúng chỗ cũ, ánh sáng
  // chuyển dần sang tông của năm tới. Giảm chuyển động thì chỉ đổi ánh sáng, không đảo máy quay.
  function playYearChange({ year = 1 } = {}) {
    if (cinematic) return Promise.resolve()
    if (reduced) { paintSeason(year - 1); return Promise.resolve() }
    const saved = { radius: current.radius, theta: current.theta, phi: current.phi, target: current.target.clone() }
    const highTheta = saved.theta + .85, seconds = 3.4
    const begin = performance.now()
    document.body.classList.add('ride-cinematic')
    return new Promise(resolve => {
      const finish = () => {
        if (!cinematic) return
        cinematic = null
        document.body.classList.remove('ride-cinematic')
        paintSeason(year - 1)
        // Máy quay dừng ở góc mới chứ không bật ngược về chỗ cũ: đi một vòng rồi giật lại là thấy ngay.
        saved.theta = highTheta
        copyState(current, saved); copyState(desired, saved)
        resolve()
      }
      cinematic = {
        finish,
        step(now) {
          const p = Math.min(1, (now - begin) / (seconds * 1000))
          // Nhấc lên rồi hạ xuống: một cung đi lên ở nửa đầu, về lại ở nửa sau.
          const arc = Math.sin(p * Math.PI)
          const ease = THREE.MathUtils.smoothstep(p, 0, 1)
          current.radius = THREE.MathUtils.lerp(saved.radius, saved.radius + 46, arc)
          current.phi = THREE.MathUtils.lerp(saved.phi, .72, arc)
          current.theta = THREE.MathUtils.lerp(saved.theta, highTheta, ease)
          current.target.copy(saved.target); current.target.y += arc * 5
          paintSeason(year - 1, ease)
          if (p >= 1) finish()
        },
      }
    })
  }
  const journey = createJourney(scene, people, reduced,{onAttend:()=>attendCeremony(),onReturn:embedded?returnToBook:null,playArrivalRide,playYearChange})
  const interactButton=document.querySelector('#explore-interact'),discoveryNote=document.querySelector('#discovery-note')
  const exploration=createExploration(scene,people,{reduced,
    onNearby(info){
      interactButton.hidden=!info
      if(info){interactButton.textContent=info.action;interactButton.title=`${info.speaker} · Nhấn E để tương tác`}
    },
    onDiscover(info){
      document.querySelector('#discovery-speaker').textContent=info.speaker
      document.querySelector('#discovery-title').textContent=info.title
      document.querySelector('#discovery-line').textContent=info.line
      document.querySelector('#discovery-stamp').textContent=info.firstVisit?`Đã ghé thêm một góc sân · ${info.found} / ${info.total}`:`${info.found} / ${info.total} góc sân đã ghé`
      discoveryNote.hidden=false
    },
  })
  const navigation=createNavigation(scene,people,city.buildings,journey,exploration)
  document.querySelector('#discovery-close').addEventListener('click',()=>{discoveryNote.hidden=true})
  interactButton.addEventListener('click',()=>exploration.interact())
  let hall=null
  function ensureHall(){
    // Số hàng khán giả theo mức đồ hoạ: mỗi khán giả là một SkinnedMesh phải tính lại khung xương
    // mỗi khung hình, nên đây là phần đắt nhất của hội trường.
    if(!hall){hall=createHall(reduced,{crowdRows:qualityLevel().crowdRows,onAward:()=>{
      celebrationStarted=true
      ceremonyAudio.celebrate(ceremonyName)
      document.querySelector('#hall-status').textContent=`Chúc mừng tân kỹ sư ${ceremonyName}!`
      if(!reduced){desired.radius=mobile?36:24;desired.theta=-.06;desired.phi=1.1;desired.target.set(0,2.4,-3.8)}
    }});hall.ready.catch(error=>{console.warn('Không tải được hội trường',error);document.querySelector('#hall-status').textContent='Chưa tải được hội trường. Bạn có thể về cuốn sổ rồi thử lại.'})
      // Hội trường dựng lần đầu khi khách bấm vào lễ, tức LUÔN sau batNoel() lúc khởi động.
      // Không áp lại ở đây là vào lễ mà hội trường trơ không trang trí.
      hall.setNoel(true)}
    return hall
  }
  // Bật Ở ĐÂY chứ không ngay sau khi khai hàm: batNoel() chạm tới `hall`, mà `hall` khai bên dưới.
  // Gọi sớm là vấp TDZ và cả bản đồ không mở được.
  batNoel()

  // Góc máy lúc đi dạo. Bản cũ đứng cách 25 đơn vị ở phi 0,92 (53° so với phương thẳng đứng) nên
  // nhân vật cao 2 đơn vị chỉ chiếm khoảng 12% chiều cao khung — nhìn gần như từ trên xuống, có bước
  // chân cũng không thấy. Kéo gần lại và hạ góc xuống cho thành góc theo sau vai.
  // phi là góc lệch khỏi trục thẳng đứng: càng lớn thì máy quay càng thấp, càng gần phương ngang.
  // 1,06 vẫn còn nhìn chếch từ trên xuống, mà chân vung tới–lui nhìn từ trên thì bị thân che hết.
  // 1,22 (khoảng 15° trên đường chân trời) cho thấy rõ hai chân cắt nhau khi bước.
  const WALK_CAM = { radius: () => (mobile ? 17 : 13), phi: 1.22, theta: .2, lift: .9 }
  const aimWalkCamera = () => {
    desired.radius = WALK_CAM.radius(); desired.phi = WALK_CAM.phi
    desired.target.set(people.player.position.x, people.player.position.y + WALK_CAM.lift, people.player.position.z)
  }
  let mobile = false, activeView = 'campus', initialized = false, flight = null, walking = false, insideHall = false, ceremonyWaiting = false, beginStoryAfterFlight = false,ceremonyRunning=false
  let ceremonyName=site.owner.name,celebrationStarted=false,ceremonyPhase=''
  const current = { radius: 145, theta: .27, phi: .83, target: new THREE.Vector3(0, 0, 0) }
  const desired = { radius: 145, theta: .27, phi: .83, target: current.target.clone() }
  const views = {
    city: { title: 'Thành phố nhìn từ trên cao', index: '01 / 07', theta: .10, phi: .14, target: [0, 0, 0], radius: [380, 650] },
    campus: { title: 'Khuôn viên IUH', index: '02 / 07', theta: .27, phi: .83, target: [0, 1, 0], radius: [150, 230] },
    gate: { title: 'Cổng trường IUH', index: '03 / 07', theta: .04, phi: 1.24, target: [0, 3.7, 33], radius: [55, 108] },
    elevator: { title: 'Nhà V · Thang máy', index: '04 / 07', theta: .08, phi: 1.1, target: [-17, 1.5, -23], radius: [20, 34] },
    hall: { title: 'Nhà E · Hội trường E4', index: '05 / 07', theta: .18, phi: 1.05, target: [0, 3, -17], radius: [42, 68] },
    garden: { title: 'Vườn mây ký ức', index: '06 / 07', theta: .27, phi: .85, target: [0, .4, 6], radius: [56, 100] },
    graduation: { title: 'Hội trường E4 · Trao bằng', index: '07 / 07', theta: 0, phi: 1.13, target: [0, 2, -1], radius: [29, 39] },
    river: { title: 'Vườn ven sông', index: '✦', theta: .24, phi: 1.02, target: [62, -.4, 0], radius: [58, 98] },
  }
  function frame(id) {
    const v = views[id], result = { ...v, target: new THREE.Vector3(...v.target), radius: v.radius[mobile ? 1 : 0] }
    if (mobile && id === 'campus') { result.radius = THREE.MathUtils.clamp(145 / (stage.clientWidth / stage.clientHeight), 230, 320); result.theta = .12 }
    if (mobile && id === 'garden') result.radius = THREE.MathUtils.clamp(47 / (stage.clientWidth / stage.clientHeight), 75, 105)
    if (mobile && id === 'gate') result.radius = THREE.MathUtils.clamp(51 / (stage.clientWidth / stage.clientHeight), 88, 108)
    return result
  }
  function copyState(to, from) { to.radius = from.radius; to.theta = from.theta; to.phi = from.phi; to.target.copy(from.target) }
  function selection(id) {
    activeView = id; const v = views[id]
    document.querySelectorAll('.place').forEach(button => {
      const selected = button.dataset.view === id; button.classList.toggle('active', selected); button.setAttribute('aria-pressed', String(selected))
    })
    document.querySelector('#river-view').setAttribute('aria-pressed', String(id === 'river'))
    document.querySelector('#graduation-action').hidden = embedded || id !== 'graduation' || walking
    document.querySelector('.scene-index').textContent = v.index
    document.querySelector('.scene-label strong').textContent = v.title
  }
  function setView(id, instant = false) {
    if (insideHall && id !== 'graduation'){hall?.reset();ceremonyAudio.stop()}
    const vuaVaoHoiTruong = id === 'graduation' && !insideHall
    insideHall = id === 'graduation'
    if(insideHall)ensureHall()
    // Vẽ bóng đúng một lần lúc vừa bước vào: cảnh gần như đứng yên nên sau đó không cần vẽ lại,
    // nhưng thiếu lần này thì hội trường dùng lại tấm bóng của cảnh ngoài trời.
    if(vuaVaoHoiTruong||!insideHall)renderer.shadowMap.needsUpdate=true
    nhac.nhuong(insideHall)
    soundControl.hidden=!insideHall
    document.querySelector('.stage-top span').textContent=insideHall?'IUH / Hội trường E4':'Sài Gòn / Gò Vấp'
    document.querySelector('#hall-status').hidden = !insideHall
    document.querySelector('#hall-continue').hidden = !insideHall || !ceremonyWaiting
    document.querySelector('#hall-invite').hidden = !insideHall || !ceremonyWaiting
    if (insideHall) document.querySelector('#hall-status').textContent = 'Hội trường E4 · sân khấu trao bằng'
    selection(id); copyState(desired, frame(id))
    if (instant || reduced) copyState(current, desired)
  }
  function stopFlight() {
    if (!flight) return
    flight = null; document.querySelector('#flyover').hidden = true; ride.setVisible(false); copyState(desired, current)
  }
  function startFlight() {
    stopFlight()
    ride.setProgress(0);ride.setVisible(false)
    if (reduced) {
      // Giảm chuyển động: bỏ đoạn máy quay bay qua thành phố, nhưng vẫn kể cảnh ba chở tới cổng —
      // chỉ khác là máy quay đứng yên, một mình chiếc xe chạy vào khung. Thứ gây chóng mặt là máy
      // quay đảo và cảnh trôi, không phải một vật thể di chuyển trong khung hình đứng im.
      setView('campus', true)
      const shot = { radius: mobile ? 86 : 62, theta: .42, phi: .95, target: new THREE.Vector3(0, 0, 58) }
      copyState(current, shot); copyState(desired, shot)
      flight = { start: performance.now(), chapter: -1, duration: 5200, destination: 'campus', still: true }
      // Đặt nhãn ngay, kẻo khung đầu tiên còn hiện chữ mặc định "TP. Hồ Chí Minh" của bản bay.
      document.querySelector('#flyover-title').textContent = 'Ngày đầu tới trường'
      document.querySelector('#flyover-sub').textContent = 'Ba chở mình trên chiếc xe mượn, tới cổng làm thủ tục nhập học.'
      document.querySelector('#flyover').hidden = false
      return
    }
    setView('city', true)
    flight = { start: performance.now(), chapter: -1,duration:embedded?4800:8500,destination:'campus' }
    document.querySelector('#flyover').hidden = false
  }
  const RIDE_FROM = .56
  const rideTarget = new THREE.Vector3()
  function fly(now, dt = 0) {
    const p = Math.min(1, (now - flight.start) / flight.duration)
    const destination=flight.destination
    const origin = frame('city'), end = frame(destination)
    const frames = [
      { at: 0, radius: origin.radius, theta: .10, phi: .055, target: origin.target },
      { at: .36, radius: origin.radius * .65, theta: .17, phi: .20, target: origin.target },
      { at: .72, radius: end.radius * 1.22, theta: .24, phi: .55, target: end.target },
      { at: 1, radius: end.radius, theta: end.theta, phi: end.phi, target: end.target },
    ]
    if (!flight.still) {
      const i = Math.min(frames.length - 2, frames.findIndex((f, n) => n > 0 && p <= f.at) - 1)
      const a = frames[Math.max(0, i)], b = frames[Math.max(0, i) + 1], raw = (p - a.at) / (b.at - a.at)
      const t = raw * raw * (3 - 2 * raw)
      current.radius = THREE.MathUtils.lerp(a.radius, b.radius, t)
      current.theta = THREE.MathUtils.lerp(a.theta, b.theta, t); current.phi = THREE.MathUtils.lerp(a.phi, b.phi, t)
      current.target.copy(a.target).lerp(b.target, t)
    }
    // Chặng cuối của đoạn mở đầu: ba chở Nhơn chạy trên đường x = 0 vào cổng, máy quay lùi về sau xe.
    // `blend` để chuyển dần từ đoạn bay sang đoạn bám xe, không nhảy khung.
    if (destination === 'campus' && (flight.still || p >= RIDE_FROM)) {
      const rp = flight.still ? p : (p - RIDE_FROM) / (1 - RIDE_FROM)
      const at = ride.setProgress(rp, dt)
      ride.setVisible(true)
      const blend = flight.still ? 0 : THREE.MathUtils.smoothstep(rp, 0, .34)
      current.radius = THREE.MathUtils.lerp(current.radius, 30, blend)
      current.theta = THREE.MathUtils.lerp(current.theta, .42, blend)
      current.phi = THREE.MathUtils.lerp(current.phi, .98, blend)
      rideTarget.set(at.x, at.y + 2.2, at.z - 7)
      current.target.lerp(rideTarget, blend)
    }
    document.querySelector('#flyover-progress').style.transform = `scaleX(${p})`
    const chapter = flight.still ? 2 : p < .38 ? 0 : p < .7 ? 1 : 2
    if (chapter !== flight.chapter) {
      flight.chapter = chapter
      const labels = [['TP. Hồ Chí Minh', 'Từ trên cao, mình tìm về một nơi quen thuộc.'], ['Một góc Gò Vấp', 'Qua những con phố và mảng xanh của thành phố.'], ['Ngày đầu tới trường', 'Ba chở mình trên chiếc xe mượn, tới cổng làm thủ tục nhập học.']]
      if(destination==='hall')labels[2]=['Nhà E · Hội trường E4','Mọi người đang chờ bên trong. Mình vào dự lễ nhé.']
      document.querySelector('#flyover-title').textContent = labels[chapter][0]
      document.querySelector('#flyover-sub').textContent = labels[chapter][1]
      if (chapter === 2) selection(destination)
    }
    if (p >= 1) {
      flight = null; document.querySelector('#flyover').hidden = true; ride.setVisible(false)
      // Campus: để máy quay giãn dần từ chỗ sau xe ra toàn cảnh, đừng cắt phụp.
      setView(destination, destination !== 'campus')
      if(beginStoryAfterFlight)startEmbeddedJourney()
    }
  }
  function resize() {
    const { width, height } = stage.getBoundingClientRect(), wasMobile = mobile; mobile = width / height < .85
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix()
    // Tỉ lệ điểm ảnh tính từ chiều cao khung hình, nên xoay máy hay đổi cỡ cửa sổ là phải tính lại,
    // không thì 480p trên màn dọc thành 480p trên màn ngang, tức là gấp đôi số điểm ảnh.
    applyQuality({resetWatchdog:false})
    if(document.querySelector('dialog[open]'))renderer.render(insideHall&&hall?hall.scene:scene,camera)
    if(walking){desired.radius=WALK_CAM.radius();desired.phi=WALK_CAM.phi;return}
    if (!initialized || (wasMobile !== mobile && !flight)) { setView(activeView, !initialized); initialized = true }
  }
  addEventListener('resize', resize); resize()
  const walkToggle=document.querySelector('#walk-toggle'),walkPanel=document.querySelector('#walk-panel'),movePad=document.querySelector('#move-pad')
  const storyLaunch=document.querySelector('#story-launch'),storyStart=document.querySelector('#story-start')
  const walkStatus=document.querySelector('#walk-status')
  people.ready.then(async()=>{
    walkToggle.disabled=false;walkToggle.textContent='Đi dạo trong trường ↗';storyLaunch.disabled=false;document.querySelector('#graduation-action').disabled=false
    // Hỏi mức đồ hoạ đúng một lần mỗi phiên, trước khi cảnh 3D bắt đầu chạy: đổi độ phân giải giữa
    // chừng thì được, nhưng số hàng khán giả trong hội trường chốt lúc dựng cảnh nên phải biết trước.
    if(!savedQuality()){
      // Bản nhúng: lớp phủ "đang mở khuôn viên" của cuốn sổ nằm trên iframe, không gỡ trước thì
      // hộp chọn bị che kín.
      if(embedded)sendToBook('iuh-map-ready')
      setQuality(await askQuality({current:qualityId}))
    }
    if(embedded){
      if(entry==='ceremony'){
        await ensureHall().ready
        sendToBook('iuh-map-ready');startEmbeddedJourney()
      }else{
        setView('city',true)
        if(!reduced){
          beginStoryAfterFlight=true;document.body.classList.add('flyover-active')
          showAtlasFlight(stage,{onZoom:()=>startFlight(),onSkip:()=>{stopFlight();setView('campus',true);startEmbeddedJourney()}})
        }
        sendToBook('iuh-map-ready')
        if(reduced){
          // Giảm chuyển động: trước đây nhảy thẳng vào hành trình nên cảnh ba chở tới cổng không bao
          // giờ hiện ở bản nhúng trong sổ. startFlight() tự chọn bản khung đứng yên khi reduced,
          // xong thì beginStoryAfterFlight đưa khách vào hành trình như cũ.
          beginStoryAfterFlight=true
          startFlight()
        }
      }
    }else{
      // Mở thẳng /san-truong.html (không nhúng trong sổ): để khách thấy khuôn viên trước.
      // Trước đây bật sẵn hộp thiệp, che kín cảnh 3D mà người ta vừa mở ra để xem.
      // Luật 1 của docs/hop-dong.md vẫn phải giữ, nên hiện nút mở thiệp ngay trên thanh đầu trang.
      // Không gọi stopFlight() ở đây nữa: nhân vật tải xong là cắt ngang đoạn mở đầu, nên cảnh ba chở
      // tới cổng chưa kịp chạy. Khách muốn bỏ qua thì đã có nút "Bỏ qua" sẵn trên đoạn mở đầu.
      const openInvite=document.querySelector('#open-invite')
      openInvite.hidden=false
      openInvite.addEventListener('click',()=>journey.openInvitation())
      // Đoạn mở đầu phải bắt đầu đếm giờ Ở ĐÂY, không phải lúc nạp trang. Trước đây nó chạy ngay từ
      // đầu nên trên máy tải chậm, 8,5 giây đã trôi gần hết trong lúc mô hình còn đang tải — chặng
      // xe máy nằm ở 56% thời lượng nên khách không kịp thấy. Nhánh nhúng trong sổ vốn đã đợi sẵn.
      startFlight()
    }
  }).catch(error=>{
    console.warn('Không tải được nhân vật',error);walkToggle.textContent='Chưa tải được nhân vật'
    if(!embedded)startFlight()
    sendToBook('iuh-map-error')
  })
  function leaveWalk(){
    if(!walking)return
    if(journey.active)journey.stop()
    walking=false;people.enable(false);stage.classList.remove('walking');document.body.classList.remove('walking-mode');walkPanel.hidden=true;movePad.hidden=true;walkToggle.hidden=false
    document.querySelector('#explore-tools').hidden=true;document.querySelector('#context-actions').hidden=true
    document.querySelector('#walking-tip').hidden=true;discoveryNote.hidden=true;navigation.setVisible(false);exploration.setVisible(false)
  }
  function enterWalk(){
    if(insideHall){hall?.reset();ceremonyAudio.stop();soundControl.hidden=true;insideHall=false;document.querySelector('#hall-status').hidden=true}
    document.querySelector('#hall-continue').hidden=true;document.querySelector('#hall-invite').hidden=true
    stopFlight();walking=true;people.enable(true);stage.classList.add('walking');document.body.classList.add('walking-mode');walkPanel.hidden=false;movePad.hidden=false;walkToggle.hidden=true
    document.querySelector('#explore-tools').hidden=false;document.querySelector('#context-actions').hidden=false
    document.querySelector('#walking-tip').hidden=false;navigation.setVisible(true);exploration.setVisible(true)
    selection('garden');document.querySelector('.scene-label strong').textContent='Đi dạo trong trường'
    desired.theta=WALK_CAM.theta;aimWalkCamera()
    if(reduced)copyState(current,desired)
    walkStatus.textContent='Những dấu vàng là góc sân có thể ghé. Chuyện chính luôn đợi bạn ở tờ giấy tiếp theo.'
  }
  function startEmbeddedJourney(){
    beginStoryAfterFlight=false;document.body.classList.remove('flyover-active')
    if(entry==='explore')startExploration()
    else attendCeremony()
  }
  function startExploration(){enterWalk();journey.start()}
  function openMemoryBook(){
    if(embedded){sendToBook('iuh-open-memory-book');return}
    try{
      sessionStorage.setItem('iuh-map-context',JSON.stringify({returnPath,guest}))
      sessionStorage.setItem('iuh-book-entry-v1','pending')
    }catch{}
    location.assign(returnPath)
  }
  async function attendCeremony(name=site.owner.name){
    if(ceremonyRunning)return
    let replay=false
    ceremonyName=name;celebrationStarted=false;ceremonyPhase=''
    ceremonyRunning=true;ceremonyWaiting=false;document.body.classList.add('ceremony-active')
    if(embedded&&entry==='ceremony'){
      document.querySelector('.back-link').textContent='Về thiệp mời'
      document.querySelector('.brand').setAttribute('aria-label','Về thiệp mời')
    }
    people.stop();leaveWalk();stopFlight();setView('graduation',true)
    const label=document.querySelector('#hall-status')
    label.hidden=false;label.textContent='Mời bạn vào hội trường E4…'
    try{
      await Promise.all([ensureHall().ready,new Promise(resolve=>setTimeout(resolve,reduced?0:900))])
      setView('graduation',true);label.textContent=`Xin mời ${name} lên sân khấu nhận bằng!`
      const playback=await ceremonyAudio.start(name)
      await new Promise(resolve=>{hall.start(name,resolve,playback);skipCeremony.hidden=false})
      skipCeremony.hidden=true
      // Hold the received diploma briefly, then frame the stage before the
      // keepsake opens. The modal rests on a complete view of the hall.
      if(!reduced)await new Promise(resolve=>setTimeout(resolve,350))
      desired.radius=mobile?35:27;desired.theta=-.08;desired.phi=1.1;desired.target.set(0,2.7,-5.8)
      if(reduced)copyState(current,desired)
      else await new Promise(resolve=>setTimeout(resolve,650))
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      label.textContent=`Chúc mừng ${name} tốt nghiệp!`;ceremonyWaiting=true
      if(embedded&&entry==='ceremony'){
        document.querySelector('.back-link').textContent='Mở sổ ký ức'
        document.querySelector('.brand').setAttribute('aria-label','Mở cuốn sổ ký ức')
      }
      try{sessionStorage.setItem('iuh-map-ceremony-v1','done')}catch{}
      sendToBook('iuh-ceremony-complete')
      const button=document.querySelector('#hall-continue'),inviteButton=document.querySelector('#hall-invite')
      button.textContent='Mở cuốn sổ ký ức';button.onclick=openMemoryBook;button.hidden=false
      inviteButton.onclick=()=>{ceremonyAudio.stop();journey.openInvitation()};inviteButton.hidden=false
      document.body.classList.remove('ceremony-active')
      const choice=await showCeremonyResult({name,guest,certificate:hall.certificate,letterCount:14,soundControl})
      if(choice==='explore')openMemoryBook()
      else if(choice==='invite'){ceremonyAudio.stop();journey.openInvitation()}
      else if(choice==='replay')replay=true
    }catch(error){
      console.warn('Không mở được lễ tốt nghiệp',error)
      ceremonyAudio.stop()
      label.textContent='Chưa tải xong hội trường. Bạn có thể mở lại thiệp và thử vào lễ lần nữa.'
      const inviteButton=document.querySelector('#hall-invite');inviteButton.hidden=false;inviteButton.onclick=()=>{ceremonyAudio.stop();journey.openInvitation()}
    }finally{ceremonyRunning=false;skipCeremony.hidden=true;document.body.classList.remove('ceremony-active')}
    if(replay)return attendCeremony(name)
  }
  walkToggle.addEventListener('click',enterWalk)
  document.querySelector('#graduation-action').addEventListener('click',()=>{enterWalk();walkStatus.textContent='Bấm nút dưới bảng để vào lễ trao bằng nhé.';document.querySelector('#ceremony-call').focus({preventScroll:true})})
  storyLaunch.addEventListener('click',()=>{if(!walking)enterWalk();journey.start()})
  storyStart.addEventListener('click',()=>journey.start())
  document.querySelector('#walk-exit').addEventListener('click',()=>{leaveWalk();setView('campus')})
  document.querySelectorAll('.place').forEach(button => button.addEventListener('click', () => { leaveWalk();stopFlight();setView(button.dataset.view) }))
  document.querySelector('#river-view').addEventListener('click', () => { leaveWalk();stopFlight();setView('river') })
  document.querySelector('#reset').addEventListener('click', () => { leaveWalk();stopFlight();setView('campus') })
  document.querySelector('#replay-flight').addEventListener('click', () => {leaveWalk();startFlight()})
  document.querySelector('#skip-flight').addEventListener('click', () => {
    if (cinematic) { cinematic.finish(); return }
    stopFlight(); setView('campus');if(beginStoryAfterFlight)startEmbeddedJourney() })
  // Người được xướng danh luôn là chủ cuốn sổ. Trước đây có ô cho khách gõ tên mình vào, nhưng đây
  // là lễ tốt nghiệp của Nhơn chứ không phải của khách — gõ tên lạ vào rồi nghe xướng lên thì sai hẳn.
  const ceremonyCall=document.querySelector('#ceremony-call')
  ceremonyCall.textContent=`Gọi ${site.owner.name} lên nhận bằng`
  document.querySelector('#ceremony-form').addEventListener('submit',event=>{
    event.preventDefault()
    const name=site.owner.name
    ceremonyCall.blur()
    walkStatus.textContent=`Xin mời ${name} lên sân khấu nhận bằng!`
    const found=people.goToStage(()=>attendCeremony(name))
    if(!found){walkStatus.textContent='Chưa tìm được đường lên sân khấu. Bạn thử đi ra chỗ thoáng rồi gọi lại nhé.';return}
  })
  const feedback=document.querySelector('#explore-feedback'),walkingTip=document.querySelector('#walking-tip')
  let feedbackTimer
  new MutationObserver(()=>{
    feedback.hidden=!walkStatus.textContent
    clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>{feedback.hidden=true},6500)
  }).observe(walkStatus,{childList:true,characterData:true,subtree:true})
  function dismissHints(){walkingTip.hidden=true;discoveryNote.hidden=true}
  document.querySelector('#camera-home').addEventListener('click',()=>{desired.theta=WALK_CAM.theta;desired.phi=WALK_CAM.phi;desired.radius=WALK_CAM.radius()})
  const directions={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'}
  addEventListener('keydown',event=>{
    if(!walking||document.querySelector('dialog[open]')||event.target instanceof HTMLElement&&event.target.closest('input,textarea,[contenteditable="true"]'))return
    if(event.key.toLowerCase()==='e'&&!event.repeat){event.preventDefault();if(journey.near)journey.collect();else exploration.interact();return}
    const direction=directions[event.key]||directions[event.key.toLowerCase()]
    if(direction){event.preventDefault();dismissHints();people.key(direction,true)}
  })
  addEventListener('keyup',event=>{const direction=directions[event.key]||directions[event.key.toLowerCase()];if(direction)people.key(direction,false)})
  addEventListener('blur',()=>people.clearKeys())
  movePad.querySelectorAll('[data-move]').forEach(button=>{
    const clear=()=>people.key(button.dataset.move,false)
    button.addEventListener('pointerdown',event=>{event.preventDefault();dismissHints();button.setPointerCapture(event.pointerId);people.key(button.dataset.move,true)})
    button.addEventListener('pointerup',clear);button.addEventListener('pointercancel',clear);button.addEventListener('lostpointercapture',clear)
  })
  const zoom = factor => { stopFlight(); desired.radius = THREE.MathUtils.clamp(desired.radius * factor, walking ? 9 : 18, 800) }
  document.querySelector('#zoom-in').addEventListener('click', () => zoom(.8))
  document.querySelector('#zoom-out').addEventListener('click', () => zoom(1.25))
  canvas.addEventListener('wheel', event => { event.preventDefault(); zoom(Math.exp(event.deltaY * .001)) }, { passive: false })
  const pointers = new Map(); let pinchDistance = 0
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),1.04),raisedGround=new THREE.Plane(new THREE.Vector3(0,1,0),-.05)
  const hit=new THREE.Vector3(),raisedHit=new THREE.Vector3(),buildingHit=new THREE.Vector3()
  const buildingBounds=city.buildings.map(b=>new THREE.Box3(new THREE.Vector3(b.x-b.w/2,-1.04,b.z-b.d/2),new THREE.Vector3(b.x+b.w/2,b.h||20,b.z+b.d/2)))
  const gateBeam=new THREE.Box3(new THREE.Vector3(-15,3,33.3),new THREE.Vector3(15,6.7,34.8))
  const gateRay=new THREE.Ray(),gateTarget=new THREE.Vector3(),gateHit=new THREE.Vector3(),gateOriginals=new WeakMap(),gateGhosts=new Map()
  let gateFaded=false
  function keepCharacterVisible(){
    gateTarget.copy(people.player.position);gateTarget.y+=.4
    gateRay.set(camera.position,gateHit.copy(gateTarget).sub(camera.position).normalize())
    const fade=walking&&gateRay.intersectBox(gateBeam,gateHit)!==null&&camera.position.distanceTo(gateHit)<camera.position.distanceTo(gateTarget)
    if(fade===gateFaded)return
    gateFaded=fade
    city.gate.traverse(mesh=>{
      if(!mesh.isMesh||Array.isArray(mesh.material))return
      if(!gateOriginals.has(mesh))gateOriginals.set(mesh,{material:mesh.material,shadow:mesh.castShadow})
      const original=gateOriginals.get(mesh)
      if(fade&&!gateGhosts.has(original.material)){
        const ghost=original.material.clone();ghost.transparent=true;ghost.opacity=.13;ghost.depthWrite=false;gateGhosts.set(original.material,ghost)
      }
      mesh.material=fade?gateGhosts.get(original.material):original.material
      mesh.castShadow=fade?false:original.shadow
    })
    renderer.shadowMap.needsUpdate=true
  }
  function tapMap(event){
    if(!walking||modalOpen)return
    dismissHints()
    const rect=canvas.getBoundingClientRect()
    pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1)
    raycaster.setFromCamera(pointer,camera)
    if(journey.pick(raycaster)){if(journey.near)journey.collect();else journey.navigate();return}
    const place=exploration.pick(raycaster)
    if(place){exploration.navigate(place.id);return}
    if(!raycaster.ray.intersectPlane(ground,hit))return
    if(raycaster.ray.intersectPlane(raisedGround,raisedHit)&&Math.hypot(raisedHit.x,raisedHit.z-6)<14.45)hit.copy(raisedHit)
    if(!people.allowed(hit.x,hit.z))return
    const distance=raycaster.ray.origin.distanceTo(hit)
    if(buildingBounds.some(box=>raycaster.ray.intersectBox(box,buildingHit)&&raycaster.ray.origin.distanceTo(buildingHit)<distance-.2))return
    if(!people.goTo(hit.x,hit.z))walkStatus.textContent='Mình chưa nối được lối đến đó. Bạn chọn một khoảng sân gần hơn nhé.'
  }
  canvas.addEventListener('pointerdown', event => {
    if(modalOpen)return
    // Không dừng đoạn mở đầu chỉ vì một cú bấm. Trước đây chạm hụt một cái là cảnh tắt ngay mà
    // không báo gì, nên phần ba chở tới cổng rất dễ bị mất. Chỉ dừng khi khách thật sự kéo để
    // xoay (xử lý trong pointermove) hoặc phóng to thu nhỏ (zoom đã tự gọi stopFlight).
    canvas.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,dragged:false,multi:pointers.size>0})
    if(pointers.size>1)for(const p of pointers.values())p.multi=true
    pinchDistance=0
  })
  canvas.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return
    const old = pointers.get(event.pointerId),dx=event.clientX-old.x,dy=event.clientY-old.y
    old.x=event.clientX;old.y=event.clientY
    if(Math.hypot(old.x-old.startX,old.y-old.startY)>7){if(!old.dragged)stopFlight();old.dragged=true}
    if (pointers.size === 1) {
      if(!old.dragged)return
      desired.theta -= dx * .006
      desired.phi = THREE.MathUtils.clamp(desired.phi - dy * .005, .08, 1.3)
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinchDistance && distance) zoom(pinchDistance / distance)
      pinchDistance = distance
    }
  })
  const release = event => { pointers.delete(event.pointerId); pinchDistance = 0 }
  canvas.addEventListener('pointerup',event=>{const p=pointers.get(event.pointerId);if(p&&!p.dragged&&!p.multi)tapMap(event);release(event)})
  canvas.addEventListener('pointercancel', release); canvas.addEventListener('lostpointercapture', release)
  let previous = performance.now(),lastBoundaryMessage=0,lastShadow=0,modalOpen=false,activeTime=0
  // Native dialogs trap focus; the map also rests completely until reading/play ends.
  new MutationObserver(()=>{
    const open=!!document.querySelector('dialog[open]')
    if(open!==modalOpen){modalOpen=open;people.stop();pointers.clear();previous=performance.now();document.body.classList.toggle('reading',open)}
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})
  document.addEventListener('visibilitychange',()=>{people.clearKeys();previous=performance.now()})
  // Móc cho kịch bản kiểm thử, giống window.__so của cuốn sổ. Không giao diện nào dùng tới.
  window.__map = {
    get walking(){return walking},
    get pos(){const p=people.player.position;return [+p.x.toFixed(3),+p.y.toFixed(3),+p.z.toFixed(3)]},
    get facing(){return +(people.hero?.wrap.rotation.y ?? 0).toFixed(3)},
    get lean(){return +(people.hero?.wrap.rotation.z ?? 0).toFixed(3)},
    get legs(){const m=people.hero?.model;if(!m)return null
      const l=m.getObjectByName('leg-left'),r=m.getObjectByName('leg-right')
      return {co:!!l&&!!r,L:l?+l.rotation.x.toFixed(3):null,R:r?+r.rotation.x.toFixed(3):null}},
    get anim(){const h=people.hero,w=h?.actions?.walk;return w?{state:h.state,time:+w.time.toFixed(3),
      w:+w.getEffectiveWeight().toFixed(2),scale:+w.getEffectiveTimeScale().toFixed(2),
      dur:+w.getClip().duration.toFixed(3),running:w.isRunning()}:null},
    enterWalk,
    goTo:(x,z)=>people.goTo(x,z),
    get sky(){return '#'+scene.background.getHexString()},
    get cars(){return city.trafficAt()},
    get sceneStats(){let inst=0,tri=0,meshes=0
      scene.traverse(n=>{if(!n.isMesh)return;meshes++
        const count=n.isInstancedMesh?n.count:1;inst+=count
        const g=n.geometry,t=(g.index?g.index.count:g.attributes.position.count)/3
        tri+=t*count})
      return {meshes,instances:inst,triangles:Math.round(tri)}},
    get guard(){return people.guardState},
    get theta(){return +current.theta.toFixed(3)},
    get noel(){return {on:noelOn,winter:city.wintering,...noel.stats(),nguoi:people.noelStats,hoiTruong:hall?.noelStats??null}},
    get hallNoelReady(){return hall?.noelReady??null},
    houseNoelReady:nhaNoelReady,
    get houseNoel(){return noel.houseCount},
    playYearChange,
    noelReady:noel.ready,
  }
  // Đồng hồ khung hình, chỉ bật khi thêm ?fps=1 vào địa chỉ. Khách thường không bao giờ thấy.
  // Có nó thì khỏi phải đoán cảnh đang mượt hay giật trên máy thật.
  let fpsBox=null,fpsFrames=0,fpsSince=performance.now()
  if(new URLSearchParams(location.search).get('fps')==='1'){
    fpsBox=document.createElement('p')
    fpsBox.style.cssText='position:absolute;left:12px;bottom:12px;z-index:9;margin:0;padding:6px 10px;border-radius:8px;background:#172e4b;color:#fff;font:600 13px/1.4 sans-serif'
    fpsBox.textContent='… fps'
    stage.append(fpsBox)
  }
  // startFlight() cho bản mở thẳng nằm trong people.ready ở trên, để đợi cảnh dựng xong mới đếm giờ.
  else if(entry==='ceremony')setView('graduation',true)
  else setView('city',true)
  renderer.setAnimationLoop(now => {
    const elapsed=(now-previous)/1000,dt=Math.min(elapsed,.15);previous=now
    if(document.hidden||modalOpen)return
    activeTime+=dt*1000
    if(!insideHall){
      people.update(dt,activeTime,current.theta)
      journey.update(now)
      if(walking){exploration.update(now,camera,stage);navigation.update(now)}
    }
    if(walking&&people.status.attempting&&people.status.blocked&&now-lastBoundaryMessage>6500){walkStatus.textContent='Mình đi theo lối sân nhé. Chạm vào một khoảng trống để tự tìm đường vòng.';lastBoundaryMessage=now}
    if(walking)desired.target.set(people.player.position.x,people.player.position.y+WALK_CAM.lift,people.player.position.z)
    if (flight) fly(now, dt)
    else if (cinematic) cinematic.step(now, dt)
    else {
      const k = reduced ? 1 : 1 - Math.exp(-dt * 4.8)
      const follow = reduced ? 1 : 1 - Math.exp(-dt * (walking?10:4.8))
      current.radius += (desired.radius - current.radius) * k; current.theta += (desired.theta - current.theta) * k
      current.phi += (desired.phi - current.phi) * k; current.target.lerp(desired.target, follow)
    }
    const sin = Math.sin(current.phi)
    camera.position.set(current.target.x + current.radius * sin * Math.sin(current.theta), current.target.y + current.radius * Math.cos(current.phi), current.target.z + current.radius * sin * Math.cos(current.theta))
    camera.lookAt(current.target)
    keepCharacterVisible()
    // Tuyết chạy sau khi máy quay đã vào đúng chỗ: hộp tuyết đi theo mắt người xem, nên cần vị trí
    // của khung hình này, không phải khung trước.
    noel.update(dt, camera, current.target)
    city.showLabels(!walking && activeView === 'campus' && current.radius < (mobile ? 330 : 185) && current.radius > 80)
    // Chuyển động nền: cây đung đưa, xe chạy ngoài đường. Mức 480p tắt xe cho nhẹ máy; giảm
    // chuyển động thì tắt hẳn cả hai, vì đây đúng là thứ quy tắc đó muốn bỏ.
    if (!insideHall&&!reduced) { garden.animate(activeTime); city.animate(activeTime, dt) }
    if(insideHall){
      hall.update(dt,now)
      if(ceremonyRunning&&ceremonyPhase!==hall.phase){
        ceremonyPhase=hall.phase
        const captions={waiting:`Xin mời ${ceremonyName} lên sân khấu nhận bằng!`,walk:`${ceremonyName} đang tiến lên sân khấu`,stairs:`${ceremonyName} đang bước lên bục`,approach:'Tiến đến vị trí trao bằng',presenter:'Một khoảnh khắc đáng nhớ',handoff:`Trao bằng tốt nghiệp cho ${ceremonyName}`,received:`Chúc mừng tân kỹ sư ${ceremonyName}!`}
        if(captions[ceremonyPhase])document.querySelector('#hall-status').textContent=captions[ceremonyPhase]
        if(!celebrationStarted&&!reduced){
          const shots={waiting:[29,39,0,2,-1,.02],walk:[27,36,0,2,0,.1],stairs:[18,27,0,1.7,-3.5,-.28],approach:[16,24,0,1.8,-5.4,-.18],presenter:[13,21,-.3,2,-6.4,-.08],handoff:[12,20,-.3,2,-6.4,-.08]}
          const shot=shots[ceremonyPhase]
          if(shot){desired.radius=shot[mobile?1:0];desired.target.set(shot[2],shot[3],shot[4]);desired.theta=shot[5];desired.phi=1.13}
        }
      }
    }
    // Trước đây điều kiện có !insideHall nên vào hội trường là bóng đổ không bao giờ được vẽ lại
    // (autoUpdate đang tắt), cảnh dùng lại tấm bóng cũ của ngoài trời. Trong hội trường chỉ có hai
    // nhân vật di chuyển nên làm mới thưa hơn là đủ, lúc đứng yên thì thôi hẳn.
    if(!economy&&now-lastShadow>(insideHall?(ceremonyRunning?260:1e9):150)){renderer.shadowMap.needsUpdate=true;lastShadow=now}
    renderer.render(insideHall ? hall.scene : scene, camera)
    if(fpsBox){
      fpsFrames++
      if(now-fpsSince>=500){
        fpsBox.textContent=`${(fpsFrames*1000/(now-fpsSince)).toFixed(0)} fps · ${economy?'Nhẹ':'Đẹp'} · ${reduced?'GIẢM CHUYỂN ĐỘNG':'chuyển động đầy đủ'} · ${walking?'đang đi':insideHall?'hội trường':'toàn cảnh'}`
        fpsFrames=0;fpsSince=now
      }
    }
    // Chỉ mức "Tự động" mới được tự hạ. Khách đã chọn 1080p thì cứ để 1080p, máy giật là việc của
    // khách — tự ý hạ xuống sau lưng người ta là lý do bản cũ bị hỏi "sao lúc nét lúc rỗ".
    if(qualityId===AUTO.id&&autoStep<AUTO_LADDER.length-1&&now-lastQualityChange>3000&&!flight){
      qualityTime+=Math.min(elapsed,.15);qualityFrames++
      if(qualityTime>=2&&qualityFrames>=15){
        if(qualityTime/qualityFrames>.038){autoStep++;applyQuality()}
        else{qualityFrames=0;qualityTime=0}
      }
    }
  })
}
