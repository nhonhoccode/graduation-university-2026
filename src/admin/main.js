import { createFeedbackManager } from './feedback.js'
import { createVisitManager } from './visits.js'
const $=id=>document.getElementById(id),form=$('guest-form'),status=$('status')
let key=sessionStorage.getItem('invitation-admin-key')||'',editing=null,items=[],authGeneration=0
const defaults={friend:['bạn','mình'],teacher:['thầy','em'],family:['ba','con']}
const say=message=>{status.textContent=message}
async function api(method='GET',body,path='/api/admin/invitations'){
  const res=await fetch(path,{method,headers:{authorization:`Bearer ${key}`,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'})
  const data=await res.json().catch(()=>({error:'Máy chủ chưa sẵn sàng'}));if(!res.ok)throw Error(data.error||'Không thể tải dữ liệu');return data
}
const feedbackManager=createFeedbackManager({api})
const visitManager=createVisitManager({api})
const adminTabs=[...document.querySelectorAll('[data-admin-panel]')]
function selectAdminPanel(id,reload=true){
  for(const tab of adminTabs){const selected=tab.dataset.adminPanel===id;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;$(tab.dataset.adminPanel).hidden=!selected}
  if(reload&&key){if(id==='visit-manager')visitManager.load();if(id==='feedback-manager')feedbackManager.load()}
}
for(const [index,tab] of adminTabs.entries()){
  tab.onclick=()=>selectAdminPanel(tab.dataset.adminPanel)
  tab.onkeydown=event=>{let next;if(event.key==='ArrowRight')next=(index+1)%adminTabs.length;else if(event.key==='ArrowLeft')next=(index-1+adminTabs.length)%adminTabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=adminTabs.length-1;if(next===undefined)return;event.preventDefault();selectAdminPanel(adminTabs[next].dataset.adminPanel);adminTabs[next].focus()}
}
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
const button=(text,fn,cls='secondary')=>{const b=node('button',text,cls);b.type='button';b.onclick=fn;return b}
function reset(){editing=null;form.reset();form.elements.call.value='bạn';form.elements.self.value='mình';$('form-title').textContent='Tạo thiệp mới';$('cancel').hidden=true}
function edit(g){editing=g.token;for(const f of ['name','group','call','self','note','letter'])form.elements[f].value=g[f]||'';form.elements.fastInvite.checked=g.fastInvite;$('form-title').textContent='Sửa thiệp';$('cancel').hidden=false;form.scrollIntoView({behavior:'smooth'});form.elements.name.focus()}
function render(){
  $('summary').textContent=`${items.length} thiệp · ${items.filter(g=>g.reply).length} phản hồi`
  const cards=$('cards');cards.replaceChildren()
  if(!items.length){cards.append(node('p','Chưa có thiệp. Anh thêm người đầu tiên ở phía trên nhé.'));return}
  for(const g of items){
    const card=node('article','','card'),title=node('h4',`${g.call} ${g.name}`),link=new URL('/',location.origin);link.searchParams.set('thiep',g.token)
    const href=node('a',link.href,'link');href.href=link.href;href.target='_blank';href.rel='noopener noreferrer'
    const detail=node('p',g.note||'Chưa có lời nhắn riêng.')
    const r=g.reply,answer=r?(r.attending===null?'Chỉ gửi lời nhắn':r.attending?`Sẽ đến${r.guests?` · đi cùng ${r.guests} người`:''}`:'Không đến được'):'Chưa phản hồi'
    const reply=node('p',answer+(r?.note?` · ${r.note}`:''),'reply')
    const visits=node('p',g.visits?.count?`Đã mở ${g.visits.count} lượt · Gần nhất ${new Date(g.visits.lastSeen*1000).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}`:'Chưa mở link thiệp','invitation-visits')
    const actions=node('div','','actions')
    const copy=button('Sao chép link',async()=>{try{await navigator.clipboard.writeText(link.href);say('Đã sao chép link thiệp.')}catch{say('Chưa sao chép được; anh mở và sao chép link hiển thị nhé.')}})
    const remove=button('Xóa',async()=>{if(!confirm(`Xóa thiệp của ${g.name} và phản hồi gắn với thiệp này?`))return;try{await api('POST',{action:'delete',token:g.token});await load();say('Đã xóa thiệp.')}catch(e){say(e.message)}},'secondary delete')
    actions.append(copy,button('Sửa',()=>edit(g)),remove);card.append(title,href,visits,detail,reply,actions);cards.append(card)
  }
}
async function load(){const version=authGeneration,authKey=key,data=await api();if(version!==authGeneration||key!==authKey)return;items=data.invitations;render();$('login').hidden=true;$('manager').hidden=false;sessionStorage.setItem('invitation-admin-key',key);say('');await Promise.all([feedbackManager.load(),visitManager.load()])}
$('login-form').onsubmit=async e=>{e.preventDefault();authGeneration++;key=$('admin-key').value;try{await load();$('admin-key').value=''}catch(err){key='';say(err.message)}}
$('logout').onclick=()=>{authGeneration++;key='';sessionStorage.removeItem('invitation-admin-key');$('manager').hidden=true;$('login').hidden=false;reset();feedbackManager.clear();visitManager.clear();selectAdminPanel('visit-manager',false);$('cards').replaceChildren();items=[];$('summary').textContent='';say('Đã khóa trang.')}
$('refresh').onclick=async()=>{try{await load();say('Đã cập nhật danh sách.')}catch(err){say(err.message)}}
$('cancel').onclick=reset
form.elements.group.onchange=()=>{const [call,self]=defaults[form.elements.group.value];form.elements.call.value=call;form.elements.self.value=self}
form.onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(form));data.fastInvite=form.elements.fastInvite.checked;if(editing)data.token=editing;const submit=form.querySelector('[type=submit]');submit.disabled=true;try{await api('POST',data);reset();await load();say('Đã lưu thiệp. Anh có thể sao chép link riêng.')}catch(err){say(err.message)}finally{submit.disabled=false}}
if(key)load().catch(err=>{key='';sessionStorage.removeItem('invitation-admin-key');say(err.message)})
