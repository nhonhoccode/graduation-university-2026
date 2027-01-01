import { h } from './dom.js'
import { guestbookPreview,PREVIEW_HASH } from './guestbook-preview.js'
const dateFormat=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'})
export function createGuestbookHistory(){
  let preview=location.hash===PREVIEW_HASH,alignOnLoad=preview||location.hash==='#lich-su-luu-but'
  const list=h('div',{class:'guestbook-entries'}),status=h('p',{class:'guestbook-history-status',role:'status'},'Những lời chúc được người gửi chọn chia sẻ sẽ hiện ở đây.')
  const count=h('span',{class:'guestbook-history-count'}),more=h('button',{type:'button',class:'guestbook-more',hidden:true},'Xem lời chúc trước'),reload=h('button',{type:'button',class:'guestbook-reload'},'Cập nhật')
  const clearPreview=h('button',{type:'button',class:'guestbook-preview-clear'},'Xóa mẫu và xem lời chúc thật')
  const previewNote=h('div',{class:'guestbook-preview-note',hidden:!preview},h('p',null,'Dữ liệu xem thử — 4 lời chúc giả lập để xem bố cục.'),clearPreview)
  const element=h('section',{id:'lich-su-luu-but',class:'guestbook-history','aria-labelledby':'guestbook-history-title'},h('div',{class:'guestbook-history-head'},h('div',null,h('h2',{id:'guestbook-history-title',tabindex:-1},'Những lời chúc ở lại'),count),reload),previewNote,list,status,more)
  let entries=new Map(),cursor=null,loading=false,loaded=false,controller=null,generation=0,total=0
  function alignInitialHistory(){if(!alignOnLoad)return;alignOnLoad=false;requestAnimationFrame(()=>{if(!element.isConnected)return;element.scrollIntoView({block:'start'});element.querySelector('h2').focus({preventScroll:true})})}
  function render(){
    list.replaceChildren()
    for(const entry of [...entries.values()].sort((a,b)=>b.id-a.id)){
      const date=new Date(entry.createdAt),copy=h('p',{class:'guestbook-entry-message'},entry.message)
      const article=h('article',{class:'guestbook-entry'},h('div',{class:'guestbook-entry-head'},h('h3',null,entry.name),h('time',{datetime:entry.createdAt},Number.isNaN(date.getTime())?'Vừa gửi':dateFormat.format(date))),preview&&h('p',{class:'guestbook-preview-label'},'Lời chúc mẫu'),copy)
      if(entry.message.length>360){const expand=h('button',{type:'button',class:'guestbook-expand','aria-expanded':'false'},'Đọc hết');copy.classList.add('is-clamped');expand.onclick=()=>{const open=expand.getAttribute('aria-expanded')!=='true';copy.classList.toggle('is-clamped',!open);expand.setAttribute('aria-expanded',String(open));expand.textContent=open?'Thu gọn':'Đọc hết'};article.append(expand)}
      list.append(article)
    }
    count.textContent=total?`${total} ${preview?'lời chúc mẫu':'lời chúc đã chia sẻ'}`:''
  }
  async function load(append=false){
    if(preview){entries=new Map(guestbookPreview.map(entry=>[entry.id,entry]));cursor=null;total=entries.size;loaded=true;render();more.hidden=true;status.textContent='';alignInitialHistory();return}
    if(loading&&append)return
    if(!append)controller?.abort()
    const token=++generation;loading=true;controller=new AbortController();more.disabled=true;reload.disabled=true
    status.textContent=entries.size?'':'Đang mở lưu bút…'
    try{
      const response=await fetch(`/api/feedback${append&&cursor?`?before=${cursor}`:''}`,{cache:'no-store',signal:controller.signal})
      if(!response.ok)throw Error('Không tải được lưu bút')
      const data=await response.json();if(!Array.isArray(data.entries))throw Error('Dữ liệu chưa sẵn sàng')
      if(token!==generation)return
      if(!append)entries.clear()
      for(const entry of data.entries)entries.set(entry.id,entry)
      cursor=data.nextCursor;total=data.total;loaded=true;render();more.hidden=!cursor
      alignInitialHistory()
      status.textContent=entries.size?'':'Chưa có lời chúc công khai. Mình để lại lời chúc đầu tiên nhé!'
    }catch(error){if(error.name!=='AbortError'&&token===generation)status.textContent='Chưa tải được lịch sử. Những lời chúc đã gửi vẫn được lưu; bạn bấm Cập nhật để thử lại nhé.'}
    finally{if(token===generation){loading=false;more.disabled=false;reload.disabled=false}}
  }
  more.onclick=()=>load(true);reload.onclick=()=>load()
  function leavePreview(){
    preview=false;previewNote.hidden=true;entries.clear();total=0;cursor=null;loaded=false
    if(location.hash===PREVIEW_HASH)window.history.replaceState(window.history.state,'',location.pathname+location.search+'#lich-su-luu-but')
  }
  clearPreview.onclick=()=>{leavePreview();render();load()}
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(items=>{if(items.some(item=>item.isIntersecting)){observer.disconnect();if(!loaded)load()}},{rootMargin:'180px'});observer.observe(element)}else queueMicrotask(()=>load())
  return {element,refresh:()=>load(),add(entry){if(!entry)return;if(preview)leavePreview();const fresh=!entries.has(entry.id);entries.set(entry.id,entry);if(fresh)total++;render();status.textContent='';if(!loaded)load()}}
}
