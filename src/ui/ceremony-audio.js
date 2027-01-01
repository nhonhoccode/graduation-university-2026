import { site } from '../content/story.js'

// The invitation owns audio so the click that enters E4 can unlock it on mobile.
// The embedded scene only sends commands through the existing same-origin bridge.
export function createCeremonyAudio(){
  let context,loading,applause,recording,enabled=true,blocked=false,generation=0,ceremony=null
  const sources=new Set(),listeners=new Set()
  const clock=()=>performance.timeOrigin+performance.now()
  try{enabled=sessionStorage.getItem('iuh-ceremony-sound-v1')!=='off'}catch{}
  const state=()=>({enabled,blocked})
  const emit=()=>listeners.forEach(fn=>fn(state()))
  const fetchDecode=async src=>{
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000)
    try{const response=await fetch(src,{signal:controller.signal});if(!response.ok)return null;return await context.decodeAudioData(await response.arrayBuffer())}catch{return null}finally{clearTimeout(timeout)}
  }
  // Thử lần lượt: bản .m4a nhẹ hơn WAV khoảng 7 lần, nhưng vài trình duyệt (Firefox trên Linux thiếu
  // codec hệ thống) không giải mã được AAC. Hỏng thì tự rơi về WAV, khách không thấy gì khác.
  const decode=async source=>{
    for(const src of [source].flat().filter(Boolean)){
      const buffer=await fetchDecode(src)
      if(buffer)return buffer
    }
    return null
  }
  function prepare(){
    if(!enabled)return Promise.resolve()
    if(!context){
      const AudioEngine=window.AudioContext||window.webkitAudioContext
      if(!AudioEngine){blocked=true;emit();return Promise.resolve()}
      try{context=new AudioEngine()}catch{blocked=true;emit();return Promise.resolve()}
    }
    if(context.state!=='running'){
      blocked=true
      context.resume().then(()=>{blocked=context.state!=='running';emit()}).catch(()=>{blocked=true;emit()})
    }else blocked=false
    loading??=Promise.all([
      decode(['/audio/vo-tay.m4a','/audio/vo-tay.wav']).then(buffer=>{applause=buffer}),
      site.ceremony.voiceSrc?decode(site.ceremony.voiceSrc).then(buffer=>{recording=buffer}):Promise.resolve(),
    ])
    emit();return loading
  }
  function silence(){
    generation++
    for(const source of sources){try{source.stop()}catch{}source.disconnect()}
    sources.clear()
    if('speechSynthesis' in window)window.speechSynthesis.cancel()
  }
  function play(buffer,volume,offset=0,delay=0){
    if(!buffer||context?.state!=='running')return
    if(offset>=buffer.duration)return
    const source=context.createBufferSource(),gain=context.createGain()
    source.buffer=buffer;gain.gain.value=volume
    source.connect(gain).connect(context.destination);sources.add(source)
    source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect()}
    source.start(context.currentTime+delay,Math.max(0,offset))
  }
  function speak(text){
    if(!('speechSynthesis' in window))return false
    const voice=window.speechSynthesis.getVoices().find(item=>item.lang.toLowerCase().startsWith('vi'))
    if(!voice)return false
    const speech=new SpeechSynthesisUtterance(text)
    speech.voice=voice;speech.lang='vi-VN';speech.rate=.96;speech.volume=1
    window.speechSynthesis.speak(speech);return true
  }
  async function start(name){
    silence();ceremony=null;const run=generation
    await prepare()
    if(run!==generation)return null
    const useRecording=!!recording&&name===site.owner.name
    ceremony={name,startedAt:clock()+120,duration:useRecording?recording.duration:site.ceremony.voiceDuration,useRecording,awardedAt:null}
    if(enabled&&!blocked&&!document.hidden){
      if(useRecording)play(recording,1,0,.12)
      else speak(site.ceremony.congratulation.replace(/\{name\}/g,name))
    }
    return {duration:ceremony.duration,startedAt:ceremony.startedAt}
  }
  async function celebrate(name){
    if(ceremony&&ceremony.name===name)ceremony.awardedAt=clock()
    const run=generation
    await prepare()
    if(run!==generation||!enabled||document.hidden)return
    if(context?.state!=='running'){blocked=true;emit();return}
    blocked=false;emit()
    const hasVoice=ceremony?.useRecording||('speechSynthesis' in window&&window.speechSynthesis.speaking)
    play(applause,hasVoice ? .18 : .65)
  }
  function stop(){silence();ceremony=null}
  function toggle(){
    if(enabled&&!blocked){enabled=false;silence()}
    else{
      enabled=true
      const ready=prepare()
      if(ceremony&&context){
        const current=ceremony
        Promise.all([ready,context.resume()]).then(()=>{
          if(!enabled||ceremony!==current||document.hidden)return
          const elapsed=(clock()-current.startedAt)/1000
          current.useRecording=!!recording&&current.name===site.owner.name
          if(current.useRecording)play(recording,1,elapsed)
          if(current.awardedAt)play(applause,current.useRecording ? .18 : .65,(clock()-current.awardedAt)/1000)
        }).catch(()=>{})
      }
    }
    try{sessionStorage.setItem('iuh-ceremony-sound-v1',enabled?'on':'off')}catch{}
    emit()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  window.addEventListener('pagehide',stop)
  return {prepare,start,celebrate,stop,toggle,subscribe(fn){listeners.add(fn);fn(state());return ()=>listeners.delete(fn)}}
}

export function createCeremonyAudioBridge(send){
  const listeners=new Set(),pending=new Map();let state={enabled:true,blocked:false}
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==window.parent)return
    if(event.data?.type==='iuh-ceremony-audio-started'){
      const request=pending.get(event.data.requestId)
      if(request){clearTimeout(request.timeout);pending.delete(event.data.requestId);request.resolve(event.data.playback)}
      return
    }
    if(event.data?.type!=='iuh-ceremony-audio-state')return
    state={enabled:event.data.enabled===true,blocked:event.data.blocked===true}
    listeners.forEach(fn=>fn(state))
  })
  const command=(action,name)=>send('iuh-ceremony-audio',{action,name})
  const start=name=>new Promise(resolve=>{
    const requestId=`${Date.now()}-${Math.random().toString(36).slice(2)}`
    const timeout=setTimeout(()=>{pending.delete(requestId);resolve(null)},10000)
    pending.set(requestId,{resolve,timeout});send('iuh-ceremony-audio',{action:'start',name,requestId})
  })
  return {prepare:()=>command('prepare'),start,celebrate:name=>command('celebrate',name),stop:()=>command('stop'),toggle:()=>command('toggle'),subscribe(fn){listeners.add(fn);fn(state);command('status');return ()=>listeners.delete(fn)}}
}
