import { dismissDialog, h } from '../ui/dom.js'
import { site } from '../content/story.js'
import { fill } from '../content/fill.js'

export function showCeremonyResult({name,guest,certificate,letterCount=14,soundControl}){
  const soundHome=soundControl?.parentNode,soundNext=soundControl?.nextSibling
  const [year,month,day]=site.ceremony.isoDate.split('-')
  const explore=h('button',{type:'button',class:'ceremony-primary'},'Mở cuốn sổ ký ức')
  const invite=h('button',{type:'button',class:'ceremony-secondary'},'Xem lại thiệp mời')
  const replay=h('button',{type:'button',class:'ceremony-secondary'},'Xem lại lễ nhận bằng')
  const stay=h('button',{type:'button',class:'ceremony-result-close','aria-label':'Đóng lời chúc và ở lại hội trường',title:'Ở lại hội trường'},h('span',{'aria-hidden':'true'},'×'))
  const title=h('h2',{id:'ceremony-result-title',tabindex:-1},h('span',{class:'ceremony-result-name'},name),h('br'),'tốt nghiệp rồi!')
  const filename=String(name).normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,64)||'nhon'
  const dialog=h('dialog',{class:'ceremony-result','aria-labelledby':'ceremony-result-title','aria-describedby':'ceremony-result-note'},stay,
    h('header',{class:'ceremony-result-intro'},
      h('p',{class:'ceremony-result-date'},h('time',{datetime:site.ceremony.isoDate},`${day}.${month}.${year}`),' · Ngày vui ở IUH'),title),
    h('figure',{class:'ceremony-result-keepsake'},
      h('img',{class:'ceremony-certificate',src:certificate,alt:`Kỷ vật bằng tốt nghiệp của ${name}`,width:1200,height:820}),
      h('figcaption',null,
        h('div',null,h('strong',null,'Kỷ vật ngày tốt nghiệp'),h('span',null,site.owner.degree),h('span',null,`${site.owner.faculty} · ${year}`)),
        h('a',{class:'ceremony-certificate-save',href:certificate,download:`ky-niem-tot-nghiep-${filename}.png`},'Lưu ảnh'))),
    h('div',{class:'ceremony-result-content'},
      h('p',{id:'ceremony-result-note',class:'ceremony-result-note'},fill('Cảm ơn {ban} đã đến chung vui. Có {ban} ở đây, ngày này lại thêm một kỷ niệm đẹp.',guest)),
      soundControl?h('div',{class:'ceremony-result-audio'},soundControl):null,
      h('div',{class:'ceremony-book-preview'},
        h('img',{src:'/bia-so.jpg',alt:'Bìa cuốn sổ lưu bút của Nhơn',width:48,height:64}),
        h('div',null,h('h3',null,fill('Bốn năm, kể {ban} nghe.',guest)),h('p',null,`${letterCount} trang ký ức, từ ngày đầu lên Sài Gòn đến hôm nay.`))),
      h('div',{class:'ceremony-result-actions'},explore,h('div',{class:'ceremony-result-links'},replay,invite))))
  document.body.classList.add('ceremony-result-open')
  try{document.body.append(dialog);dialog.showModal();title.focus({preventScroll:true})}
  catch(error){if(soundHome)soundHome.insertBefore(soundControl,soundNext);document.body.classList.remove('ceremony-result-open');dialog.remove();throw error}
  return new Promise(resolve=>{
    let finished=false
    const choose=value=>{if(finished)return;finished=true;if(soundHome)soundHome.insertBefore(soundControl,soundNext);dismissDialog(dialog);document.body.classList.remove('ceremony-result-open');if(value==='stay')document.querySelector('#hall-continue')?.focus({preventScroll:true});resolve(value)}
    explore.onclick=()=>choose('explore');invite.onclick=()=>choose('invite');stay.onclick=()=>choose('stay');replay.onclick=()=>choose('replay')
    dialog.addEventListener('cancel',event=>{event.preventDefault();choose('stay')})
  })
}
