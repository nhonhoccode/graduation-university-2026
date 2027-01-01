import * as THREE from '../so3d/three.module.min.js'

// Stage-wide paper cannons, curling streamers and three luminous aerial bursts.
// Four draws, shared geometry and typed buffers; nothing updates while idle.
export function createCeremonyConfetti(scene,reduced){
  const compact=matchMedia('(pointer:coarse)').matches
  const spread=compact ? .76 : 1
  const paperCount=reduced?180:compact?520:840,ribbonCount=reduced?18:compact?32:48,sparkCount=reduced?240:compact?460:720
  const group=new THREE.Group(),dummy=new THREE.Object3D(),papers=[],ribbons=[],sparks=[]
  const palette=['#ffd365','#fff0be','#ee80ac','#88cbbb','#91bdec'].map(color=>new THREE.Color(color))
  const paperMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,toneMapped:false})
  const paper=new THREE.InstancedMesh(new THREE.PlaneGeometry(.12,.21),paperMaterial,paperCount)
  const ribbonGeometry=new THREE.PlaneGeometry(.055,1.05,1,8),vertices=ribbonGeometry.attributes.position
  for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i)
    vertices.setX(i,vertices.getX(i)+Math.sin(y*8)*.105)
    vertices.setZ(i,Math.cos(y*6)*.07)
  }
  ribbonGeometry.computeVertexNormals()
  const ribbon=new THREE.InstancedMesh(ribbonGeometry,paperMaterial,ribbonCount)
  for(const [mesh,count] of [[paper,paperCount],[ribbon,ribbonCount]]){
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false
    for(let i=0;i<count;i++)mesh.setColorAt(i,palette[i%palette.length])
    group.add(mesh)
  }

  const headPositions=new Float32Array(sparkCount*3),headColors=new Float32Array(sparkCount*3)
  const tailPositions=new Float32Array(sparkCount*6),tailColors=new Float32Array(sparkCount*6)
  const headsGeometry=new THREE.BufferGeometry(),tailsGeometry=new THREE.BufferGeometry()
  headsGeometry.setAttribute('position',new THREE.BufferAttribute(headPositions,3).setUsage(THREE.DynamicDrawUsage))
  headsGeometry.setAttribute('color',new THREE.BufferAttribute(headColors,3).setUsage(THREE.DynamicDrawUsage))
  tailsGeometry.setAttribute('position',new THREE.BufferAttribute(tailPositions,3).setUsage(THREE.DynamicDrawUsage))
  tailsGeometry.setAttribute('color',new THREE.BufferAttribute(tailColors,3).setUsage(THREE.DynamicDrawUsage))
  const glow=document.createElement('canvas');glow.width=glow.height=48
  const pen=glow.getContext('2d'),gradient=pen.createRadialGradient(24,24,0,24,24,24)
  gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(.18,'rgba(255,255,255,1)')
  gradient.addColorStop(.48,'rgba(255,255,255,.3)');gradient.addColorStop(1,'rgba(255,255,255,0)')
  pen.fillStyle=gradient;pen.fillRect(0,0,48,48)
  const glowTexture=new THREE.CanvasTexture(glow)
  const heads=new THREE.Points(headsGeometry,new THREE.PointsMaterial({map:glowTexture,size:.36,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}))
  const tails=new THREE.LineSegments(tailsGeometry,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}))
  heads.frustumCulled=tails.frustumCulled=false
  group.add(tails,heads);group.visible=false;scene.add(group)
  let elapsed=0,active=false
  const random=(a,b)=>a+Math.random()*(b-a)
  const burstColors=['#ffdb79','#ffb2d3','#fff1b8'].map(color=>new THREE.Color(color))

  function reset(){active=false;elapsed=0;group.visible=false;papers.length=ribbons.length=sparks.length=0}
  function paperParticles(list,count,long){
    const origins=[-7,-3.6,3.6,7].map(x=>x*spread)
    for(let i=0;i<count;i++){
      const x=origins[i%4],side=Math.sign(x)
      list.push({x,y:1.2,z:random(-8.1,-7.3),delay:Math.floor(i%3)*.4+random(0,.18),vx:-side*random(1.7,4.4)*spread,vy:random(4.8,7.3),vz:random(-.35,.35),size:random(long ? .8 : .7,long?1.35:1.6),phase:random(0,Math.PI*2),rx:random(0,6),ry:random(0,6),rz:random(0,6),spin:random(2,6),life:random(4.1,4.9)})
    }
  }
  function burst(){
    reset();active=true;group.visible=true
    paperParticles(papers,paperCount,false);paperParticles(ribbons,ribbonCount,true)
    for(let i=0;i<sparkCount;i++){
      const fountain=i%4===0,side=i%8===0?-1:1,cluster=i%3,angle=(i*.61803398875%1)*Math.PI*2
      const color=fountain?burstColors[0]:burstColors[cluster],speed=random(3.7,6)
      sparks.push(fountain?{x:side*6.3*spread,y:1.15,z:-7.4,vx:-side*random(.6,2)*spread,vy:random(7,9.3),vz:random(-.2,.2),delay:random(0,1.05),life:random(1.6,2.3),gravity:5.3,drag:.25,color,fountain}:
        {x:[-3.8,3.6,-.15][cluster]*spread,y:[5.7,6.1,5.8][cluster],z:-8.8,vx:Math.cos(angle)*speed*spread,vy:Math.sin(angle)*speed*.9,vz:random(-.55,.55),delay:[.06,.5,1.05][cluster]+random(0,.045),life:random(2,2.7),gravity:1.45,drag:1.5,color,fountain})
    }
    update(0)
  }
  function drawPaper(mesh,list,long){
    const ending=Math.min(1,Math.max(0,(5.2-elapsed)/.7))
    for(let i=0;i<list.length;i++){
      const p=list[i],age=reduced?1.2:elapsed-p.delay
      if(age<0||age>p.life){dummy.scale.setScalar(0)}
      else if(reduced){
        dummy.scale.setScalar(p.size*1.2)
        dummy.position.set(Math.sin(p.phase)*7.4*spread,2.7+(i%11)*.43,-7.8-(i%4)*.15)
        dummy.rotation.set(p.rx*.3,p.ry*.4,p.rz)
      }else{
        const travel=(1-Math.exp(-.55*age))/.55,y=p.y+p.vy*age-1.65*age*age,landed=y<1
        const fade=Math.min(1,(p.life-age)/.6)*ending
        dummy.scale.setScalar(p.size*Math.max(0,fade))
        dummy.position.set(p.x+p.vx*travel+Math.sin(age*4+p.phase)*.22,Math.max(1.01,y),Math.min(-6.8,p.z+p.vz*travel))
        dummy.rotation.set(landed?-Math.PI/2:p.rx+age*p.spin*(long ? .35 : 1),p.ry+age*(long ? .6 : 2),p.rz+age*p.spin*(long ? .2 : .65))
      }
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  function drawSparks(){
    for(let i=0;i<sparks.length;i++){
      const p=sparks[i],age=reduced?(p.fountain ? .15+(i%13)*.07 : .43):elapsed-p.delay,index=i*3,line=i*6
      if(age<0||age>p.life){headColors.fill(0,index,index+3);tailColors.fill(0,line,line+6);continue}
      const previous=Math.max(0,age-(p.fountain ? .14 : .38))
      const travel=(1-Math.exp(-p.drag*age))/p.drag,trail=(1-Math.exp(-p.drag*previous))/p.drag
      const x=p.x+p.vx*travel,y=p.y+p.vy*travel-p.gravity*age*age*.5,z=p.z+p.vz*travel
      headPositions[index]=x;headPositions[index+1]=y;headPositions[index+2]=z
      tailPositions[line]=p.x+p.vx*trail;tailPositions[line+1]=p.y+p.vy*trail-p.gravity*previous*previous*.5;tailPositions[line+2]=p.z+p.vz*trail
      tailPositions[line+3]=x;tailPositions[line+4]=y;tailPositions[line+5]=z
      const intensity=Math.min(1,age/.06)*Math.pow(1-age/p.life,.65)
      headColors[index]=p.color.r*intensity;headColors[index+1]=p.color.g*intensity;headColors[index+2]=p.color.b*intensity
      for(let axis=0;axis<3;axis++){tailColors[line+axis]=headColors[index+axis]*.08;tailColors[line+3+axis]=headColors[index+axis]*.9}
    }
    for(const geometry of [headsGeometry,tailsGeometry]){geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true}
  }
  function update(dt){
    if(!active)return
    elapsed+=dt
    if(elapsed>5.2){reset();return}
    if(reduced&&dt>0)return
    drawPaper(paper,papers,false);drawPaper(ribbon,ribbons,true);drawSparks()
  }
  return {burst,update,reset}
}
