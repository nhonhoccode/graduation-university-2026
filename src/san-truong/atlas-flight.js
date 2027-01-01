import { h } from '../ui/dom.js'

// A geographic opening between the physical book and the miniature city.
// Country silhouettes are bundled locally; no map service, tiles or API key.
export function showAtlasFlight(stage,{onZoom,onSkip}){
  const image=h('img',{src:'/maps/vietnam-region.svg',alt:'Bản đồ Việt Nam với điểm đến TP. Hồ Chí Minh',width:960,height:1080})
  const world=h('div',{class:'atlas-world'},image)
  const skip=h('button',{type:'button',class:'atlas-skip'},'Bỏ qua đoạn bay')
  const overlay=h('section',{class:'atlas-flight','aria-label':'Từ bản đồ Việt Nam về Sài Gòn'},world,h('div',{class:'atlas-caption'},h('h2',null,'Mình về Sài Gòn nhé.'),h('p',null,'Từ một điểm trên bản đồ, về lại góc sân có bốn năm kỷ niệm.')),skip)
  stage.append(overlay)
  let stopped=false,animation=null,fade=null
  const finish=()=>{if(stopped)return;stopped=true;animation?.cancel();fade?.cancel();overlay.remove();onSkip()}
  skip.onclick=finish
  async function run(){
    await image.decode().catch(()=>{})
    if(stopped)return
    const rect=world.getBoundingClientRect()
    const shiftX=(.5-522/960)*rect.width,shiftY=(.5-853/1080)*rect.height
    world.style.transformOrigin=`${522/960*100}% ${853/1080*100}%`
    animation=world.animate([
      {transform:'translate(-50%, -50%) scale(1)',offset:0},
      {transform:'translate(-50%, -50%) scale(1)',offset:.18},
      {transform:`translate(calc(-50% + ${shiftX}px), calc(-50% + ${shiftY}px)) scale(4)`,offset:1},
    ],{duration:2600,easing:'cubic-bezier(.55,0,.2,1)',fill:'forwards'})
    await animation.finished.catch(()=>{})
    if(stopped)return
    onZoom()
    fade=overlay.animate([{opacity:1},{opacity:0}],{duration:450,easing:'ease-out',fill:'forwards'})
    await fade.finished.catch(()=>{})
    if(!stopped){stopped=true;overlay.remove()}
  }
  run().catch(()=>{if(!stopped){stopped=true;overlay.remove();onZoom()}})
  return {cancel(){if(stopped)return;stopped=true;animation?.cancel();fade?.cancel();overlay.remove()}}
}
