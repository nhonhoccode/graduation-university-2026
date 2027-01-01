// Chỉ giữ đường về và đại từ trong tab hiện tại; không đưa dữ liệu khách vào URL map.
export function mapContext(){
  try{
    const value=JSON.parse(sessionStorage.getItem('iuh-map-context')||'null')
    if(!value||typeof value!=='object')return {returnPath:'/',guest:{call:'bạn',self:'mình'}}
    const url=new URL(value.returnPath||'/',location.origin)
    const returnPath=url.origin===location.origin&&(url.pathname==='/'||url.pathname.startsWith('/m/'))?url.pathname+url.search+url.hash:'/'
    const clean=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim().slice(0,80):fallback
    const data=value.guest&&typeof value.guest==='object'?value.guest:value
    const long=(v,max)=>typeof v==='string'?v.trim().slice(0,max):''
    return {returnPath,guest:{token:/^[a-z2-7]{10}$/.test(data.token||'')?data.token:null,name:long(data.name,80),call:clean(data.call,'bạn'),self:clean(data.self,'mình'),group:['friend','family','teacher'].includes(data.group)?data.group:'friend',note:long(data.note,1000),letter:long(data.letter,4000)}}
  }catch{return {returnPath:'/',guest:{call:'bạn',self:'mình'}}}
}
