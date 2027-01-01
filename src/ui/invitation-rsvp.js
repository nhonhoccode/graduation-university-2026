import { h } from './dom.js'
import { postJson } from './api.js'
import { fill } from '../content/fill.js'
import { answerLabels } from './rsvp.js'

let instance=0
export function invitationRsvp(guest){
  if(!guest?.token)return null
  const words=answerLabels(guest)
  const name=`attendance-${++instance}`
  const yes=h('input',{type:'radio',name,value:'yes'}),no=h('input',{type:'radio',name,value:'no'})
  const count=h('input',{type:'number',inputmode:'numeric',min:'0',max:'5',step:'1',value:'0'}),countBox=h('label',{class:'invite-rsvp-count',hidden:true},'Số người đi cùng',count)
  const note=h('textarea',{rows:'3',maxlength:'2000',placeholder:'Một lời nhắn cho Nhơn…'})
  const message=h('p',{role:'status','aria-live':'polite'}),submit=h('button',{type:'submit'},'Gửi phản hồi')
  yes.addEventListener('change',()=>{countBox.hidden=false});no.addEventListener('change',()=>{countBox.hidden=true})
  const form=h('form',{class:'invite-rsvp-form'},
    h('fieldset',null,h('legend',null,fill('{Ban} có đến được không?',guest)),h('label',{class:'invite-rsvp-option'},yes,` ${words.yes}`),h('label',{class:'invite-rsvp-option'},no,` ${words.no}`)),
    countBox,h('label',null,'Lời nhắn (không bắt buộc)',note),submit,message)
  form.addEventListener('submit',async event=>{
    event.preventDefault()
    const attending=yes.checked?true:no.checked?false:null,guests=attending?Number(count.value):0
    if(attending===null&&!note.value.trim()){message.textContent='Chọn một câu trả lời hoặc viết lời nhắn nhé.';return}
    if(!Number.isInteger(guests)||guests<0||guests>5){message.textContent='Số người đi cùng từ 0 đến 5 nhé.';return}
    submit.disabled=true;message.textContent='Đang gửi…'
    try{await postJson('/api/rsvp',{token:guest.token,attending,guests,note:note.value.trim()});message.textContent=fill('{Minh} đã nhận được phản hồi. Cảm ơn {ban} nhé!',guest)}
    catch{message.textContent='Chưa gửi được phản hồi. Bạn thử lại sau nhé.'}finally{submit.disabled=false}
  })
  return h('section',{class:'invite-rsvp','aria-label':'Trả lời thiệp'},h('h3',null,'Nhắn lại cho Nhơn'),h('p',null,'Chọn câu trả lời hoặc để lại vài dòng nhé.'),form)
}
