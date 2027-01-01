const $=id=>document.getElementById(id),node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
const labels={legacy:'Đã lưu trước bản cập nhật',pending:'Đang chờ Telegram',sending:'Đang gửi Telegram',sent:'Đã gửi Telegram',failed:'Chờ gửi lại Telegram'}
const format=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'})
export function createFeedbackManager({api}){
 let cursor=null,rows=[],busy=false,generation=0
 const status=$('feedback-status'),cards=$('feedback-cards'),more=$('feedback-more'),retry=$('telegram-retry')
 const action=(label,run)=>{const button=node('button',label,'secondary');button.type='button';button.onclick=async()=>{button.disabled=true;try{await run()}catch(e){status.textContent=e.message}finally{button.disabled=false}};return button}
 function render(){
  cards.replaceChildren()
  for(const row of rows){
   const card=node('article','','card feedback-card'),head=node('div','','feedback-card-head'),date=new Date(row.created_at.replace(' ','T')+'Z')
   head.append(node('h4',row.name||'Một người bạn'),node('time',format.format(date)))
   const visibility=!row.is_public?'Gửi riêng':row.is_hidden?'Đã ẩn khỏi lưu bút chung':'Đang hiện công khai'
   const message=node('p',row.message,'feedback-message'),detail=node('p',`${visibility} · ${labels[row.telegram_status]||row.telegram_status}`,'feedback-delivery'),actions=node('div','','actions')
   if(row.telegram_error)detail.append(document.createTextNode(` · ${row.telegram_error}`))
   if(row.is_public)actions.append(action(row.is_hidden?'Hiện lại lời chúc':'Ẩn khỏi lưu bút',async()=>{await api('POST',{action:row.is_hidden?'show':'hide',id:row.id},'/api/admin/feedback');await load()}))
   if(['pending','failed'].includes(row.telegram_status))actions.append(action('Gửi lại Telegram',async()=>{await api('POST',{action:'retry',id:row.id},'/api/admin/feedback');status.textContent='Đã đưa tin vào hàng đợi. Bấm Cập nhật để xem kết quả.'}))
   card.append(head,message,detail,actions);cards.append(card)
  }
 }
 async function load(append=false){
  if(busy)return;busy=true;more.disabled=true;$('feedback-refresh').disabled=true
  const version=generation
  try{
   const data=await api('GET',undefined,`/api/admin/feedback${append&&cursor?`?before=${cursor}`:''}`)
   if(version!==generation)return
   rows=append?[...rows,...data.entries]:data.entries;cursor=data.nextCursor;render();more.hidden=!cursor
   $('feedback-summary').textContent=`${data.summary.total} lời nhắn đã lưu · ${data.summary.public} công khai · ${data.summary.pending} tin Telegram đang chờ`
   $('telegram-status').textContent=data.telegramConfigured?'Telegram đã có cấu hình. Lời nhắn mới được gửi ở nền.':'Telegram chưa có cấu hình. Lời nhắn vẫn lưu an toàn; điền TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID rồi nạp lại máy chủ.'
   retry.disabled=!data.telegramConfigured;status.textContent=rows.length?'':'Chưa có lời nhắn nào.'
  }catch(error){if(version===generation)status.textContent=error.message}finally{if(version===generation){busy=false;more.disabled=false;$('feedback-refresh').disabled=false}}
 }
 $('feedback-refresh').onclick=()=>load();more.onclick=()=>load(true)
 retry.onclick=async()=>{retry.disabled=true;try{await api('POST',{action:'retry'},'/api/admin/feedback');status.textContent='Đã đưa tin đang chờ vào hàng đợi. Bấm Cập nhật để xem kết quả.'}catch(e){status.textContent=e.message}finally{retry.disabled=false}}
 return {load,clear(){generation++;busy=false;rows=[];cursor=null;cards.replaceChildren();more.hidden=true;more.disabled=false;$('feedback-refresh').disabled=false;status.textContent='';$('feedback-summary').textContent='';$('telegram-status').textContent=''}}
}
