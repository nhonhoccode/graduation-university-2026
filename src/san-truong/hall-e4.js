import * as THREE from '../so3d/three.module.min.js'
import { site } from '../content/story.js'
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from './vendor/utils/SkeletonUtils.js'
import { createCeremonyConfetti } from './ceremony-confetti.js'
import { ceremonyTimeline } from './ceremony-timeline.js'
import { optimizeStaticScene } from './static-batch.js'
import { createHallNoel, khanNoel, muNoel } from './noel.js'

// Không gian minh họa bên trong E4: màn hình lễ, bục phát biểu và các hàng ghế.
export function createHall(reduced = false,{onAward=()=>{},crowdRows=null}={}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e5d4c7')
  scene.add(new THREE.HemisphereLight('#fff5eb', '#8b7370', 1.7))
  const key = new THREE.DirectionalLight('#fff1df', 2); key.position.set(-6, 14, 10); scene.add(key)
  const mat = (color, extra={}) => new THREE.MeshStandardMaterial({color, roughness:.82, ...extra})
  const m={floor:mat('#e8ddcf'),wall:mat('#eee5d8'),trim:mat('#b98e6d'),navy:mat('#1c3458'),red:mat('#984f55'),pink:mat('#da9a9b'),white:mat('#fff7e9'),gold:mat('#d3ad6c'),chair:mat('#9b5059'),leaf:mat('#628d71'),light:mat('#fff2d9',{emissive:'#f2c999',emissiveIntensity:.4})}
  const cube=new THREE.BoxGeometry(1,1,1)
  // shadow=false cho đồ nhỏ: mỗi vật đổ bóng là một lần vẽ lại trong lượt dựng bóng,
  // mà bóng của ghế hay chậu hoa gần như không thấy dưới ánh đèn hội trường.
  function box(parent,material,x,y,z,w,h,d,shadow=true){const o=new THREE.Mesh(cube,material);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
  // Dùng chung một khối cầu đơn vị rồi phóng tỉ lệ: tạo geometry mới mỗi lần gọi khiến
  // mỗi quả là một lượt vẽ riêng, không gộp tĩnh được.
  const orb=new THREE.IcosahedronGeometry(1,1)
  function ball(parent,material,x,y,z,r,shadow=true){const o=new THREE.Mesh(orb,material);o.position.set(x,y,z);o.scale.setScalar(r);o.castShadow=shadow;parent.add(o);return o}
  // Mọi chi tiết đứng yên nằm trong nhóm này để gộp một lần ở cuối, giữ nhân vật và tấm bằng ở ngoài.
  const statics=new THREE.Group();scene.add(statics)
  box(statics,m.floor,0,-.18,0,22,.36,24)
  box(statics,m.wall,0,5,-11.6,22,10,.35)
  for(const x of [-10.9,10.9]){
    box(statics,m.wall,x,4.4,-1.5,.35,8.8,20)
    for(const z of [-8,-3,2,7]){box(statics,m.trim,x+(x<0?.2:-.2),3.8,z,.07,5.5,1.8);box(statics,m.white,x+(x<0?.25:-.25),3.8,z,.05,5.1,1.5)}
  }
  box(statics,m.trim,0,.4,-7.8,19,.8,6.2)
  box(statics,m.navy,0,.84,-7.8,19,.12,6.2)
  box(statics,m.gold,0,.87,-4.68,19,.08,.09)
  for(let i=0;i<4;i++){
    const top=(i+1)*.23
    box(statics,m.floor,0,top/2,-3.6-i*.36,4.6,top,.72)
  }
  // Tấm màn LED lấy cảm hứng từ ảnh lễ IUH, không dùng ảnh thật làm texture.
  box(statics,m.navy,0,4.75,-11.2,15.8,6.2,.3)
  box(statics,m.gold,0,7.95,-11,16,.13,.2)
  const c=document.createElement('canvas');c.width=1600;c.height=800
  const ctx=c.getContext('2d');ctx.fillStyle='#203e70';ctx.fillRect(0,0,1600,800)
  ctx.fillStyle='#f6fbff';ctx.textAlign='center';ctx.font='600 46px "Be Vietnam Pro", sans-serif';ctx.fillText('TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP TP. HỒ CHÍ MINH',800,145)
  ctx.fillStyle='#edd29b';ctx.font='700 58px "Be Vietnam Pro", sans-serif';ctx.fillText('LỄ BẾ GIẢNG VÀ TRAO BẰNG',800,295)
  ctx.fillStyle='#ffffff';ctx.font='700 112px "Be Vietnam Pro", serif';ctx.fillText('TỐT NGHIỆP',800,435)
  ctx.font='500 44px "Be Vietnam Pro", sans-serif';ctx.fillText('MỘT CHẶNG ĐƯỜNG ĐÁNG NHỚ',800,535)
  ctx.fillStyle='#f1c7ca';ctx.font='600 33px "Be Vietnam Pro", sans-serif';ctx.fillText('HỘI TRƯỜNG E4  ·  IUH',800,662)
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(15.2,5.9),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.set(0,4.75,-11.02);scene.add(screen)
  for(const x of [-8.8,8.8]){box(statics,m.red,x,4.7,-10.85,1.6,7.9,.35);for(const dx of [-.45,0,.45])box(statics,m.pink,x+dx,4.7,-10.64,.05,7.5,.04)}
  // Bục nói, thảm, hoa và các dải đèn trên trần.
  // Bục phát biểu: thân thụt vào, mặt bàn nhô ra, nẹp gỗ và huy hiệu tròn — thay cho hộp trắng trơn.
  box(statics,m.trim,-7,1.02,-7.1,1.28,.08,.86)
  box(statics,m.white,-7,1.68,-7.1,1.46,1.25,.96)
  box(statics,m.trim,-7,1.08,-7.1,1.52,.1,1.02)
  box(statics,m.navy,-7,2.33,-7.1,1.78,.13,1.22)
  box(statics,m.trim,-7,2.26,-7.1,1.72,.05,1.16)
  box(statics,m.navy,-7,1.72,-6.63,.74,.62,.03)
  ball(statics,m.gold,-7,1.72,-6.6,.19)
  box(statics,m.red,0,.015,2.1,2.4,.03,13.4)
  // Chậu cúc dọc mép sân khấu. Bản cũ là một thân hộp cắm một quả cầu nên nhìn như kẹo mút;
  // giờ có chậu đất nung, tán lá bẹt và ba bông nhỏ lệch nhau cho ra dáng chậu hoa thật.
  for(let i=0;i<12;i++){
    const x=-7.8+i*1.42, z=-5.15, hoa=i%3===0?m.white:i%3===1?m.pink:m.gold
    box(statics,m.trim,x,1.0,z,.42,.3,.42,false)
    box(statics,m.trim,x,1.17,z,.5,.07,.5,false)
    ball(statics,m.leaf,x,1.33,z,.3,false).scale.set(.3,.19,.3)
    ball(statics,hoa,x-.15,1.45,z+.04,.1,false)
    ball(statics,hoa,x+.14,1.43,z-.05,.09,false)
    ball(statics,hoa,x,1.52,z,.11,false)
  }
  for(const x of [-10.6,10.6])for(const z of [-7,0,7])box(statics,m.light,x,7.3,z,.08,.9,.26)
  const loader=new GLTFLoader(), crowd=[]
  // Lớp Noel của hội trường: nhóm riêng, bật/tắt bằng `visible`. Trang phục gom vào `doNoel` để
  // bật/tắt cùng lúc. Cả hai có thể được yêu cầu bật TRƯỚC khi nhân vật tải xong, nên trạng thái
  // giữ trong `noelOn` và áp lại ở cuối hàm tải.
  const hallNoel=createHallNoel(scene), doNoel=[]
  let noelOn=false
  function apNoel(){hallNoel.setVisible(noelOn);for(const vat of doNoel)vat.visible=noelOn}
  function deoMu(a,height){const mu=muNoel(height);mu.visible=noelOn;a.root.add(mu);doNoel.push(mu);return mu}
  function quangKhan(a,height){const khan=khanNoel(height);khan.visible=noelOn;a.root.add(khan);doNoel.push(khan);return khan}
  const confetti=createCeremonyConfetti(scene,reduced)
  let grad=null,presenter=null,award=null,sequence=null,applauding=false,progress=0,certificateLogo=null,crowdClock=0
  const assetNames=['character-male-d','character-male-e','character-female-b','character-female-e','character-female-f']
  const certificate=document.createElement('canvas');certificate.width=1200;certificate.height=820
  const certificateTexture=new THREE.CanvasTexture(certificate);certificateTexture.colorSpace=THREE.SRGBColorSpace
  function drawCertificate(name){
    const pen=certificate.getContext('2d')
    pen.fillStyle='#fff9e9';pen.fillRect(0,0,1200,820)
    pen.strokeStyle='#c09b55';pen.lineWidth=7;pen.strokeRect(25,25,1150,770)
    pen.lineWidth=2;pen.strokeRect(39,39,1122,742)
    pen.textAlign='center';pen.fillStyle='#213e58'
    if(certificateLogo)pen.drawImage(certificateLogo,438,65,324,92)
    else{pen.font='700 44px "Be Vietnam Pro"';pen.fillText('IUH',600,115)}
    pen.font='600 24px "Be Vietnam Pro"';pen.fillText('TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP TP. HỒ CHÍ MINH',600,200)
    pen.font='700 66px "Be Vietnam Pro"';pen.fillText('BẰNG TỐT NGHIỆP',600,310)
    pen.fillStyle='#84714d';pen.font='25px "Be Vietnam Pro"';pen.fillText('GỬI ĐẾN MỘT HÀNH TRÌNH ĐÁNG NHỚ',600,365)
    pen.fillStyle='#263a35'
    let size=76;do{pen.font=`600 ${size}px "Be Vietnam Pro"`;size-=2}while(pen.measureText(name).width>1000&&size>30)
    pen.fillText(name,600,478)
    pen.font='600 30px "Be Vietnam Pro"';pen.fillText(site.owner.degree,600,535)
    pen.font='26px "Be Vietnam Pro"';pen.fillText(site.owner.faculty,600,578)
    pen.strokeStyle='#b88e4b';pen.lineWidth=2;pen.beginPath();pen.moveTo(390,608);pen.lineTo(810,608);pen.stroke()
    pen.fillStyle='#a44f55';pen.beginPath();pen.arc(600,671,40,0,Math.PI*2);pen.fill()
    pen.fillStyle='#fff7df';pen.font='700 25px "Be Vietnam Pro"';pen.fillText('2026',600,680)
    pen.fillStyle='#746950';pen.font='22px "Be Vietnam Pro"';pen.fillText('25.11.2026 · KỶ VẬT CỦA NGÀY TỐT NGHIỆP',600,744)
    certificateTexture.needsUpdate=true
  }
  drawCertificate(site.owner.name)
  const logoReady=new Promise(resolve=>{
    const image=new Image();image.onload=()=>{certificateLogo=image;drawCertificate(site.owner.name);resolve()};image.onerror=resolve;image.src='/brand/iuh-logo-2025.png'
  })
  function actor(gltf,height=1.8,cast=true){
    const model=cloneSkeleton(gltf.scene),root=new THREE.Group();model.updateMatrixWorld(true)
    const b=new THREE.Box3().setFromObject(model),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3()),s=height/size.y
    model.scale.setScalar(s);model.position.set(-center.x*s,-b.min.y*s,-center.z*s);root.add(model)
    model.traverse(n=>{if(n.isMesh){n.castShadow=cast;n.frustumCulled=false}})
    const mixer=new THREE.AnimationMixer(model)
    const clip=pattern=>gltf.animations.find(a=>pattern.test(a.name))
    const actions={idle:clip(/^idle$/i),sit:clip(/^sit$/i),walk:clip(/^walk$/i),interact:clip(/^interact-right$/i),hold:clip(/^holding-both$/i)}
    for(const key of Object.keys(actions))if(actions[key])actions[key]=mixer.clipAction(actions[key])
    let state=''
    function pose(next){if(state===next)return;actions[state]?.fadeOut(.18);actions[next]?.reset().fadeIn(.18).play();state=next}
    pose('idle');mixer.update(.15)
    const left=model.getObjectByName('arm-left'),right=model.getObjectByName('arm-right')
    return {root,model,mixer,pose,left,right,leftRest:left?.position.clone(),rightRest:right?.position.clone()}
  }
  function diploma(){
    const folder=new THREE.Group();folder.name='Graduation diploma'
    // Thu nhỏ còn ~0,95 đơn vị: bản cũ rộng 1,24 trong khi nhân vật chỉ cao 1,8 nên tấm bằng
    // choán gần nửa người và trông như lơ lửng giữa sân khấu.
    box(folder,m.navy,0,0,0,.95,.68,.055)
    box(folder,m.gold,0,0,.032,.91,.64,.011)
    const page=new THREE.Mesh(new THREE.PlaneGeometry(.86,.59),new THREE.MeshBasicMaterial({map:certificateTexture,toneMapped:false,side:THREE.DoubleSide}))
    page.position.z=.04;folder.add(page)
    // Bìa mở phía sau trang bằng, đủ dày và lớn để nhìn rõ từ hàng ghế.
    const cover=new THREE.Group();cover.position.x=-.475;cover.rotation.y=-.65
    box(cover,m.navy,-.23,0,-.018,.46,.68,.047);box(cover,m.gold,-.23,0,.01,.37,.57,.009)
    box(cover,m.navy,-.23,0,.021,.35,.55,.01);folder.add(cover)
    return folder
  }
  function addCap(a){const hat=new THREE.Group();hat.position.y=1.76;box(hat,m.navy,0,.04,0,.85,.14,.85).rotation.y=Math.PI/4;box(hat,m.gold,.58,-.1,0,.04,.3,.04);a.root.add(hat)}
  const ready=Promise.all([Promise.all(assetNames.map(n=>loader.loadAsync(`/models/people/kenney/${n}.glb`))),logoReady]).then(([models])=>{
    grad=actor(models[0]);addCap(grad);quangKhan(grad,1.8);grad.root.position.set(.2,0,6.4);grad.root.rotation.y=Math.PI;scene.add(grad.root)
    presenter=actor(models[4],1.75);deoMu(presenter,1.75);presenter.root.position.set(-1.85,.92,-7.5);presenter.root.rotation.y=.4;scene.add(presenter.root)
    award=diploma();presenter.root.add(award);award.position.set(0,.58,.47);presenter.pose('hold')
    // Mỗi khán giả là một SkinnedMesh phải tính lại khung xương mỗi khung hình nên đây là phần đắt
    // nhất. Mức đồ hoạ quyết định số hàng (1/2/3 hàng = 6/12/18 khán giả); không truyền thì đoán
    // theo máy cảm ứng như trước.
    const rows=crowdRows??(matchMedia('(pointer: coarse)').matches?2:3)
    for(let row=0;row<rows;row++)for(let side of [-1,1])for(let col=0;col<3;col++){
      const x=side*(2.1+col*2.1),z=.4+row*2.7
      const seat=new THREE.Group();seat.position.set(x,0,z);statics.add(seat)
      box(seat,m.chair,0,.42,0,1.5,.18,1.25,false);box(seat,m.chair,0,1.0,.53,1.5,1.15,.16,false)
      for(const dx of [-.62,.62])box(seat,m.trim,dx,.22,0,.1,.44,1.15,false)
      const a=actor(models[1+(row+col+(side>0?1:0))%4],1.45,false);a.root.position.set(x,.88,z);a.root.rotation.y=Math.PI;scene.add(a.root)
      deoMu(a,1.45)
      a.pose('sit');crowd.push(a)
    }
    // Gộp toàn bộ chi tiết đứng yên (tường, sân khấu, bậc, chậu hoa, ghế) thành vài lượt vẽ.
    // Nhân vật, tấm bằng và pháo giấy nằm ngoài `statics` nên không bị ảnh hưởng.
    optimizeStaticScene(scene,{hall:statics})
    apNoel()
  })
  function reset(){
    sequence=null;progress=0;applauding=false;confetti.reset()
    crowd.forEach(a=>{a.root.position.y=.88;a.pose('sit');a.mixer.update(.15);if(a.left)a.left.position.copy(a.leftRest);if(a.right)a.right.position.copy(a.rightRest)})
    if(grad){grad.root.position.set(.2,0,6.4);grad.root.rotation.y=Math.PI;grad.root.rotation.x=0;grad.pose('idle')}
    if(presenter){presenter.root.position.set(-1.85,.92,-7.5);presenter.root.rotation.y=.4;presenter.pose('hold')}
    if(award){presenter.root.add(award);award.position.set(0,.58,.47);award.rotation.set(0,0,0);award.visible=true}
  }
  function receive(celebrate=true){
    grad.root.add(award);award.position.set(0,.58,.49);award.rotation.set(0,0,0)
    grad.pose('hold');presenter.pose('idle')
    if(celebrate){applauding=true;confetti.burst();onAward()}
  }
  function start(name,done,playback){
    reset();drawCertificate(name)
    // Walking and receiving the diploma are the story itself. Reduced motion
    // keeps the camera and crowd still, but follows this same ceremony timeline.
    const timing=ceremonyTimeline(playback?.duration)
    const startedAt=Number.isFinite(playback?.startedAt)?playback.startedAt:performance.timeOrigin+performance.now()
    sequence={startedAt,timing,done,phase:'waiting',from:new THREE.Vector3()}
  }
  function skip(){
    if(!sequence)return
    const done=sequence.done;sequence=null;progress=1;applauding=false;confetti.reset()
    grad.root.position.set(.2,.92,-6.55);grad.root.rotation.set(0,0,0);receive(false);grad.mixer.update(.2)
    presenter.root.position.set(-1.85,.92,-7.5);presenter.root.rotation.y=.4
    done?.()
  }
  const endPoint=new THREE.Vector3(),ease=t=>t*t*(3-2*t)
  const between=(elapsed,a,b)=>THREE.MathUtils.clamp((elapsed-a)/(b-a),0,1)
  function stairHeight(z){
    let height=0
    for(let i=0;i<4;i++)height+=.23*THREE.MathUtils.smoothstep(-z,3.24+i*.36-.09,3.24+i*.36+.16)
    return height
  }
  function update(dt,now){
    if(!grad)return
    const animateActors=!reduced||!!sequence
    if(sequence){
      const elapsed=Math.max(0,(performance.timeOrigin+now-sequence.startedAt)/1000),t=sequence.timing
      progress=Math.min(1,elapsed/t.end)
      if(elapsed<t.walk){
        sequence.phase='waiting';grad.pose('idle')
      }else if(elapsed<t.stairs){
        sequence.phase='walk';grad.pose('walk')
        grad.root.position.set(.2,0,THREE.MathUtils.lerp(6.4,-3.05,between(elapsed,t.walk,t.stairs)))
      }else if(elapsed<t.onStage){
        sequence.phase='stairs';grad.pose('walk')
        const z=THREE.MathUtils.lerp(-3.05,-4.8,between(elapsed,t.stairs,t.onStage))
        grad.root.position.set(.2,stairHeight(z),z)
      }else if(elapsed<t.atPresenter){
        sequence.phase='approach';grad.pose('walk')
        const p=between(elapsed,t.onStage,t.atPresenter)
        grad.root.position.set(.2,.92,THREE.MathUtils.lerp(-4.8,-6.55,p))
        grad.root.rotation.y=THREE.MathUtils.lerp(Math.PI,0,ease(between(p,.5,1)))
      }else{
        grad.root.position.set(.2,.92,-6.55);grad.root.rotation.y=0
        if(elapsed<t.handoff){
          sequence.phase='presenter'
          grad.pose('idle')
          const p=ease(between(elapsed,t.presenter,t.handoff-.35))
          presenter.root.position.set(THREE.MathUtils.lerp(-1.85,-1.35,p),.92,THREE.MathUtils.lerp(-7.5,-6.62,p))
          presenter.root.rotation.y=.5
          presenter.pose(elapsed>=t.presenter&&p<1?'walk':'hold')
          grad.root.rotation.x=.11*Math.sin(Math.PI*between(elapsed,t.atPresenter,t.presenter+.6))
        }else if(elapsed<t.award){
          if(sequence.phase!=='handoff'){
            sequence.phase='handoff';scene.updateMatrixWorld(true);scene.attach(award);sequence.from.copy(award.position)
            presenter.pose('interact');grad.pose('hold')
          }
          grad.root.rotation.x=0
          grad.root.updateWorldMatrix(true,false);endPoint.set(0,.58,.49);grad.root.localToWorld(endPoint)
          const p=ease(between(elapsed,t.handoff,t.award))
          award.position.copy(sequence.from).lerp(endPoint,p);award.position.y+=Math.sin(p*Math.PI)*.16
          award.rotation.set(0,(1-p)*.4,0)
        }else{
          if(sequence.phase!=='received'){sequence.phase='received';receive()}
          const p=ease(between(elapsed,t.award,t.award+.9))
          presenter.root.position.set(THREE.MathUtils.lerp(-1.35,-1.85,p),.92,THREE.MathUtils.lerp(-6.62,-7.5,p))
          presenter.root.rotation.y=.4
        }
      }
      if(elapsed>=t.end){const done=sequence.done;sequence=null;done?.()}
    }
    if(animateActors){grad.mixer.update(dt);presenter.mixer.update(dt)}
    // Hoạt ảnh ngồi của khán giả rất tĩnh, cập nhật 24 lần/giây là đủ và nhìn không khác gì 60.
    crowdClock+=dt
    const crowdStep=crowdClock>=1/24?crowdClock:0
    if(crowdStep)crowdClock=0
    crowd.forEach((a,i)=>{
      if(!reduced&&crowdStep)a.mixer.update(crowdStep)
      if(applauding&&a.left&&a.right){
        const pulse=reduced ? .85 : .5+.65*Math.pow(.5+.5*Math.sin(now*.024+i*.9),2)
        a.left.rotation.set(-1.65,-.1,-pulse);a.right.rotation.set(-1.65,.1,pulse)
        a.left.position.y=a.leftRest.y+.022;a.right.position.y=a.rightRest.y+.022
        if(!reduced)a.root.position.y=.88+.018*Math.sin(now*.012+i)
      }
    })
    confetti.update(dt)
  }
  return {scene,ready,reset,start,skip,update,
    setNoel(on){noelOn=!!on;apNoel()},
    get noelStats(){return {on:noelOn,trangPhuc:doNoel.length,...hallNoel.stats()}},
    noelReady:hallNoel.ready,get phase(){return sequence?.phase||(progress===1?'complete':'waiting')},get progress(){return progress},get certificate(){return certificate.toDataURL('image/png')}}
}
