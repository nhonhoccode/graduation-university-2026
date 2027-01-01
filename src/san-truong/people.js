import * as THREE from '../so3d/three.module.min.js'
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from './vendor/utils/SkeletonUtils.js'
import { khanNoel, muNoel } from './noel.js'

// Lối đi bộ chỉ nằm trong khuôn viên, tránh các khối nhà và mặt hồ.
export function createPeople(scene, buildings, reduced = false) {
  const loader = new GLTFLoader(), actors = [], stationary = [], keys = new Set()
  // Trang phục Noel. Gắn vào `wrap` chứ không vào model: wrap đã co theo chiều cao thật nên mũ
  // ăn đúng tỉ lệ, y hệt cách mũ tốt nghiệp của nhân vật chính được gắn.
  const doNoel = []
  let noelOn = false
  const apNoel = () => { for (const vat of doNoel) vat.visible = noelOn }
  const deoMu = (wrap, height) => { const mu = muNoel(height); mu.visible = noelOn; wrap.add(mu); doNoel.push(mu) }
  const quangKhan = (wrap, height) => { const k = khanNoel(height); k.visible = noelOn; wrap.add(k); doNoel.push(k) }
  const player = new THREE.Group(); player.position.set(0, floor(0,22), 22); scene.add(player)
  const ring = new THREE.Mesh(new THREE.RingGeometry(.53, .68, 32), new THREE.MeshBasicMaterial({ color: '#d26e83', side: THREE.DoubleSide, transparent: true, opacity: .9 }))
  ring.rotation.x = -Math.PI / 2; ring.position.y = .04; player.add(ring); ring.visible = false
  let hero = null, enabled = false, route = [], onArrival = null
  const velocity = new THREE.Vector2()
  let lean = 0
  // TURN_RATE 12 và ACCELERATION 18 làm nhân vật quay phắt và vọt đi ngay từ khung đầu.
  // Nới ra cho mềm; CORNER_SLOW là mức chậm lại khi hướng đi lệch nhiều so với hướng đang quay mặt:
  // không có nó thì tới mỗi khúc cua nhân vật vẫn chạy hết tốc rồi xoay người một phát, nhìn rất gắt.
  // Nhân vật cao khoảng 2,0 đơn vị (makeActor 2,45 × wrap 0,82).
  // Clip "walk" của bộ Kenney chỉ dài 0,667 giây cho trọn một chu kỳ bước. Nhịp phát càng cao thì
  // chu kỳ càng ngắn, tới mức mắt không đọc ra là bước chân nữa mà thành rung giật — nhất là trên
  // máy khung hình thấp, mỗi khung clip nhảy một đoạn dài. Nên giữ nhịp quanh 1,0 và chọn tốc độ
  // đi khớp với nó, thay vì ép chân chạy theo tốc độ đi.
  const WALK_SPEED = 2.6, TURN_RATE = 8.5, ACCELERATION = 11, CORNER_SLOW = .34, LEAN = .16
  const STRIDE_SPEED = 2.6, STRIDE_MIN = .55, STRIDE_MAX = 1.15
  const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a))
  let lastStepSpeed=0
  // Đồng hồ đếm lúc nhân vật chính đứng yên, để thỉnh thoảng cho một cử chỉ nhỏ.
  let idleFor=0,nextGesture=7+Math.random()*9
  const status = { blocked: false, attempting: false }
  const limit = { minX: -42, maxX: 42, minZ: -35, maxZ: 32 }

  function allowed(x, z) {
    if (x < limit.minX || x > limit.maxX || z < limit.minZ || z > limit.maxZ) return false
    const gardenEdge=Math.hypot(x,z-6)
    if(gardenEdge>14.4&&gardenEdge<15.4&&Math.abs(x)>2.5)return false
    if (buildings.some(b => Math.abs(x-b.x) < b.w/2+.8 && Math.abs(z-b.z) < b.d/2+.8)) return false
    if (((x+7.7)/4.45)**2 + ((z-12.4)/3.15)**2 < 1) return false // hồ
    if (Math.hypot(x+8.1,z+.8) < 2.9 || Math.hypot(x-7.9,z+.3) < 2.6) return false
    return true
  }
  function floor(x,z) {
    const localZ=Math.abs(z-6)
    if(Math.abs(x)<2.7&&localZ>=14.4&&localZ<=17.4)return -1.04+(17.4-localZ)/3*1.09
    return Math.hypot(x,z-6) < 14.45 ? .05 : -1.04
  }
  function makeActor(gltf, height=2.3) {
    const model = cloneSkeleton(gltf.scene), wrap = new THREE.Group()
    model.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3())
    const scale = height / Math.max(size.y,.01)
    model.scale.setScalar(scale); model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale)
    model.traverse(node => { if (node.isMesh) { node.castShadow = true; node.frustumCulled = false } })
    wrap.add(model)
    // Nhân vật chibi có đầu và thân rộng; thu cả mô hình lẫn phụ kiện cho hợp tỉ lệ sân trường.
    wrap.scale.setScalar(.82)
    const mixer = new THREE.AnimationMixer(model)
    // Các clip đứng, đi và cử chỉ nằm sẵn trong từng mẫu chibi.
    const idle = gltf.animations.find(clip => /(?:^|\|)Idle$/i.test(clip.name))
    const walk = gltf.animations.find(clip => /(?:^|\|)Walk$/i.test(clip.name))
    const wave = gltf.animations.find(clip => /^(wave|interact-right)$/i.test(clip.name))
    const interact = gltf.animations.find(clip => /^(interact|interact-right)$/i.test(clip.name))
    // Mấy cử chỉ ngắn cho lúc đứng không: gật đầu, với tay, nhặt đồ. Bộ Kenney có sẵn trong file.
    const gesture = name => gltf.animations.find(clip => new RegExp(`^${name}$`, 'i').test(clip.name))
    const emotes = { yes: gesture('emote-yes'), no: gesture('emote-no'), pick: gesture('pick-up') }
    const actions = { idle: idle && mixer.clipAction(idle), walk: walk && mixer.clipAction(walk), wave: wave && mixer.clipAction(wave), interact: interact && mixer.clipAction(interact) }
    for (const [name, clip] of Object.entries(emotes)) if (clip) actions[name] = mixer.clipAction(clip)
    for (const name of ['interact', 'yes', 'no', 'pick']) {
      if (!actions[name]) continue
      actions[name].setLoop(THREE.LoopOnce, 1); actions[name].clampWhenFinished = true
    }
    let state = ''
    function pose(next, speed=1) {
      if(actions.walk)actions.walk.setEffectiveTimeScale(speed)
      if (state === next) return
      if (isGesture(state) && next !== state) clearPending()
      if (actions[state]) actions[state].fadeOut(.18)
      if (actions[next]) actions[next].reset().fadeIn(.18).play()
      state = next
    }
    // Cử chỉ chỉ chạy một lượt rồi tự về idle. Đang đi hay đang làm việc khác thì bỏ qua, không
    // cắt ngang: cử chỉ là thứ trang trí, không được giành chỗ của thao tác người xem.
    // Chỉ gật và lắc đầu cho lúc đứng không: "pick-up" là động tác cúi nhặt, không có gì để nhặt
    // thì nhìn như đang mò dưới đất; "interact-right" là với tay, cũng vô duyên nếu đứng một mình.
    const EMOTES = ['yes', 'no']
    const GESTURES = ['yes', 'no', 'pick', 'wave', 'interact']
    const isGesture = name => GESTURES.includes(name)
    // fadeOut xong thì three.js tắt hẳn action (enabled = false) và 'finished' không bao giờ phát.
    // Treo listener rồi quên như bản trước là mỗi lần người xem bấm WASD giữa một cử chỉ lại bỏ lại
    // một listener trong mixer. Giữ đúng một listener, tự tháo cả khi cử chỉ bị cắt ngang.
    let pending = null
    function clearPending() {
      if (!pending) return
      mixer.removeEventListener('finished', pending)
      pending = null
    }
    function emote(name = EMOTES[Math.floor(Math.random() * EMOTES.length)]) {
      const action = actions[name]
      if (!action || state !== 'idle') return 0
      pose(name)
      clearPending()
      pending = event => {
        if (event.action !== action) return
        clearPending()
        if (state === name) pose('idle')
      }
      mixer.addEventListener('finished', pending)
      return action.getClip().duration
    }
    pose('idle')
    // Lệch pha ngẫu nhiên: không có nó thì cả sân cùng thở, cùng nhún một nhịp như rô-bốt.
    mixer.update(.25 + Math.random() * 2)
    return { wrap, model, mixer, pose, emote, actions, get state(){return state}, get gesturing(){return isGesture(state)} }
  }
  const ready = Promise.all([
    loader.loadAsync('/models/people/kenney/character-male-d.glb'),
    loader.loadAsync('/models/people/kenney/character-male-e.glb'),
    loader.loadAsync('/models/people/kenney/character-female-b.glb'),
    loader.loadAsync('/models/people/kenney/character-female-e.glb'),
    loader.loadAsync('/models/people/kenney/character-male-c.glb'),
    loader.loadAsync('/models/map/bicycle.glb'),
  ]).then(([suit, casual, dress, jeans, guardModel, bicycle]) => {
    hero = makeActor(suit,2.45); player.add(hero.wrap)
    // Mũ tốt nghiệp là một phần riêng, gắn trên nhân vật chính.
    const hat = new THREE.Group(), dark = new THREE.MeshStandardMaterial({color:'#26324c'}), tassel = new THREE.MeshStandardMaterial({color:'#e9bb5f'})
    hat.position.y = 2.4
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.5,.54,.16,12),dark); hat.add(cap)
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.32,.09,1.32),dark);top.position.y=.12;top.rotation.y=Math.PI/4;hat.add(top)
    const cord = new THREE.Mesh(new THREE.BoxGeometry(.035,.38,.035),tassel);cord.position.set(.7,-.02,0);hat.add(cord)
    hero.wrap.add(hat)
    // Nhân vật chính giữ mũ cử nhân — đây là lễ tốt nghiệp của mình — nên nhận khăn quàng đỏ
    // thay cho mũ Noel. Chồng hai cái mũ lên nhau thì hỏng cả hai.
    quangKhan(hero.wrap, 2.45)
    function stand(model,x,z,angle=0,height=2.15,y=floor(x,z)){
      const actor=makeActor(model,height);deoMu(actor.wrap,height);actor.wrap.position.set(x,y,z);actor.wrap.rotation.y=angle;scene.add(actor.wrap);stationary.push(actor);return actor
    }
    // Bác bảo vệ hướng dẫn xe ở lối vào, cạnh chiếc xe đạp chờ qua cổng.
    // Không đặt cứng pose('wave'): bộ mẫu Kenney không có clip tên "wave", cái khớp được là
    // "interact-right" — cùng một clip với "interact", mà clipAction trả về CÙNG MỘT action cho
    // cùng clip. Action đó đã bị đặt LoopOnce + clampWhenFinished, nên sau 0,667 giây bác đứng
    // đơ vĩnh viễn, không vẫy cũng không còn nhịp idle. Để bác idle, hệ thống cử chỉ sẽ cho vẫy.
    const guard=stand(guardModel,-11.5,30.5,.8)
    guard.wait=1.5
    const bike=bicycle.scene.clone(true);bike.updateMatrixWorld(true)
    const bikeBox=new THREE.Box3().setFromObject(bike),bikeSize=bikeBox.getSize(new THREE.Vector3()),bikeCenter=bikeBox.getCenter(new THREE.Vector3()),bikeScale=1.55/Math.max(bikeSize.x,bikeSize.z)
    bike.scale.setScalar(bikeScale);bike.position.set(-bikeCenter.x*bikeScale,-bikeBox.min.y*bikeScale,-bikeCenter.z*bikeScale)
    const bikeHolder=new THREE.Group();bikeHolder.position.set(-9.3,floor(-9.3,30),30);bikeHolder.rotation.y=.7;bikeHolder.add(bike);scene.add(bikeHolder)
    // Hai đôi bạn đi cạnh nhau trên cùng một lộ trình, không tản ra riêng lẻ.
    const walks=[
      {path:[[-14,20],[-9,21]],members:[[casual,0,0],[jeans,1.2,.3]]},
      {path:[[12,21],[17,19]],members:[[dress,0,0],[casual,1.1,.4]]},
    ]
    walks.forEach(({path,members},group)=>members.forEach(([model,dx,dz])=>{
      const actor=makeActor(model,2.15);deoMu(actor.wrap,2.15);scene.add(actor.wrap)
      actor.path=path.map(([x,z])=>[x+dx,z+dz]);actor.offset=group*1.7;actors.push(actor)
      actor.wrap.position.set(actor.path[0][0],floor(...actor.path[0]),actor.path[0][1])
    }))
    // Một nhóm chờ ngay trước cửa thang máy nhà V.
    stand(jeans,-17.8,-22.8,Math.PI)
    stand(casual,-16.2,-21.9,Math.PI)
    apNoel()

  })

  function routeTo(tx,tz) {
    // BFS trên lưới nhỏ, sau đó gộp các đoạn thẳng có tầm nhìn thông suốt.
    const width=85,height=68,toIndex=(x,z)=>(z+35)*width+(x+42)
    const clear=(a,b)=>{const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*5);for(let j=1;j<=n;j++){const t=j/n;if(!allowed(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}return true}
    const lattice=(x,z)=>{
      const options=[]
      for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
        const point={x:Math.round(x)+dx,z:Math.round(z)+dz}
        if(allowed(point.x,point.z)&&clear({x,z},point))options.push(point)
      }
      options.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))
      return options[0]
    }
    const source=lattice(player.position.x,player.position.z),destination=lattice(tx,tz)
    if(!source||!destination)return []
    const start=toIndex(source.x,source.z),goal=toIndex(destination.x,destination.z)
    const previous=new Int32Array(width*height).fill(-1),queue=new Int32Array(width*height)
    let head=0,tail=0;queue[tail++]=start;previous[start]=start
    while(head<tail&&previous[goal]===-1){
      const index=queue[head++],x=index%width-42,z=Math.floor(index/width)-35
      for(const [dx,dz] of [[0,-1],[1,0],[-1,0],[0,1]]){
        const nx=x+dx,nz=z+dz
        if(!allowed(nx,nz))continue
        const n=toIndex(nx,nz);if(previous[n]!==-1)continue
        previous[n]=index;queue[tail++]=n
      }
    }
    if(previous[goal]===-1)return []
    const cells=[];for(let p=goal;p!==start;p=previous[p])cells.push({x:p%width-42,z:Math.floor(p/width)-35})
    cells.reverse();cells.push({x:tx,z:tz})
    cells.unshift(source)
    const result=[];let origin={x:player.position.x,z:player.position.z},i=0
    while(i<cells.length){let end=i;while(end+1<cells.length&&clear(origin,cells[end+1]))end++;origin=cells[end];result.push(origin);i=end+1}
    // Bo hai lượt: lượt đầu cắt góc thành một đoạn vát, lượt sau cắt tiếp hai góc vừa sinh ra,
    // thành ra một cung ngắn gồm bốn đoạn. Mỗi lượt vẫn tự kiểm tra điểm mới có đi được không.
    const here={x:player.position.x,z:player.position.z}
    return round(round(result,here,clear),here,clear)
  }
  // BFS chỉ đi 4 hướng trên lưới nên đường rút gọn vẫn chỉ gồm các đoạn 0°, 45°, 90°: tới góc nào
  // nhân vật cũng phải bẻ lái một nhát. Cắt mỗi góc thành hai điểm để thành khúc cua ngắn, nhờ đó
  // thân người xoay dần thay vì giật. Điểm cắt nào rơi ra ngoài vùng đi được thì giữ nguyên góc cũ.
  function round(points,start,clear){
    if(points.length<3)return points
    const out=[points[0]]
    for(let i=1;i<points.length-1;i++){
      const prev=i===1?start:points[i-1],corner=points[i],next=points[i+1]
      const cut=(from,to,t)=>({x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t})
      // Cắt tối đa 2,2 đơn vị mỗi bên, và không quá 1/3 đoạn để đoạn ngắn không bị cắt mất hút.
      const share=(a,b)=>Math.min(1/3,2.2/Math.max(.001,Math.hypot(a.x-b.x,a.z-b.z)))
      const a=cut(corner,prev,share(corner,prev)),b=cut(corner,next,share(corner,next))
      if(allowed(a.x,a.z)&&allowed(b.x,b.z)&&clear(a,b))out.push(a,b)
      else out.push(corner)
    }
    out.push(points[points.length-1])
    return out
  }
  function move(dx,dz,dt){
    const p=player.position
    let moved=false;status.blocked=false
    // Giữ tốc độ theo thời gian thực khi FPS thấp, kiểm tra va chạm từng bước nhỏ.
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)*dt/.18)),step=dt/steps
    for(let i=0;i<steps;i++){
      const nx=p.x+dx*step,nz=p.z+dz*step
      if(allowed(nx,p.z)){p.x=nx;moved ||= Math.abs(dx)>0}else status.blocked=true
      if(allowed(p.x,nz)){p.z=nz;moved ||= Math.abs(dz)>0}else status.blocked=true
    }
    return moved
  }
  function update(dt,now,theta){
    dt=Math.min(Math.max(dt,0),.08)
    let moving=false;status.attempting=false;status.blocked=false
    if(enabled&&hero){
      const oldX=player.position.x,oldZ=player.position.z
      let horizontal=(keys.has('right')?1:0)-(keys.has('left')?1:0),vertical=(keys.has('down')?1:0)-(keys.has('up')?1:0)
      if(horizontal||vertical){
        status.attempting=true
        route=[];onArrival=null
        const len=Math.hypot(horizontal,vertical);horizontal/=len;vertical/=len
        const dx=(Math.cos(theta)*horizontal+Math.sin(theta)*vertical)*WALK_SPEED,dz=(-Math.sin(theta)*horizontal+Math.cos(theta)*vertical)*WALK_SPEED
        const blend=1-Math.exp(-dt*ACCELERATION)
        velocity.x+=(dx-velocity.x)*blend;velocity.y+=(dz-velocity.y)*blend
        moving=move(velocity.x,velocity.y,dt)
      } else if(route.length){
        status.attempting=true
        // Consume each waypoint within this frame, retaining the leftover time.
        // A waypoint must never insert an idle frame or restart the walking clip.
        let remaining=dt
        for(let count=0;route.length&&remaining>0&&count<12;count++){
          const point=route[0],dx=point.x-player.position.x,dz=point.z-player.position.z,d=Math.hypot(dx,dz)
          if(d<.04){route.shift();continue}
          // Lệch hướng càng nhiều thì đi càng chậm, để thân người kịp xoay theo trước khi bước tiếp.
          const facing=hero.wrap.rotation.y,error=Math.abs(wrapAngle(Math.atan2(dx,dz)-facing))
          const pace=WALK_SPEED*THREE.MathUtils.clamp(Math.cos(error),CORNER_SLOW,1)
          const step=Math.min(remaining,d/pace)
          const advanced=move(dx/d*pace,dz/d*pace,step)
          moving=advanced||moving;remaining-=step
          if(!advanced){route=[];onArrival=null;break}
          if(d<=pace*step+.001)route.shift()
        }
        velocity.set(0,0)
        if(!route.length&&onArrival){const done=onArrival;onArrival=null;done()}
      }else{
        velocity.multiplyScalar(Math.exp(-dt*26))
        if(velocity.lengthSq()>.0025)moving=move(velocity.x,velocity.y,dt)
        else velocity.set(0,0)
      }
      const dx=player.position.x-oldX,dz=player.position.z-oldZ,speed=dt?Math.hypot(dx,dz)/dt:0
      if(speed>.03){
        const angle=Math.atan2(dx,dz),current=hero.wrap.rotation.y
        const difference=wrapAngle(angle-current)
        const turn=difference*(1-Math.exp(-dt*TURN_RATE))
        hero.wrap.rotation.y+=turn
        // Nghiêng người nhẹ về phía đang cua rồi trả lại — đủ để cú rẽ không còn cảm giác xoay cứng.
        lean+=(THREE.MathUtils.clamp(difference,-1,1)*LEAN-lean)*(1-Math.exp(-dt*7))
      }else lean+=(0-lean)*(1-Math.exp(-dt*7))
      hero.wrap.rotation.z=lean
      // Smooth only the height transition: ring stays on the actual ground.
      const targetY=floor(player.position.x,player.position.z)
      player.position.y+= (targetY-player.position.y)*(1-Math.exp(-dt*18))
      ring.position.y=targetY-player.position.y+.04
      lastStepSpeed+=(speed-lastStepSpeed)*(1-Math.exp(-dt*18))
      const standing=!(moving||lastStepSpeed>.15)
      // Đang làm cử chỉ thì để nó chạy hết; ép về idle mỗi khung thì cử chỉ chết ngay khung sau.
      if(!standing)hero.pose('walk',THREE.MathUtils.clamp(lastStepSpeed/STRIDE_SPEED,STRIDE_MIN,STRIDE_MAX))
      else if(!hero.gesturing)hero.pose('idle')
      // Đứng không quá lâu thì làm một cử chỉ nhỏ rồi thôi. Không bật khi giảm chuyển động: đây là
      // trang trí chứ không phải phản hồi cho thao tác của người xem.
      if(reduced||!standing)idleFor=0
      else{
        idleFor+=dt
        if(idleFor>nextGesture){idleFor=0;nextGesture=7+Math.random()*9;hero.emote()}
      }
    } else if(hero) hero.pose('idle')
    // Luôn cập nhật hoạt ảnh của nhân vật chính, kể cả khi máy bật "giảm chuyển động".
    // Bước chân là phản hồi trực tiếp cho thao tác của chính người xem, không phải chuyển động nền.
    // Tắt nó đi thì nhân vật trượt trên đất với đôi chân đóng băng — trông hỏng chứ không phải dịu hơn.
    // Các nhân vật phụ đi lại quanh sân vẫn tắt, vì đó mới là chuyển động nền.
    if(hero)hero.mixer.update(dt)
    if(!reduced)stationary.forEach(actor=>{
      // Mỗi người một nhịp riêng: cả hàng cùng vẫy tay một lúc thì nhìn ra ngay là máy phát.
      actor.wait=(actor.wait??(5+Math.random()*12))-dt
      // Người đứng chờ thì vẫy tay hoặc gật đầu — họ đang nói chuyện với nhau, với tay là hợp cảnh.
      if(actor.wait<=0){actor.wait=6+Math.random()*13;actor.emote?.(Math.random()>.45?'wave':'yes')}
      actor.mixer.update(dt)
    })
    actors.forEach(actor=>{
      const a=actor.path[0],b=actor.path[1],length=Math.hypot(b[0]-a[0],b[1]-a[1])
      actor.distance=(actor.distance||0)+dt*1.05
      const phase=actor.distance%(length*2),direction=phase<length?1:-1,t=direction>0?phase/length:2-phase/length
      const x=THREE.MathUtils.lerp(a[0],b[0],t),z=THREE.MathUtils.lerp(a[1],b[1],t)
      if(!reduced&&allowed(x,z)){
        actor.wrap.position.set(x,floor(x,z),z)
        const angle=Math.atan2((b[0]-a[0])*direction,(b[1]-a[1])*direction),current=actor.wrap.rotation.y
        actor.wrap.rotation.y+=Math.atan2(Math.sin(angle-current),Math.cos(angle-current))*(1-Math.exp(-dt*9))
        actor.pose('walk',.6);actor.mixer.update(dt)
      }
    })
  }
  return {
    ready,player,status,update,floor,allowed,
    get guardState(){return stationary[0]?.state??null},
    setNoel(on){noelOn=!!on;apNoel()},
    get noelStats(){return {on:noelOn,trangPhuc:doNoel.length}},
    get hero(){return hero},
    get route(){return route},
    get heading(){return hero?.wrap.rotation.y||0},
    enable(value){enabled=value;ring.visible=value;keys.clear();velocity.set(0,0);if(!value){route=[];onArrival=null}},
    key(direction,down){down?keys.add(direction):keys.delete(direction)},
    clearKeys(){keys.clear();velocity.set(0,0)},
    stop(){keys.clear();velocity.set(0,0);lastStepSpeed=0;route=[];onArrival=null;status.blocked=false;status.attempting=false;hero?.pose('idle')},
    goTo(x,z,done){
      if(!allowed(x,z))return false
      keys.clear();velocity.set(0,0);const next=routeTo(x,z)
      if(!next.length)return false
      // Trước đây giảm chuyển động thì dịch chuyển tức thời tới nơi. Nhưng đi bộ là phản hồi trực
      // tiếp cho cú bấm của chính người xem, giống hệt lúc giữ WASD — và lúc đó vẫn đi bộ bình thường.
      // Nên bỏ nhánh tele, để nhân vật đi tới như mọi khi.
      route=next;onArrival=done||null;return true
    },
    goToStage(done){
      // Đưa người chơi đến cửa Nhà E; nội thất hội trường được mở ở cảnh riêng.
      return this.goTo(0,-11.1,done)
    },
  }
}
