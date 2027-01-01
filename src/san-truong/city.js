import * as THREE from '../so3d/three.module.min.js'
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from './vendor/utils/SkeletonUtils.js'
import { boLuongTu } from './bo-luong-tu.js'

// Thành phố là mô hình tạo hình; các khối IUH được sắp theo sơ đồ tham khảo.
export function createCity(scene, garden) {
  const city = new THREE.Group(); scene.add(city)
  const loader=new GLTFLoader()
  const treeSlots=[], greenTreeSlots=[], benchSlots=[], bicycleSlots=[]
  // Cây trong khuôn viên đung đưa và vài chiếc xe chạy ngoài đường: sân trường tĩnh quá thì nhìn
  // như ảnh chụp chứ không ra một buổi chiều đang diễn ra.
  const swayers=[], traffic=[], trafficGroup=new THREE.Group()
  // Mô hình tải một lần; bản sao giữ nguyên vật liệu, căn đáy theo mặt đất.
  function fitted(source,size,axis='height',removeMaterials=[],tints={},skinned=false){
    const model=skinned?cloneSkeleton(source):source.clone(true),removed=[]
    model.traverse(node=>{
      if(!node.isMesh)return
      if(removeMaterials.includes(node.material?.name)){removed.push(node);return}
      if(tints[node.material?.name]){node.material=node.material.clone();node.material.color.set(tints[node.material.name])}
      node.castShadow=false;node.receiveShadow=true
    })
    for(const node of removed)node.removeFromParent()
    model.updateMatrixWorld(true)
    const bounds=new THREE.Box3().setFromObject(model),dimensions=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3())
    const dimension=axis==='height'?dimensions.y:Math.max(dimensions.x,dimensions.z)
    const scale=size/Math.max(dimension,.001),holder=new THREE.Group()
    model.scale.setScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);holder.add(model)
    return holder
  }
  function replaceSlots(name,slots,size,axis='height',removeMaterials=[],tints={}){
    loader.load(`/models/map/${name}.glb`,gltf=>{
      for(const slot of slots){const model=fitted(gltf.scene,size*(slot.userData.assetScale||1),axis,removeMaterials,tints);model.rotation.y=slot.userData.assetRotation||0;slot.clear();slot.add(model)}
    },undefined,error=>console.warn(`Không tải được mô hình ${name}`,error))
  }
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...extra })
  const m = {
    dark: material('#182b3a'), blue: material('#31588f'), sky: material('#69aa95'),
    white: material('#fff6e8'), ivory: material('#f4e7d1'), cream: material('#e8cbaa'),
    warm: material('#e5a397'), sand: material('#ddc3a0'), pink: material('#d9788f'),
    terracotta: material('#ae584e'), clay: material('#596961'), sage: material('#82ae84'),
    green: material('#4d9968'), greenDark: material('#28664d'), land: material('#91b391'),
    campus: material('#e6ddcb'), road: material('#91968b'), water: material('#438f84', { roughness: .32, metalness: .08 }),
    waterLight: material('#b7e1d0', { transparent: true, opacity: .7 }),
    glass: material('#427b73', { roughness: .34, metalness: .12 }), light: material('#fff4e6', { emissive: '#ffb8d5', emissiveIntensity: .45 }),
    gold: material('#d7ac5d'),
  }
  const boxGeo = new THREE.BoxGeometry(1,1,1), orbGeo = new THREE.IcosahedronGeometry(1, 1)
  function box(parent, mat, x,y,z,w,h,d, shadow = true) {
    const o = new THREE.Mesh(boxGeo,mat); o.position.set(x,y,z); o.scale.set(w,h,d); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o
  }
  function orb(parent, mat, x,y,z,sx,sy=sx,sz=sx, shadow=true) {
    const o = new THREE.Mesh(orbGeo,mat); o.position.set(x,y,z); o.scale.set(sx,sy,sz); o.castShadow = shadow; parent.add(o); return o
  }
  function disc(parent,mat,x,y,z,radius,height) {
    const o=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,40),mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o
  }
  let seed = 11112026
  function rnd(){ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296 }

  // Nền đô thị là bản phác hình khối, đủ rộng để cú máy từ trên cao có ngữ cảnh.
  box(city,m.land,0,-3.5,0,360,1.5,360,false)
  for (let k = -144; k <= 144; k += 24) {
    box(city,m.road,k,-2.72,0,4.2,.08,360,false)
    box(city,m.road,0,-2.71,k,360,.08,4.2,false)
  }
  // Một dải nước uốn cong tạo không khí sông thành phố, không biểu diễn bản đồ địa lý.
  const river = new THREE.Shape(); river.moveTo(-172,-180); river.bezierCurveTo(-124,-125,-178,-65,-137,-10)
  river.bezierCurveTo(-100,40,-153,98,-125,180); river.lineTo(-98,180)
  river.bezierCurveTo(-129,92,-75,43,-112,-13); river.bezierCurveTo(-150,-70,-99,-122,-145,-180); river.closePath()
  const riverMesh = new THREE.Mesh(new THREE.ShapeGeometry(river,40),m.water); riverMesh.rotation.x=-Math.PI/2; riverMesh.position.y=-2.6; city.add(riverMesh)
  // Hình kênh khai ở đây chứ không ở chỗ dựng mặt kênh phía dưới: phần rải cây và cột cần biết
  // vùng nước trước khi tới đoạn đó, để ở dưới là đọc biến chưa khởi tạo.
  const canal=new THREE.Shape();canal.moveTo(50,-66);canal.bezierCurveTo(47,-30,53,5,50,66)
  canal.lineTo(63,66);canal.bezierCurveTo(67,8,60,-30,64,-66);canal.closePath()
  for(const z of [-96,0,96]) { box(city,m.white,-130,-1.8,z,38,1.4,5,false); box(city,m.blue,-130,-.95,z-2.3,38,.3,.25,false); box(city,m.blue,-130,-.95,z+2.3,38,.3,.25,false) }

  // Nhà phố hẹp, mái bằng xen mái ngói, có khoảng sân và cây giữa các dãy.
  const cityPalette=[m.white,m.ivory,m.ivory,m.cream,m.cream,m.sand,m.warm,m.sage]
  const roofPalette=[m.clay,m.clay,m.ivory,m.terracotta,m.sage]
  const blockGroups=new Map(), treeGroups=new Map(), detailGroups=new Map()
  function record(group,mat,x,y,z,w,h,d){if(!group.has(mat))group.set(mat,[]);group.get(mat).push({x,y,z,w,h,d})}

  // Nhà phố và cây giờ là mẫu GLB thật chứ không còn là hộp vuông. Mỗi mẫu được nướng sẵn thành
  // hình học ở gốc toạ độ tâm-đáy rồi dựng bằng InstancedMesh, nên cả nghìn căn vẫn chỉ vài lượt vẽ.
  // Mẫu nhà lấy từ Kenney City Kit (CC0), xem docs/nguon-mo-hinh-map.md.
  const modelConfig=new Map(), modelSlots=new Map()
  function recordModel(key,config,item){
    if(!modelConfig.has(key))modelConfig.set(key,config)
    if(!modelSlots.has(key))modelSlots.set(key,[])
    modelSlots.get(key).push(item)
  }
  // Tách mẫu thành từng phần (mesh + material); mẫu Kenney chỉ có một phần, cây có thân và tán riêng.
  function bakeModel(gltf,{remove=[],tints={}}={}){
    const parts=[]
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(node=>{
      if(!node.isMesh||remove.includes(node.material?.name))return
      const geometry=boLuongTu(node.geometry.clone()).applyMatrix4(node.matrixWorld)
      const material=node.material.clone()
      if(tints[node.material?.name])material.color.set(tints[node.material.name])
      material.roughness=Math.min(material.roughness??1,.88)
      parts.push({geometry,material})
    })
    if(!parts.length)return null
    const bounds=new THREE.Box3()
    for(const part of parts){part.geometry.computeBoundingBox();bounds.union(part.geometry.boundingBox)}
    const size=bounds.getSize(new THREE.Vector3())
    // Dời về tâm đáy: khi dựng chỉ cần toạ độ mặt đất, không phải bù chiều cao từng mẫu.
    for(const part of parts)part.geometry.translate(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2)
    return {parts,size}
  }
  // Chiều cao nóc chỉ biết được SAU khi mẫu tải xong (phải có baked.size.y mới quy ra được), nên
  // không thể tính sẵn lúc rải nhà. Gom vào đây rồi hứa ra ngoài cho lớp Noel treo đèn đúng tầm.
  const nocNha=[]
  function makeModelInstances(){
    const transform=new THREE.Object3D(),colour=new THREE.Color()
    const dsTai=[]
    for(const [key,items] of modelSlots){
      const config=modelConfig.get(key)
      dsTai.push(new Promise(xong=>{
      loader.load(config.url,gltf=>{
        const baked=bakeModel(gltf,config)
        if(!baked)return
        const matrices=items.map(item=>{
          // 'facade' là bề ngang thật (trục X của mẫu). Dùng max(x,z) như trước là sai cho nhà:
          // 4 trong 6 mẫu cửa hàng sâu hơn rộng, nên con số đặt vào lại rơi vào chiều sâu còn mặt
          // tiền phình ra quá bước đặt nhà 4,8 và hai căn cạnh nhau cắm vào nhau.
          const base=item.axis==='height'?baked.size.y
            :item.axis==='facade'?baked.size.x
            :Math.max(baked.size.x,baked.size.z)
          const scale=item.span/Math.max(base,.001)
          // spanY cho phép ép riêng chiều cao. Tháp Kenney đều 0,5 x 0,5 nhưng cao từ 0,7 tới 2,25,
          // co đều theo chiều cao thì bề ngang chênh nhau gần 3 lần: cái như cái tăm, cái rộng 6,9.
          const scaleY=item.spanY!=null?item.spanY/Math.max(baked.size.y,.001):scale
          transform.position.set(item.x,item.y,item.z)
          transform.rotation.set(0,item.rotY||0,0)
          transform.scale.set(scale,scaleY,scale)
          transform.updateMatrix()
          if(item.nha)nocNha.push({x:item.x,z:item.z,noc:item.y+baked.size.y*scaleY,matTien:item.span,rotY:item.rotY||0,thap:!!item.thap})
          return transform.matrix.clone()
        })
        for(const part of baked.parts){
          const mesh=new THREE.InstancedMesh(part.geometry,part.material,items.length)
          mesh.name=`city-model:${key}`
          mesh.castShadow=config.shadow!==false;mesh.receiveShadow=true
          mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)
          matrices.forEach((matrix,i)=>{
            mesh.setMatrixAt(i,matrix)
            if(items[i].tint)mesh.setColorAt(i,colour.set(items[i].tint))
          })
          mesh.instanceMatrix.needsUpdate=true
          if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
          mesh.computeBoundingSphere()
          city.add(mesh)
        }
        xong()
      },undefined,error=>{console.warn(`Không tải được mẫu ${key}`,error);xong()})
      }))
    }
    return Promise.all(dsTai).then(()=>nocNha)
  }
  // Tường mẫu Kenney gần như trắng kem nên nhân màu vào là lên đúng tông; mái và khung cửa vốn
  // sẫm, nhân màu vẫn sẫm, nhờ đó chi tiết không bị bệt.
  const HOUSE_TINTS=['#fff6e8','#f4e7d1','#f4e7d1','#e8cbaa','#e8cbaa','#ddc3a0','#e5a397','#9fc0a4','#e3a2ae']
  const SHOP_MODELS=['building-a','building-b','building-c','building-d','building-e','building-h']
  const TOWER_MODELS=['low-detail-building-a','low-detail-building-b','low-detail-building-c','low-detail-building-d','low-detail-building-e','low-detail-building-f','low-detail-building-g','low-detail-building-i','low-detail-building-j','low-detail-building-k','low-detail-building-l','low-detail-building-m','low-detail-building-n']
  const houseModel=name=>({url:`/models/city/${name}.glb`})
  // Cây ngoài phố dùng chung mẫu cây hoa của sân trường (Kit Cidade, CC0): bỏ nền cỏ, nhuộm tán
  // theo hai biến thể xanh và hồng. Trước đây là khối cầu đa giác, nhìn ra ngay là hình giả.
  const TREE_MODEL={url:'/models/map/flowering-tree.glb',remove:['grama'],shadow:false}
  const treeVariant={
    green:{...TREE_MODEL,tints:{flor_amarela:'#4d9968',amarelo:'#82ae84'}},
    pink:{...TREE_MODEL,tints:{flor_amarela:'#d9788f',amarelo:'#e8a8b2'}},
  }
  // Vành đai dùng mẫu chi tiết. Rộng hơn khu trường một quãng để lúc máy quay bay vào cổng vẫn
  // thấy nhà thật hai bên, nhưng không trùm cả bản đồ.
  // Vành đai mẫu chi tiết: vòng quanh trường, cộng thêm hành lang dọc đường vào cổng — hai chỗ duy
  // nhất máy quay thật sự tới gần. Ra khỏi đó là khối hộp như bản cũ.
  const nearCity=(x,z)=>(Math.abs(x)<78&&Math.abs(z)<74)||(Math.abs(x)<32&&z>34&&z<104)
  // Lưới đường chạy theo bội số 24 ở cả hai trục, mặt đường rộng 4,2. Cây và cột phải tránh ra,
  // không thì mọc giữa lòng đường. Bản cũ không ai thấy vì tán cây là khối cầu lơ lửng trên cao;
  // từ lúc dùng mẫu thật và đặt gốc xuống đất thì lộ hết.
  const ROAD_PITCH=24
  const offRoad=(x,z,margin=3.1)=>{
    const gap=v=>Math.abs(((v+ROAD_PITCH/2)%ROAD_PITCH+ROAD_PITCH)%ROAD_PITCH-ROAD_PITCH/2)
    // Trừ một epsilon: cây vỉa hè đặt đúng road+3.1, mà float64 cho gap = 3.0999999999999943 ở
    // nửa số trục đường. So thẳng >= 3.1 thì 8 trong 13 trục mất sạch hàng cây, nhìn như lỗi dữ liệu.
    return gap(x)>=margin-1e-6&&gap(z)>=margin-1e-6
  }
  // Sông và kênh là hai hình phẳng nằm ngang, xoay -90° quanh trục X nên điểm (px,py) của hình rơi
  // vào (px, 0, -py) ngoài cảnh. Không kiểm thì cột điện và cây mọc thẳng giữa lòng nước.
  const waterPolys=[river.getPoints(40),canal.getPoints(28)].map(points=>points.map(p=>[p.x,-p.y]))
  const inWater=(x,z)=>{
    for(const poly of waterPolys){
      let inside=false
      for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const [xi,zi]=poly[i],[xj,zj]=poly[j]
        if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside
      }
      if(inside)return true
    }
    return false
  }
  // Thử thêm bốn điểm quanh gốc để không dựng sát mép bờ, nửa cột thò ra mặt nước.
  const onLand=(x,z,margin=2.4)=>!inWater(x,z)&&!inWater(x+margin,z)&&!inWater(x-margin,z)&&!inWater(x,z+margin)&&!inWater(x,z-margin)
  function recordTree(x,y,z,size,pink=false){
    if(!nearCity(x,z)){
      // Ngoài vành đai giữ tán cầu như cũ: 388 tam giác một cây, nhân lên vài trăm cây là quá nặng.
      // Phải có cả thân: bản trước em bỏ mất dòng này nên cây ở xa thành tán lơ lửng giữa trời.
      const canopy=pink?m.pink:rnd()>.5?m.green:m.greenDark
      const s=size/3.2
      record(detailGroups,m.clay,x,y+1.05*s,z,.2*s,2.1*s,.2*s)
      record(treeGroups,canopy,x,y+2.25*s,z,s*1.05,s*1.15,s*1.05)
      record(treeGroups,m.greenDark,x-.42*s,y+2.0*s,z,.62*s,.7*s,.62*s)
      return
    }
    const key=pink?'tree-pink':'tree-green'
    recordModel(key,treeVariant[pink?'pink':'green'],{x,y,z,span:size,axis:'height',rotY:rnd()*Math.PI*2})
  }
  for(let x=-168;x<=168;x+=24) for(let z=-168;z<=168;z+=24) {
    if(Math.abs(x)<48&&Math.abs(z)<42) continue
    if(x < -85 && x > -168) continue // chừa mặt nước và khoảng thở bên sông
    if(x>=48&&x<=96&&Math.abs(z)<60) continue // công viên ven kênh
    const park=rnd()>.91 && !(Math.abs(x)<56&&Math.abs(z)<50) && !(Math.abs(x)<32&&z>35&&z<90)
    if(park){
      record(blockGroups,m.green,x,-2.58,z,16,.08,15)
      for(let n=0;n<7;n++){
        const tx=x+(rnd()-.5)*13,tz=z+(rnd()-.5)*12,s=.9+rnd()*.8
        if(!offRoad(tx,tz)||!onLand(tx,tz))continue
        recordTree(tx,-2.5,tz,3.2*s,n%4===0)
      }
      continue
    }
    for(let row=0;row<2;row++) for(let i=0;i<4;i++){
      if(rnd()<.12)continue
      const bx=x-7.5+i*4.8+(rnd()-.5)*.6, bz=z+(row-.5)*9+(rnd()-.5)*1.1
      if(Math.abs(bx)<46&&Math.abs(bz)<42)continue
      if(Math.abs(bx)<21&&bz>38&&bz<85)continue // giữ khoảng nhìn từ đường vào cổng trường
      const height=2.7+rnd()*((Math.abs(x)<85&&Math.abs(z)<90)?7:5), width=3.5+rnd()*.9, depth=6+rnd()*1.5
      // Mẫu Kenney nặng 1100–1500 tam giác một căn. Dựng cả thành phố bằng mẫu đó là 1,3 triệu tam
      // giác, máy yếu chết hẳn. Nên chỉ khu quanh trường — chỗ máy quay thật sự tới gần — mới dùng
      // mẫu thật; ngoài vành đai đó giữ khối hộp như cũ, ở khoảng cách ấy mắt chỉ đọc màu và dáng.
      if(nearCity(bx,bz)){
        // Nhà thấp dùng mẫu cửa hàng (co theo bề ngang), nhà cao dùng mẫu tháp hẹp (co theo chiều
        // cao): tháp Kenney tỉ lệ 1:4, kéo theo chiều cao ra đúng dáng nhà ống mặt tiền hẹp.
        // Trộn mẫu chi tiết với bản rút gọn ngay trong vành đai: một dãy phố thật cũng không phải
        // nhà nào cũng lắm chi tiết, mà đổi lại tiết kiệm được hơn một nửa số tam giác.
        const tall=height>6.1||rnd()>.45
        const name=tall?TOWER_MODELS[Math.floor(rnd()*TOWER_MODELS.length)]:SHOP_MODELS[Math.floor(rnd()*SHOP_MODELS.length)]
        // Bước đặt nhà là 4,8 ± 0,3 nên mặt tiền phải nhỏ hơn 4,2 mới chắc chắn còn khe giữa hai căn.
        const facade=3.3+rnd()*.7
        // Mặt tiền quay ra lòng đường giữa hai dãy, không quay lưng vào nhau.
        // `nha` để lớp Noel nhận ra đây là nhà phố mà treo đèn; `thap` phân biệt tháp đỉnh phẳng
        // (đặt được mảng tuyết lên nóc) với nhà mái dốc (không đặt được).
        recordModel(name,houseModel(name),{x:bx,y:-2.6,z:bz,span:facade,axis:'facade',
          spanY:tall?height:undefined,rotY:row?0:Math.PI,tint:HOUSE_TINTS[Math.floor(rnd()*HOUSE_TINTS.length)],
          nha:true,thap:tall})
      }else{
        record(blockGroups,cityPalette[Math.floor(rnd()*cityPalette.length)],bx,-2.6+height/2,bz,width,height,depth)
        record(blockGroups,roofPalette[Math.floor(rnd()*roofPalette.length)],bx,-2.53+height,bz,width+.12,.16,depth+.12)
      }
      if(rnd()>.58){
        const tx=bx+2.2,tz=bz-4.5,s=.8+rnd()*.5
        if(offRoad(tx,tz)&&onLand(tx,tz))recordTree(tx,-2.6,tz,3*s,rnd()>.78)
      }
    }
  }
  // Vạch đường và vài chiếc xe nhỏ giúp đường phố có tỉ lệ và sinh hoạt.
  for(let k=-144;k<=144;k+=24)for(let p=-168;p<=168;p+=8){
    record(detailGroups,m.ivory,k,-2.64,p,.12,.03,2.4)
    record(detailGroups,m.ivory,p,-2.63,k,2.4,.03,.12)
    if(rnd()>.84 && !(Math.abs(k)<50&&Math.abs(p)<43) && !(k < -90 && k > -165)){
      record(detailGroups,rnd()>.5?m.white:m.clay,k+1,-2.37,p,1,.45,1.8)
      record(detailGroups,m.glass,k+1,-2.1,p,.7,.2,.8)
    }
  }
  // Hàng cây vỉa hè có thân và tán riêng, chừa sông, cổng và khu trường.
  for(let road=-144;road<=144;road+=24)for(let along=-156;along<=156;along+=12){
    if(rnd()<.35)continue
    const x=road+3.1,z=along+(rnd()-.5)*2
    if((x>-168&&x<-85)||(x>43&&x<86&&Math.abs(z)<68))continue
    if(Math.abs(x)<47&&Math.abs(z)<43)continue
    if(Math.abs(x)<21&&z>38&&z<85)continue
    const s=.85+rnd()*.55
    if(!offRoad(x,z)||!onLand(x,z))continue
    recordTree(x,-2.66,z,3.4*s,rnd()>.84)
  }
  function makeInstances(groups,geo){
    const transform=new THREE.Object3D()
    for(const [mat,items] of groups){
      const mesh=new THREE.InstancedMesh(geo,mat,items.length)
      items.forEach((p,i)=>{transform.position.set(p.x,p.y,p.z);transform.scale.set(p.w,p.h,p.d);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix)})
      mesh.instanceMatrix.needsUpdate=true;city.add(mesh)
    }
  }
  makeInstances(blockGroups,boxGeo);makeInstances(detailGroups,boxGeo);makeInstances(treeGroups,orbGeo)

  // Đèn đường, cột điện và đèn giao thông dọc mấy tuyến quanh trường. Cột điện có dây võng giữa hai
  // trụ — thứ gần như đường phố Việt Nam nào cũng có, và là chi tiết làm con phố hết trống trải.
  // Chỉ rải quanh khu trường: ra xa thì máy quay không bao giờ tới gần đủ để thấy.
  const STREET_PROP={shadow:false}
  const prop=(name,x,z,span,rotY,axis='height')=>recordModel(name,{url:`/models/city/${name}.glb`,...STREET_PROP},{x,y:-2.68,z,span,axis,rotY})
  const nearCampus=(x,z)=>Math.abs(x)<40&&Math.abs(z)<36
  // Cộng thêm nửa ô (12) để đèn đứng giữa đoạn phố. Bước nhảy 24 trùng đúng lưới đường nên bản
  // trước cột nào cũng dựng ngay giữa ngã tư.
  for(let road=-72;road<=72;road+=24)for(let along=-96+12;along<=168;along+=24){
    // Tay đèn vươn về -Z của mẫu. Đèn đứng lệch +X so với đường dọc Z cần quay π/2 mới vươn ra
    // lòng đường; đèn lệch -Z so với đường dọc X cần quay π. Bản trước đổi chỗ hai giá trị nên
    // tay đèn nào cũng chĩa dọc vỉa hè.
    for(const [x,z,rotY] of [[road+2.9,along,Math.PI/2],[along,road-2.9,Math.PI]]){
      if(nearCampus(x,z)||Math.hypot(x,z)>190||!offRoad(x,z,2.8)||!onLand(x,z))continue
      if(Math.abs(x)<3.4&&z>38&&z<90)continue // chừa làn xe máy ba chở Nhơn vào cổng
      prop('light-curved',x,z,4.6,rotY)
    }
  }
  // Mẫu này là MỘT CẶP trụ có dây võng ở giữa, rộng 0,58 mà chỉ cao 0,52. Co theo chiều cao như
  // trước thì cặp rộng tới 5,95 đơn vị; đặt lệch sang vệ đường là nửa cặp nằm đè lên mặt đường và
  // cắm vào bệ khuôn viên. Đặt đúng tim đường thì dây vắt ngang qua, hai chân rơi ra ngoài lề —
  // vừa đúng hình ảnh đường phố thật, vừa hết chồng lấn.
  const POLE_SPAN=5.0, poleFoot=POLE_SPAN*.5
  for(const [axis,fixed] of [['z',0],['z',-48],['x',48],['x',-48]])
    for(let along=-144+6;along<=168;along+=28){
      const x=axis==='z'?fixed:along, z=axis==='z'?along:fixed
      // Kiểm hai chân trụ chứ không kiểm tim đường: tim đường thì dĩ nhiên nằm trên đường.
      const feet=axis==='z'?[[x-poleFoot,z],[x+poleFoot,z]]:[[x,z-poleFoot],[x,z+poleFoot]]
      if(nearCampus(x,z)||Math.hypot(x,z)>195)continue
      if(feet.some(([fx,fz])=>!onLand(fx,fz,1.2)||nearCampus(fx,fz)))continue
      if(Math.abs(x)<4&&z>38&&z<90)continue
      prop('electricity-pole',x,z,POLE_SPAN,axis==='z'?0:Math.PI/2,'facade')
    }
  for(const [x,z,rotY] of [[3.2,44.6,Math.PI],[-3.2,-45.4,0],[44.6,3.2,Math.PI/2],[-45.4,-3.2,-Math.PI/2]])
    prop('traffic-light',x,z,3.4,rotY)

  const nhaSanSang=makeModelInstances()

  // Một cụm tháp kính và vườn trên cao làm điểm nhận biết thành phố từ xa.
  for(const [x,z,w,d,h] of [[72,-68,10,10,34],[86,-64,9,9,27],[106,-46,12,9,31],[-55,-82,11,10,26]]) {
    box(city,m.glass,x,-2.6+h/2,z,w,h,d,false)
    box(city,m.white,x,-2.55+h,z,w+.3,.3,d+.3,false)
    box(city,m.green,x,-2.3+h,z,w-1,.2,d-1,false)
    for(let j=1;j<Math.floor(h/3);j++)box(city,m.white,x,-2.6+j*3,z+d/2+.05,w,.1,.1,false)
    orb(city,m.greenDark,x+w*.25,-1.8+h,z,.9,1.2,.9,false)
  }
  box(city,m.white,79,19,-66,14,.5,2.5,false)
  box(city,m.green,79,19.35,-66,14,.2,2.5,false)
  const clouds=new THREE.Group();scene.add(clouds)
  const cloudMat=material('#fff9fc',{transparent:true,opacity:.6,depthWrite:false})
  for(const [x,z,s] of [[-90,-85,1],[86,-100,.9],[92,85,1.1],[-68,100,.8]]) {
    for(let j=-2;j<=2;j++)orb(clouds,cloudMat,x+j*3*s,24+Math.cos(j)*.5,z+Math.abs(j)*.7*s,(3.1-Math.abs(j)*.5)*s,1.2*s,2.4*s,false)
  }

  // Một góc dạo ven kênh: cầu trắng, vườn nước và hiên ngắm chiều bên ngoài trường.
  const canalMesh=new THREE.Mesh(new THREE.ShapeGeometry(canal,32),m.water);canalMesh.rotation.x=-Math.PI/2;canalMesh.position.y=-2.5;city.add(canalMesh)
  box(city,m.pink,45.8,-2.45,0,3.4,.12,112,false)
  box(city,m.green,72,-2.48,0,18,.1,105,false)
  box(city,m.white,66,-2.37,0,1.3,.1,105,false)
  const gardenPath=[]
  const gardenIndices=[]
  for(let i=0;i<=40;i++) {
    const z=-50+i*2.5,x=72+Math.sin(z/13)*1.65
    gardenPath.push(x-.6,-2.30,z,x+.6,-2.30,z)
    if(i<40){const n=i*2;gardenIndices.push(n,n+2,n+1,n+1,n+2,n+3)}
  }
  const gardenPathGeo=new THREE.BufferGeometry();gardenPathGeo.setAttribute('position',new THREE.Float32BufferAttribute(gardenPath,3));gardenPathGeo.setIndex(gardenIndices);gardenPathGeo.computeVertexNormals()
  city.add(new THREE.Mesh(gardenPathGeo,new THREE.MeshStandardMaterial({color:'#f7e7ed',roughness:1,side:THREE.DoubleSide})))
  const ripples=[]
  for(const z of [-50,-35,-20,-5,10,25,40,55]) {
    const ripple=new THREE.Mesh(new THREE.TorusGeometry(1.35,.035,6,32,Math.PI*1.15),m.waterLight)
    ripple.rotation.x=Math.PI/2;ripple.scale.y=.42;ripple.position.set(56,-2.43,z);city.add(ripple);ripples.push(ripple)
  }
  // Bèo và hoa nước ở mép kênh, để phần giữa còn khoảng trống cho thuyền.
  for(const [x,z] of [[52,-44],[60,-29],[52,-12],[61,7],[52,36],[60,48]]){
    disc(city,m.greenDark,x,-2.42,z,.7,.04)
    for(let i=0;i<5;i++)orb(city,i%2?m.white:m.pink,x+Math.cos(i*1.26)*.18,-2.28,z+Math.sin(i*1.26)*.18,.15,.10,.15,false)
  }
  box(city,m.white,56,-1.75,25,21,.3,3.2,false)
  for(const z of [23.5,26.5]) {
    const arc=[]
    for(let x=46;x<=66;x+=2.5) {
      const height=-.7+Math.sin((x-46)/20*Math.PI)*1.1
      arc.push(new THREE.Vector3(x,height,z));box(city,m.white,x,(-1.6+height)/2,z,.14,height+1.6,.14,false)
    }
    const rail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc),40,.11,6,false),m.blue);city.add(rail)
  }
  disc(city,m.white,72,-2.3,-19,4.7,.25);disc(city,m.water,72,-2.12,-19,4.25,.12)
  disc(city,m.white,72,-1.75,-19,1.5,.25);orb(city,m.light,72,-.8,-19,.55,.8,.55)
  for(const [x,z] of [[70.8,-19],[73.2,-19],[72,-20.2],[72,-17.8]]) {
    const spray=new THREE.Mesh(new THREE.TorusGeometry(.8,.07,6,24,Math.PI),m.white)
    spray.position.set(x,-1.5,z);spray.rotation.z=Math.PI/2;city.add(spray)
  }
  // Hiên kính và dây cây tạo nét vườn đô thị nhiệt đới, không che lối đi.
  box(city,m.white,73,-2.22,14,10,.25,7,false)
  for(const x of [68.5,77.5])for(const z of [11,17])box(city,m.white,x,-.6,z,.28,3.1,.28)
  box(city,m.pink,73,1.08,14,10.4,.22,7.4)
  box(city,m.glass,73,1.28,14,9.7,.15,6.7)
  for(const x of [69,71,73,75,77])box(city,m.white,x,1.38,14,.08,.08,6.7,false)
  for(const z of [10.7,14,17.3])box(city,m.white,73,1.38,z,9.7,.08,.08,false)
  for(const x of [69,71,75,77]) { box(city,m.greenDark,x,.92,10.75,1.1,.26,.4);orb(city,m.green,x,.72,10.75,.4,.55,.4,false) }
  // Những dãy đèn nhỏ treo trên hiên và một chiếc thuyền giấy giữa kênh.
  for(let i=0;i<9;i++)orb(city,m.light,69+i,1.02,17.4,.14,.14,.14,false)
  const boat=new THREE.Group();boat.position.set(56,-2.13,-2);boat.rotation.y=.25;city.add(boat)
  const boatHull=new THREE.Mesh(new THREE.ConeGeometry(1.15,2.7,3),m.white);boatHull.rotation.z=Math.PI/2;boatHull.rotation.y=Math.PI/2;boatHull.scale.set(.55,1,1);boat.add(boatHull)
  const boatSail=new THREE.Mesh(new THREE.ConeGeometry(.9,2.2,3),m.pink);boatSail.position.y=1.05;boatSail.rotation.y=Math.PI/2;boat.add(boatSail)
  replaceSlots('canoe',[boat],2.7,'length',['agua'])
  for(const z of [-43,-30,-17,-4,9,22,35,48]) {
    box(city,m.dark,46.6,-1.45,z,.16,1.9,.16)
    orb(city,m.light,46.6,-.35,z,.29,.33,.29,false)
  }

  // Khuôn viên riêng, các con đường quanh sân và vườn trung tâm.
  box(city,m.dark,0,-1.95,0,88,1.3,76,false)
  box(city,m.white,0,-1.27,0,87,.13,75,false)
  box(city,m.campus,0,-1.18,0,86,.07,74,false)
  box(city,m.road,0,-1.12,30,84,.05,5,false)
  for(const x of [-39,39]) box(city,m.road,x,-1.1,0,4,.05,68,false)
  box(city,m.white,0,-1.06,27.1,30,.04,.18,false)
  // Thảm cây và bồn nước được bố trí lệch để khu vườn mây vẫn là tâm điểm.
  for (const [x,z,w,d] of [[-19,17,11,4],[19,17,11,4],[-20,-12,8,3],[20,-12,8,3],[-18,7,4,10],[18,7,4,10]]) {
    box(city,m.green,x,-1.05,z,w,.10,d,false)
    box(city,m.white,x,-.98,z-d/2,w,.1,.15,false)
    box(city,m.white,x,-.98,z+d/2,w,.1,.15,false)
  }

  const windows=[], labels=[]
  function label(text, sub='') {
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=176
    const ctx=canvas.getContext('2d');ctx.fillStyle='#1b2d50';ctx.fillRect(0,0,512,176)
    ctx.strokeStyle='#efd0df';ctx.lineWidth=5;ctx.strokeRect(5,5,502,166)
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='700 63px "Be Vietnam Pro"';ctx.fillText(text,256,sub?76:112)
    if(sub){ctx.fillStyle='#f7c8df';ctx.font='600 31px "Be Vietnam Pro"';ctx.fillText(sub,256,132)}
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace
    return new THREE.MeshBasicMaterial({map:texture})
  }
  function sign(parent,text,sub,x,y,z,w,h){const s=new THREE.Mesh(new THREE.PlaneGeometry(w,h),label(text,sub));s.position.set(x,y,z);parent.add(s)}
  function marker(code,sub) {
    const c=document.createElement('canvas');c.width=384;c.height=112
    const ctx=c.getContext('2d');ctx.fillStyle='#1a2b4df2';ctx.beginPath()
    ctx.moveTo(31,3);ctx.lineTo(353,3);ctx.quadraticCurveTo(381,3,381,31);ctx.lineTo(381,81);ctx.quadraticCurveTo(381,109,353,109)
    ctx.lineTo(31,109);ctx.quadraticCurveTo(3,109,3,81);ctx.lineTo(3,31);ctx.quadraticCurveTo(3,3,31,3);ctx.closePath();ctx.fill()
    ctx.strokeStyle='#f4d0e0';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='700 50px "Be Vietnam Pro"'
    ctx.fillText(code==='E'?'E · E4':`NHÀ ${code}`,192,74)
    const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));sprite.scale.set(code==='E'?9:7,2.1,1);sprite.renderOrder=10;sprite.visible=false
    labels.push(sprite);return sprite
  }
  function building({code,x,z,w,d,h,classic=false,sub=''}) {
    const g = new THREE.Group();g.position.set(x,-1.04,z);city.add(g)
    const facades={A:m.ivory,H:m.white,B:m.cream,V:m.white,X:m.ivory,E:m.white,D:m.ivory,T:m.cream,F:m.white,I:m.ivory,C:m.cream,G:m.white}
    box(g,facades[code]||m.ivory,0,h/2,0,w,h,d)
    box(g,m.clay,0,.32,d/2+.08,w+.3,.64,.32)
    box(g,m.white,0,h-.22,d/2+.08,w+.2,.18,.18)
    const floors=Math.max(2,Math.floor(h/2.1)), cols=Math.max(2,Math.floor(w/2.2))
    for(let row=0;row<floors;row++) for(let col=0;col<cols;col++){
      const wx=x-w/2+(col+.5)*w/cols, wy=-1.04+(row+.52)*h/floors, wz=z+d/2+.06
      windows.push({x:wx,y:wy,z:wz,w:Math.min(1.35,w/cols*.58),h:Math.min(1.35,h/floors*.62)})
    }
    // Cửa ở hai mặt bên giúp các khối nhà có chi tiết cả khi xoay camera.
    const sideCols=Math.max(2,Math.floor(d/2.5))
    for(let row=0;row<floors;row++)for(let col=0;col<sideCols;col++)for(const side of [-1,1]){
      windows.push({x:x+side*(w/2+.06),y:-1.04+(row+.52)*h/floors,z:z-d/2+(col+.5)*d/sideCols,
        w:.06,h:Math.min(1.35,h/floors*.62),depth:Math.min(1.25,d/sideCols*.54)})
    }
    for(let f=1;f<floors;f++)box(g,m.white,0,f*h/floors,d/2+.13,w,.09,.13,false)
    // Thêm cho dãy nhà bớt phẳng: ô văng che nắng trên mỗi băng cửa, trụ đứng giữa các nhịp,
    // bệ chân tường sẫm và bồn nước trên mái. Toàn khối hộp nhỏ, đều được gộp vào lượt vẽ tĩnh.
    for(let f=0;f<floors;f++){
      // Ô văng bê tông nhô ra, tạo vệt bóng ngang — nét quen của nhà học Việt Nam.
      box(g,m.white,0,(f+.88)*h/floors,d/2+.34,w-.16,.1,.62,false)
      for(const side of [-1,1])box(g,m.white,side*(w/2+.34),(f+.88)*h/floors,0,.62,.1,d-.16,false)
    }
    // Trụ đứng giữa các nhịp cửa, chạy suốt chiều cao.
    for(let col=1;col<cols;col++){
      const px=-w/2+col*w/cols
      box(g,m.white,px,h/2,d/2+.2,.3,h-.2,.2,false)
    }
    box(g,m.clay,0,.14,0,w+.34,.28,d+.34,false)
    // Bồn nước mái, gần như nhà nào ở Sài Gòn cũng có.
    for(const [tx,tz] of [[-w*.28,-d*.22],[w*.3,d*.18]]){
      box(g,m.clay,tx,h+.62,tz,.9,.3,.9,false)
      box(g,m.white,tx,h+1.02,tz,.74,.52,.74,false)
    }
    // Ban công mảnh gợi những dãy hành lang trong ảnh khuôn viên.
    for(let f=1;f<floors;f++){
      box(g,m.ivory,0,f*h/floors+.12,d/2+.25,w-.4,.12,.44,false)
      box(g,m.clay,0,f*h/floors+.52,d/2+.43,w-.8,.045,.045,false)
    }
    for(const xx of [-w/2+.22,w/2-.22])box(g,m.white,xx,h/2,d/2+.15,.4,h,.28)
    box(g,m.dark,0,h+.1,0,w+.5,.24,d+.5)
    box(g,classic?m.terracotta:m.sky,0,h+.24,0,w+.1,.1,d+.1)
    if(classic){
      const outline=new THREE.Shape();outline.moveTo(-w/2-.3,0);outline.lineTo(0,1.7);outline.lineTo(w/2+.3,0);outline.closePath()
      const roof=new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{depth:d+.5,bevelEnabled:false}),m.terracotta);roof.position.set(0,h+.28,-d/2-.25);roof.castShadow=true;g.add(roof)
      box(g,m.white,0,.95,d/2+.25,2.9,1.9,.5)
      for(const xx of [-1.2,1.2])box(g,m.white,xx,1.35,d/2+.52,.23,2.7,.23)
      box(g,m.blue,0,2.75,d/2+.5,3,.16,.5)
    }else{
      // Vườn trên mái gợi kiến trúc đô thị nhiệt đới.
      box(g,m.greenDark,0,h+.35,0,w-.7,.2,d-.7)
      for(const xx of [-w*.32,w*.32]) {orb(g,m.green,xx,h+.85,0,.6,.65,.6);box(g,m.white,xx,h+.42,0,1.3,.12,1.3)}
    }
    if(code==='V'){
      // Sảnh thang máy mở ra sân để nhóm sinh viên có điểm đứng chờ rõ ràng.
      const face=d/2+.33
      box(g,m.cream,0,1.75,face,3.45,3.5,.55)
      box(g,m.dark,0,1.52,face+.3,2.65,2.96,.08)
      for(const side of [-1,1])box(g,m.glass,side*.62,1.52,face+.36,1.19,2.82,.06)
      box(g,m.gold,0,1.52,face+.4,.045,2.8,.04)
      box(g,m.dark,0,3.2,face+.33,2.6,.38,.08)
      sign(g,'THANG MÁY','',0,3.2,face+.39,2.45,.36)
      box(g,m.white,0,3.55,face+.35,3.9,.18,.95)
      box(g,m.gold,1.53,1.5,face+.37,.15,.3,.05)
    }
    sign(g,`NHÀ ${code}`,sub,0,h-.85,d/2+.22,Math.min(w*.64,4.5),sub?1.1:.85)
    const badge=marker(code,sub);badge.position.set(0,h+2.2,0);g.add(badge)
    return g
  }
  // Vị trí là gần đúng theo hình sơ đồ, chưa phải đo đạc kiến trúc.
  const buildings=[
    {code:'A',x:-30,z:18,w:11,d:9,h:8,classic:true,sub:'THƯ VIỆN'},
    {code:'H',x:-31,z:0,w:10,d:12,h:13,classic:true},
    {code:'B',x:-29,z:-19,w:8,d:10,h:10,classic:true},
    {code:'V',x:-17,z:-29,w:9,d:9,h:19},
    {code:'X',x:-6,z:-29,w:8,d:9,h:15},
    {code:'E',x:0,z:-17,w:14,d:8,h:9,classic:true,sub:'HỘI TRƯỜNG E4'},
    {code:'D',x:13,z:-28,w:10,d:10,h:14},
    {code:'T',x:27,z:-27,w:8,d:9,h:11},
    {code:'F',x:24,z:-12,w:9,d:10,h:10},
    {code:'I',x:35,z:-10,w:7,d:9,h:15},
    {code:'C',x:24,z:7,w:9,d:10,h:8,classic:true},
    {code:'G',x:35,z:15,w:8,d:10,h:13},
  ]
  for(const data of buildings)building(data)
  const pane=new THREE.InstancedMesh(boxGeo,m.glass,windows.length), dummy=new THREE.Object3D()
  for(let i=0;i<windows.length;i++){const p=windows[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.h,p.depth||.06);dummy.updateMatrix();pane.setMatrixAt(i,dummy.matrix)}
  pane.instanceMatrix.needsUpdate=true;city.add(pane)
  // Cầu nối kính và dải cây trên cao gợi các khu vườn đô thị Singapore.
  box(city,m.glass,-11.5,7.5,-29,5.2,1.8,2.5)
  box(city,m.white,-11.5,6.5,-29,5.3,.18,2.6)
  box(city,m.green,-11.5,8.45,-29,5.2,.12,2.5)

  function tree(x,z,s=1,ground=-1.1,bloom=false) {
    const g=new THREE.Group();g.position.set(x,ground,z);city.add(g)
    box(g,m.dark,0,s,0,.18*s,2*s,.18*s)
    orb(g,bloom?m.pink:m.green,0,2.25*s,0,1.0*s,1.1*s,1.0*s)
    orb(g,bloom?m.warm:m.greenDark,-.55*s,2.1*s,.1*s,.65*s,.7*s,.65*s)
    orb(g,bloom?m.pink:m.sage,.5*s,2.45*s,-.1*s,.6*s,.65*s,.6*s)
    // Trước đây chỉ khoảng một phần ba số cây được thay bằng mẫu thật, phần còn lại vẫn là khối cầu
    // nên đứng cạnh nhau thấy rõ hai loại. Giờ cây nào cũng dùng mẫu.
    g.userData.assetScale=s;g.userData.assetRotation=rnd()*Math.PI*2
    ;(bloom?treeSlots:greenTreeSlots).push(g)
    // Gốc cây nằm đúng tâm nhóm nên xoay nhóm là cả tán nghiêng theo, như gió lùa qua.
    swayers.push({g,phase:rnd()*Math.PI*2,amount:.02+rnd()*.016})
  }
  for(const [index,[x,z]] of [[-23,22],[-17,22],[17,22],[23,22],[-21,13],[21,13],[-20,-8],[20,-8],[-14,-23],[14,-23],[-34,26],[34,26],[-24,10],[-25,16],[-16,24],[-10,24],[10,24],[16,24],[25,16],[19,1],[-19,1],[-23,-13],[18,-18],[32,24]].entries())tree(x,z,.9+rnd()*.35,-1.1,index===2||index===13||index===20)
  // Hàng cau lấy cảm hứng từ ảnh sân trường, làm điểm nhận diện cho lối vào.
  const fronds=[]
  function palm(x,z,s=1){
    const p=new THREE.Group();p.position.set(x,-1.1,z);p.scale.setScalar(s);city.add(p)
    box(p,m.clay,0,2.1,0,.2,4.2,.2)
    for(let i=0;i<7;i++){
      const branch=new THREE.Group();branch.position.y=4.15;branch.rotation.y=i*Math.PI*2/7;p.add(branch);fronds.push(branch)
      const leaf=orb(branch,i%2?m.green:m.greenDark,1.05,-.12,0,1.25,.15,.27,false);leaf.rotation.z=-.18
    }
  }
  for(const [x,z] of [[-28,24],[-23,26],[-18,27],[18,27],[23,26],[28,24],[-36,12],[36,2]])palm(x,z,.9+rnd()*.2)
  for(const [x,z] of [[-19,17],[19,17],[-18,7],[18,7],[-20,-12],[20,-12]]) {
    for(let i=0;i<8;i++)orb(city,i%2?m.pink:m.white,x+(rnd()-.5)*3,-.73,z+(rnd()-.5)*2,.17,.18,.17,false)
  }
  for(const [index,[x,z]] of [[68,-42],[76,-39],[69,-31],[78,-28],[67,-23],[77,-14],[68,-9],[77,-4],[68,3],[78,5],[67,20],[79,22],[68,29],[77,34],[69,42],[78,47]].entries()) {
    tree(x,z,1.1+rnd()*.4,-2.4,index===2||index===9||index===14)
    if(index%3===0)orb(city,m.pink,x-.45,.55,z,.65,1,.55,false)
    if(index%4===0)orb(city,m.sky,x+.48,.35,z,.5,.8,.5,false)
  }
  // Bổ sung tán thấp ở rìa công viên và các bồn hoa quanh sân.
  for(const [index,[x,z]] of [[65,-48],[79,-47],[80,-20],[65,-16],[80,-11],[65,12],[80,17],[65,39],[80,43]].entries()){
    tree(x,z,.68+(index%3)*.12,-2.4,index===1||index===6)
  }
  for(const [x,z,ground] of [[-20,20,-1.1],[20,20,-1.1],[-21,10,-1.1],[21,10,-1.1],[-20,-15,-1.1],[20,-15,-1.1],[66,-37,-2.4],[79,-31,-2.4],[79,-1,-2.4],[65,8,-2.4],[79,38,-2.4]]){
    for(let i=0;i<5;i++){
      const dx=(rnd()-.5)*2,dz=(rnd()-.5)*1.5
      orb(city,i%3===0?m.pink:m.green,x+dx,ground+.22,z+dz,.34,.25,.34,false)
      if(i%2===0)orb(city,m.white,x+dx,ground+.46,z+dz,.1,.1,.1,false)
    }
  }
  for(const [x,z] of [[69,-35],[77,-24],[68,-12],[77,1],[67,9],[79,19],[68,34],[76,42]]) {
    disc(city,m.white,x,-2.33,z,1.5,.12)
    for(let i=0;i<9;i++)orb(city,i%3?m.pink:m.white,x+(rnd()-.5)*2,-2.13,z+(rnd()-.5)*2,.18,.2,.18,false)
  }
  function parkBench(x,z,rotation=0) {
    const bench=new THREE.Group();bench.position.set(x,-2.38,z);bench.rotation.y=rotation;city.add(bench)
    for(const xx of [-.55,.55])box(bench,m.dark,xx,.25,0,.1,.5,.5)
    box(bench,m.white,0,.55,0,1.7,.12,.6);box(bench,m.pink,0,.95,-.23,1.7,.5,.1)
    benchSlots.push(bench)
  }
  parkBench(67,-26,Math.PI/2);parkBench(67,-5,Math.PI/2);parkBench(67,31,Math.PI/2)
  // Hai bàn nhỏ dưới tán dù, né lối dạo và hiên kính bên bờ kênh.
  function terrace(x,z,shade){
    const g=new THREE.Group();g.position.set(x,-2.38,z);city.add(g)
    disc(g,m.white,0,.03,0,2.65,.08)
    box(g,m.clay,0,.64,0,.12,1.28,.12)
    disc(g,m.white,0,1.08,0,.72,.14)
    box(g,m.white,0,1.45,0,.09,2.9,.09)
    const umbrella=new THREE.Mesh(new THREE.ConeGeometry(1.75,.62,12),shade)
    umbrella.position.y=2.88;umbrella.castShadow=true;g.add(umbrella)
    for(const side of [-1,1]){
      box(g,m.clay,side*1.08,.25,0,.14,.5,.45)
      box(g,m.white,side*1.08,.54,0,.52,.12,.55)
      box(g,m.white,side*1.36,.86,0,.1,.65,.55)
    }
  }
  terrace(75,-35,m.pink);terrace(75,28,m.cream)
  for(const z of [-31,3,33]) {
    const string=new THREE.CatmullRomCurve3([new THREE.Vector3(68,2.6,z),new THREE.Vector3(72,1.8,z),new THREE.Vector3(77,2.6,z)])
    city.add(new THREE.Mesh(new THREE.TubeGeometry(string,24,.035,5,false),m.gold))
    for(let i=1;i<8;i++) { const p=string.getPoint(i/8);orb(city,m.light,p.x,p.y-.12,p.z,.11,.14,.11,false) }
  }
  // Cổng trường với bảng tên, hai trụ đá, hàng rào mở và chốt bảo vệ.
  const gate=new THREE.Group();gate.position.set(0,-1.04,34);city.add(gate)
  for(const x of [-15.4,15.4]) {
    box(gate,m.ivory,x,3.55,0,1.65,7.1,1.7)
    box(gate,m.clay,x,.35,0,2,.7,2)
    box(gate,m.white,x,1.05,0,1.85,.14,1.85)
    box(gate,m.white,x,6.95,0,1.95,.24,1.95)
    box(gate,m.gold,x,7.12,0,1.75,.1,1.75)
    box(gate,m.dark,x,7.26,0,1.45,.18,1.45)
    box(gate,m.gold,x,3.8,.87,.055,4.2,.06,false)
    for(const dx of [-.58,.58])box(gate,m.white,x+dx,3.8,.88,.09,4.3,.06,false)
  }
  box(gate,m.ivory,0,5.55,0,30,2.95,1.25)
  box(gate,m.dark,0,5.55,.67,29.55,2.53,.08)
  box(gate,m.gold,0,6.89,.74,29.8,.08,.08,false)
  box(gate,m.white,0,4.18,.74,29.8,.16,.18)
  box(gate,m.white,-11.05,5.55,.75,6.65,2.22,.08)
  const logo=new THREE.TextureLoader().load('/brand/iuh-logo-2025.png')
  logo.colorSpace=THREE.SRGBColorSpace
  const logoMesh=new THREE.Mesh(new THREE.PlaneGeometry(6.05,6.05*365/1280),new THREE.MeshBasicMaterial({map:logo,transparent:true,toneMapped:false}))
  logoMesh.position.set(-11.05,5.55,.81);gate.add(logoMesh)
  const gateCanvas=document.createElement('canvas');gateCanvas.width=2048;gateCanvas.height=288
  const gateCtx=gateCanvas.getContext('2d');gateCtx.fillStyle='#162c55';gateCtx.fillRect(0,0,2048,288)
  gateCtx.fillStyle='#ffffff';gateCtx.textAlign='center';gateCtx.font='700 100px "Be Vietnam Pro", sans-serif'
  gateCtx.fillText('TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP',1024,108)
  gateCtx.font='700 103px "Be Vietnam Pro", sans-serif';gateCtx.fillText('THÀNH PHỐ HỒ CHÍ MINH',1024,236)
  const gateTexture=new THREE.CanvasTexture(gateCanvas);gateTexture.colorSpace=THREE.SRGBColorSpace
  const gateText=new THREE.Mesh(new THREE.PlaneGeometry(21.5,2.45),new THREE.MeshBasicMaterial({map:gateTexture,toneMapped:false}))
  gateText.position.set(3.45,5.55,.75);gate.add(gateText)
  for(const side of [-1,1]) {
    const x=side*20
    box(gate,m.clay,x,.22,0,7.6,.44,1.15)
    box(gate,m.ivory,side*23.5,1.35,0,1,2.7,1.1)
    box(gate,m.white,side*23.5,2.75,0,1.2,.14,1.3)
    box(gate,m.dark,x,2.06,0,7,.12,.15)
    for(let i=0;i<12;i++)box(gate,m.dark,side*(16.9+i*.55),1.18,0,.08,1.72,.08)
    box(gate,m.white,side*19,.34,1.05,3.4,.68,1.05)
    box(gate,m.greenDark,side*19,.72,1.05,3.2,.13,.9)
    for(let i=0;i<8;i++)orb(gate,i%3?m.pink:m.white,side*(17.9+i*.31),.97+(i%3)*.07,1.05,.18,.23,.18,false)
  }
  // Chốt nhỏ nằm về phía trong, không chắn lối đi chính.
  const booth=new THREE.Group();booth.position.set(-20,0,-3.1);gate.add(booth)
  box(booth,m.ivory,0,1.3,0,4.4,2.6,3.2)
  box(booth,m.dark,0,2.7,0,4.75,.2,3.55)
  box(booth,m.white,0,2.84,0,4.95,.12,3.7)
  box(booth,m.glass,0,1.65,1.63,3.55,1.2,.08)
  for(const x of [-1.78,0,1.78])box(booth,m.white,x,1.65,1.69,.1,1.3,.1)
  box(booth,m.ivory,0,2.32,1.72,3.9,.38,.08)
  sign(booth,'BẢO VỆ','',0,2.32,1.78,3.25,.31)

  // Lối đi bộ từ ngoài phố qua đường vào cổng, có bậc chuyển cao độ sân trường.
  box(city,m.ivory,0,-2.62,43.2,5.4,.08,6.5,false)
  for(let i=-3;i<=3;i++)box(city,m.white,i*.68,-2.62,48,.38,.035,3.8,false)
  for(let i=0;i<3;i++)box(city,m.white,0,-2.37+i*.38,40.2-i*.8,5.4,.3,1.1,false)

  // Góc để xe đạp và ghế chờ gợi sân trường trước giờ học.
  function segment(parent,mat,a,b,r=.045){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start)
    const piece=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),6),mat)
    piece.position.copy(start.add(end).multiplyScalar(.5));piece.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());parent.add(piece)
  }
  const wheelGeometry=new THREE.TorusGeometry(.38,.045,6,18)
  function bicycle(x,z,color){
    const bike=new THREE.Group();bike.position.set(x,-1.04,z);city.add(bike)
    bike.userData.assetRotation=Math.PI/2
    for(const xx of [-.58,.58]){const wheel=new THREE.Mesh(wheelGeometry,m.dark);wheel.position.set(xx,.43,0);bike.add(wheel)}
    const a=[-.58,.43,0],b=[0,.48,0],c=[-.2,1.02,0],d=[.58,.43,0],e=[.36,1.08,0]
    for(const [from,to] of [[a,c],[c,b],[b,a],[b,e],[e,d],[e,c]])segment(bike,color,from,to)
    segment(bike,m.dark,[-.34,1.08,0],[-.08,1.08,0],.055)
    segment(bike,m.dark,[.35,1.14,0],[.55,1.14,0],.04)
    bicycleSlots.push(bike)
  }
  box(city,m.ivory,-31,-.99,26.5,5,.1,4.7,false)
  for(let i=0;i<4;i++)bicycle(-32+i*1.15,26.2,i%2?m.pink:m.greenDark)
  function campusBench(x,z){
    const g=new THREE.Group();g.position.set(x,-1.02,z);city.add(g)
    for(const side of [-.65,.65])box(g,m.dark,side,.23,0,.1,.46,.52)
    box(g,m.clay,0,.5,0,1.8,.12,.55)
    box(g,m.clay,0,.86,-.23,1.8,.58,.1)
    benchSlots.push(g)
  }
  campusBench(-11,23);campusBench(11,23)
  replaceSlots('flowering-tree',treeSlots,3.4,'height',['grama'],{flor_amarela:'#d9788f',amarelo:'#e8a8b2'})
  replaceSlots('flowering-tree',greenTreeSlots,3.4,'height',['grama'],{flor_amarela:'#4d9968',amarelo:'#82ae84'})
  replaceSlots('bench',benchSlots,1.8,'length')
  replaceSlots('bicycle',bicycleSlots,1.4,'length')

  const sparkPositions=new Float32Array(95*3)
  for(let i=0;i<95;i++){sparkPositions[i*3]=(rnd()-.5)*100;sparkPositions[i*3+1]=1+rnd()*12;sparkPositions[i*3+2]=(rnd()-.5)*90}
  const sparkGeometry=new THREE.BufferGeometry();sparkGeometry.setAttribute('position',new THREE.BufferAttribute(sparkPositions,3))
  const sparkles=new THREE.Points(sparkGeometry,new THREE.PointsMaterial({color:'#ffe7f1',size:.32,transparent:true,opacity:.8,depthWrite:false}));scene.add(sparkles)

  // Chim bồ câu có bộ xương và chuyển động đi bộ từ mô hình Polyfork.
  const birds=[]
  loader.load('/models/map/pigeon.glb',gltf=>{
    const walk=THREE.AnimationClip.findByName(gltf.animations,'Walk')
    for(const [i,[x,y,z]] of [[-6,-1.02,25],[8,-1.02,25],[67,-2.38,-7],[67,-2.38,38]].entries()){
      const bird=fitted(gltf.scene,.8,'height',[],{},true),mixer=new THREE.AnimationMixer(bird)
      if(walk)mixer.clipAction(walk).play()
      scene.add(bird);birds.push({bird,mixer,x,y,z,phase:i*1.4})
    }
    animate(0)
  },undefined,error=>console.warn('Không tải được mô hình chim bồ câu',error))

  // Xe chạy trên mấy tuyến đường quanh trường. Tuyến x = 0 chính là đường ba chở Nhơn vào cổng
  // (xem arrival-ride.js), nên giữ làn trống ở quãng gần cổng để hai cảnh không đâm vào nhau.
  city.add(trafficGroup)
  // Thân xe chỉ là chỗ giữ tạm; mẫu thật (Kenney Car Kit, CC0) nạp xong sẽ thay vào. Làm vậy để
  // mạng chậm hay thiếu tệp thì đường vẫn có xe chạy chứ không trống trơn.
  function vehicle(color, long = false) {
    const g = new THREE.Group()
    box(g, color, 0, .26, 0, long ? 1.5 : 1.15, .52, long ? 3.6 : 2.1, false)
    box(g, m.glass, 0, .60, long ? -.3 : -.1, long ? 1.3 : .95, .34, long ? 1.5 : .95, false)
    box(g, m.ivory, 0, .16, long ? 1.75 : 1.0, long ? 1.2 : .9, .16, .1, false)
    return g
  }
  const CAR_MODELS=['sedan','suv','van','taxi'], LONG_CAR_MODELS=['truck','delivery','van']
  // Chỉ tải mẫu ô tô KHI THẬT SỰ CẦN. Lớp Noel bật mặc định nên xe chạy ngoài đường là tuần lộc;
  // tải sẵn cả 6 mẫu ô tô là kéo về 1,18 MB rồi ẩn đi ngay — gần một phần năm trang bản đồ.
  let daTaiXe=false
  function dressVehicles(){
    if(daTaiXe)return Promise.resolve()
    daTaiXe=true
    const byName=new Map()
    for(const car of traffic){
      const pool=car.long?LONG_CAR_MODELS:CAR_MODELS
      const name=pool[Math.floor(rnd()*pool.length)]
      if(!byName.has(name))byName.set(name,[])
      byName.get(name).push(car)
    }
    // Mẫu xe nằm riêng ở /models/cars/ vì Car Kit có bảng màu colormap.png RIÊNG, khác bảng của
    // City Kit. Để chung thư mục là xe lấy nhầm bảng màu của nhà: taxi ra xanh thay vì vàng.
    // Trả về Promise: xe tuần lộc phải dựng SAU, vì chỗ này gọi car.g.clear() — chen vào trước là
    // xe tuần lộc bị xoá sạch ngay khi mẫu ô tô tải xong.
    return Promise.all([...byName].map(([name,cars])=>new Promise(xong=>{
      loader.load(`/models/cars/${name}.glb`,gltf=>{
        for(const car of cars){
          const model=fitted(gltf.scene,car.long?4.6:3.5,'length')
          model.traverse(node=>{if(node.isMesh)node.castShadow=false})
          car.g.add(model)
          car.xe=model
        }
        xong()
      },undefined,error=>{console.warn(`Không tải được mẫu xe ${name}`,error);xong()})
    })))
  }

  // Xe ông già Noel: tuần lộc kéo xe trượt, thay cho ô tô khi bật lớp Noel. Dựng thành con thứ hai
  // trong cùng holder rồi đổi `visible` — chỉ 15 chiếc nên giữ cả hai bộ không đáng kể, mà đổi
  // qua lại thì tức thì, không phải tải lại gì.
  const xeNoel=[]
  function dressReindeer(){
    return Promise.all([
      loader.loadAsync('/models/noel/sled.glb'),
      loader.loadAsync('/models/noel/reindeer.glb'),
    ]).then(([sledGltf,deerGltf])=>{
      for(const car of traffic){
        const dai=car.long?4.6:3.5
        const rig=new THREE.Group()
        // Hướng tiến của xe là +Z (xem rotation.y lúc tạo lane), nên tuần lộc đứng phía +Z và
        // xe trượt kéo theo sau ở -Z.
        const sled=fitted(sledGltf.scene,dai*.5,'length');sled.position.z=-dai*.25;rig.add(sled)
        const deer=fitted(deerGltf.scene,dai*.46,'height');deer.position.z=dai*.3;rig.add(deer)
        rig.traverse(node=>{if(node.isMesh)node.castShadow=false})
        rig.visible=false
        car.g.add(rig);car.rig=rig;xeNoel.push(car)
      }
      apXeNoel()
    }).catch(error=>console.warn('Không tải được xe tuần lộc',error))
  }
  function apXeNoel(){
    // Tắt Noel lần đầu mới đi tải ô tô. Hộp giữ chỗ vẫn chạy trong lúc chờ nên đường không trống.
    if(!wintering&&!daTaiXe)dressVehicles().then(apXeNoel)
    for(const car of traffic){
      if(car.rig)car.rig.visible=wintering
      if(car.xe)car.xe.visible=!wintering
      // Hộp giữ chỗ: ẩn khi đã có mẫu thật cho trạng thái đang bật.
      if(car.hop)car.hop.visible=wintering?!car.rig:!car.xe
    }
  }
  // Mặt đường rộng 4,2 nên tâm hai làn cách tim đường 1,1. Lệch hơn là xe chạy trên vỉa hè.
  for (const lane of [
    { axis: 'z', fixed: -1.1, from: 172, to: 44, speed: 13 },
    { axis: 'z', fixed: 1.1, from: 46, to: 174, speed: 11 },
    { axis: 'z', fixed: -49.1, from: -170, to: 170, speed: 15 },
    { axis: 'x', fixed: -46.9, from: 170, to: -170, speed: 14 },
    { axis: 'x', fixed: 49.1, from: -168, to: 168, speed: 12 },
  ]) {
    const span = Math.abs(lane.to - lane.from)
    for (let i = 0; i < 3; i++) {
      const long = rnd() > .72
      // Hộp giữ chỗ nằm trong nhóm con riêng để ẩn/hiện được. Trước đây mẫu thật tải xong là gọi
      // car.g.clear() xoá luôn hộp; giờ ô tô tải muộn nên phải giữ hộp lại mà chạy trong lúc chờ.
      const hop = vehicle(rnd() > .55 ? m.white : rnd() > .4 ? m.clay : m.warm, long)
      const g = new THREE.Group(); g.add(hop)
      g.rotation.y = lane.axis === 'z'
        ? (lane.to > lane.from ? 0 : Math.PI)
        : (lane.to > lane.from ? Math.PI / 2 : -Math.PI / 2)
      trafficGroup.add(g)
      traffic.push({ g, hop, lane, span, at: (i / 3 + rnd() * .2) * span, speed: lane.speed * (.85 + rnd() * .3), long })
    }
  }
  // Tuần lộc tải ngay vì mặc định hiện; ô tô để dành tới lúc khách tắt Noel.
  const xeSanSang=dressReindeer()
  // Mặt đường ở -2,68. fitted() đặt đáy mẫu đúng y=0 của holder nên holder phải nằm ngay mặt
  // đường; hộp giữ tạm thì nâng tâm lên nửa chiều cao cho khớp. Bản trước để holder ở -2,42 nên
  // khi mẫu GLB nạp xong, xe nhảy lên lơ lửng 0,26 đơn vị, không có bóng tiếp đất.
  const ROAD_TOP = -2.68
  function driveTraffic(dt) {
    for (const car of traffic) {
      car.at = (car.at + car.speed * dt) % car.span
      const along = car.lane.from + Math.sign(car.lane.to - car.lane.from) * car.at
      if (car.lane.axis === 'z') car.g.position.set(car.lane.fixed, ROAD_TOP, along)
      else car.g.position.set(along, ROAD_TOP, car.lane.fixed)
    }
  }
  driveTraffic(0)
  function animate(now, dt = 0){
    if (trafficGroup.visible) driveTraffic(dt)
    for (const { g, phase, amount } of swayers) {
      g.rotation.z = Math.sin(now / 2400 + phase) * amount
      g.rotation.x = Math.cos(now / 3100 + phase * .7) * amount * .8
    }
    clouds.position.x=Math.sin(now/9000)*2
    sparkles.position.y=Math.sin(now/2800)*.5
    boat.position.z=-2+Math.sin(now/6800)*3.2
    boat.position.y=-2.13+Math.sin(now/1300)*.10
    boat.rotation.z=Math.sin(now/1800)*.035
    ripples.forEach((ripple,i)=>{
      const wave=.8+(Math.sin(now/1700+i*.8)+1)*.18
      ripple.scale.set(wave,wave*.42,1)
    })
    fronds.forEach((branch,i)=>{branch.rotation.x=Math.sin(now/2100+i*.3)*.055})
    birds.forEach(({bird,mixer,x,y,z,phase})=>{
      const a=now/3200+phase
      bird.position.set(x+Math.cos(a)*.65,y,z+Math.sin(a)*.65)
      bird.rotation.y=Math.atan2(-Math.sin(a),Math.cos(a))
      mixer.setTime(now/1000+phase*.2)
    })
  }
  animate(0)
  garden.position.set(0,0,6)

  // Nền tuyết cho lớp Noel: đổi màu vật liệu mặt đất chứ không dựng thêm hình học. Không tốn thêm
  // tam giác nào, và tắt là về đúng bảng màu cũ vì bản gốc được giữ lại.
  // m.green và m.clay cố tình có trong danh sách: chúng vừa là nền công viên vừa là tán và thân cây
  // ở xa (recordTree), nên phủ tuyết cả hai là đúng — tuyết không chỉ đọng trên đất.
  // Tông tuyết cố ý xám-lam chứ không trắng tinh. Trắng tinh thì bông tuyết trắng rơi trước mặt
  // biến mất hoàn toàn — nền và hạt cùng một màu thì mắt không tách ra được.
  const SNOW_TINTS=new Map([
    [m.land,'#ccd9e0'],[m.campus,'#dde5ea'],[m.green,'#bdd2c9'],
    [m.sage,'#c6d6cd'],[m.road,'#aab4b6'],[m.clay,'#7f8c91'],[m.greenDark,'#9ab5a8'],
    // Sông và kênh cũng phải nhạt đi: để nguyên xanh ngọc giữa cả vùng tuyết thì nhìn như
    // chưa tô xong, không ra mặt nước mùa đông.
    [m.water,'#8fb3ba'],[m.waterLight,'#cfe2e4'],
  ])
  const SNOW_BACKUP=new Map([...SNOW_TINTS.keys()].map(mat=>[mat,mat.color.clone()]))
  let wintering=false
  function setWinter(on){
    const want=!!on
    if(want===wintering)return
    wintering=want
    for(const [mat,snow] of SNOW_TINTS){
      if(wintering)mat.color.set(snow); else mat.color.copy(SNOW_BACKUP.get(mat))
    }
    apXeNoel()
  }

  return { buildings, city, gate, showLabels(visible) { for(const badge of labels)badge.visible=visible },
    setTraffic(visible){ trafficGroup.visible = visible },
    setWinter,
    get wintering(){ return wintering },
    // Danh sách nóc nhà phố: {x,z,noc,matTien,rotY,thap}. Dùng để treo đèn Noel đúng tầm mái.
    nhaSanSang,
    xeSanSang,
    // Cho kịch bản kiểm thử xem xe có thật sự chạy không.
    trafficAt(){ return traffic.slice(0,3).map(car=>[+car.g.position.x.toFixed(1),+car.g.position.z.toFixed(1)]) },
    // Đáy xe thật so với mặt đường (-2,68) — kiểm xe có chạm đất hay lơ lửng.
    trafficBottom(){ if(!traffic.length)return null
      const b=new THREE.Box3().setFromObject(traffic[0].g); return +b.min.y.toFixed(3) }, animate }
}
