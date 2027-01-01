import { fill } from '../content/fill.js'
import { ending } from '../content/story.js'
import { readJson,writeJson } from '../progress.js'
import { ApiError,postJson } from './api.js'
import { h,isBusy,setBusy,setIdle } from './dom.js'
import { fullName } from './guest.js'
// LƯU BÚT LÀ RIÊNG TƯ. Chủ dự án chốt: khách gửi được, nhưng không ai đọc được lời chúc của ai —
// chỉ mình chủ đọc ở /quan-ly-thiep. Vì vậy không còn khối "Những lời chúc ở lại"
// (src/ui/guestbook-history.js vẫn nằm đó nhưng không ai gọi nữa) và không còn ô tick công khai.
// Muốn mở lại thì nhập createGuestbookHistory, gắn history.element vào cuối section, trả ô tick
// về, và bỏ ép is_public=0 ở functions/api/feedback.js.
const MAX=2000,uuid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
export function guestbookSection(guest){
  const DRAFT=`luu-but-nhap:${guest.token??'vang-lai'}`,draft=readJson(DRAFT)
  let submissionId=typeof draft?.submissionId==='string'?draft.submissionId:uuid(),fingerprint=''
  const error=h('p',{id:'luu-but-loi',class:'guestbook-error',hidden:true}),counter=h('p',{class:'guestbook-counter',hidden:true})
  const message=h('textarea',{id:'luu-but',class:'guestbook-message',rows:5,maxlength:MAX,placeholder:'Một kỷ niệm, một lời chúc…',oninput:onInput})
  const name=h('input',{id:'ky-ten',class:'guestbook-name',type:'text',maxlength:80,autocomplete:'name',placeholder:'Tên hoặc cách ký tên của bạn',oninput:saveDraft})
  // Ô mồi nhử chống spam. TÊN Ô PHẢI VÔ NGHĨA với tính năng tự điền: trước đây nó tên "website"
  // và nhãn "Website" — đúng hai thứ mà Chrome và trình quản lý mật khẩu nhắm vào. Khách nào bị
  // tự điền là máy chủ tưởng bot, lặng lẽ bỏ lời chúc đi mà vẫn báo "đã lưu".
  const trap=h('input',{type:'text',name:'ghi-chu-them',tabindex:-1,autocomplete:'off'})
  const send=h('button',{class:'guestbook-send',type:'submit'},'Gửi lời chúc'),sendError=h('p',{class:'guestbook-error',role:'alert',hidden:true})
  const fields=h('fieldset',{class:'guestbook-fields'},
    h('label',{for:'luu-but'},fill('Lời chúc của {ban}',guest)),message,error,counter,
    h('label',{for:'ky-ten'},'Tên hiển thị'),name,
    h('p',{class:'guestbook-privacy'},fill('Lời chúc này chỉ {minh} đọc, không hiện cho ai khác. Để trống tên nếu muốn ký là “Một người bạn”.',guest)),
    h('div',{class:'o-bay','aria-hidden':'true'},h('label',null,'Ghi chú thêm',trap)))
  const form=h('form',{novalidate:true,onsubmit:submit},fields,send,sendError)
  const more=h('button',{class:'guestbook-write-more',type:'button',onclick:()=>{done.hidden=true;message.focus()}},'Viết thêm một lời nhắn')
  const success=h('p',{role:'status'}),done=h('div',{class:'guestbook-success',hidden:true},success,more)
  function saveDraft(){
    const next=JSON.stringify([message.value,name.value])
    if(fingerprint&&next!==fingerprint)submissionId=uuid()
    fingerprint=next;writeJson(DRAFT,{message:message.value,name:name.value,submissionId})
  }
  function onInput(){
    const length=[...message.value].length;counter.hidden=length<1800;counter.textContent=`${length}/${MAX} ký tự`
    if(length){error.hidden=true;message.removeAttribute('aria-invalid');message.removeAttribute('aria-describedby')}
    saveDraft()
  }
  async function submit(event){
    event.preventDefault();if(isBusy(send))return
    if(!message.value.trim()){
      error.textContent=fill('Trang này còn trống, {ban} viết vài dòng nha.',guest);error.hidden=false;message.setAttribute('aria-invalid','true');message.setAttribute('aria-describedby',error.id);message.focus();return
    }
    saveDraft();sendError.hidden=true;done.hidden=true;setBusy(send,'Đang lưu lời chúc…');send.disabled=true;fields.disabled=true
    try{
      const result=await postJson('/api/feedback',{token:guest.token??undefined,name:name.value.trim()||undefined,message:message.value.trim(),isPublic:false,submissionId,'ghi-chu-them':trap.value})
      // Dính mồi nhử thì máy chủ trả đúng {ok:true}, KHÔNG có id — và không lưu gì cả. Trước đây
      // chỗ này vẫn báo "đã lưu", nên khách mất lời chúc mà cả hai bên đều không biết.
      if(result?.id===undefined)throw new ApiError('Không lưu được',0)
      success.textContent=fill('Đã gửi tới {minh} rồi. Cảm ơn {ban} nhé!',guest)
      message.value='';submissionId=uuid();onInput();done.hidden=false
      setIdle(send,'Gửi lời chúc')
    }catch(err){
      setIdle(send,'Gửi lại')
      if(err instanceof ApiError&&err.status===409){submissionId=uuid();saveDraft()}
      sendError.textContent=fill(err instanceof ApiError&&err.status===429?'Sổ vừa nhận nhiều lời chúc từ thiết bị này. {Ban} quay lại sau một tiếng nhé; nội dung vẫn được giữ ở đây.':'Chưa lưu được lời chúc. Nội dung vẫn còn, {ban} thử gửi lại nhé.',guest);sendError.hidden=false
    }finally{fields.disabled=false;send.disabled=false}
  }
  if(typeof draft?.message==='string')message.value=draft.message
  name.value=typeof draft?.name==='string'?draft.name:guest.name?fullName(guest):''
  fingerprint=JSON.stringify([message.value,name.value]);if(message.value)onInput()
  return h('section',{id:'so-luu-but',class:'guestbook','aria-labelledby':'luu-but-ten'},
    h('div',{class:'guestbook-compose'},
      h('div',{class:'guestbook-intro'},h('h2',{id:'luu-but-ten',tabindex:-1},ending.feedback.heading),h('p',null,fill(ending.feedback.prompt,guest)),h('img',{class:'guestbook-photo',src:'/anh/toan-canh-2011.jpg',alt:'Sân trường Đại học Công nghiệp TP.HCM năm 2011',width:1600,height:1121,loading:'lazy'})),
      h('div',{class:'guestbook-paper'},form,done)))
}
