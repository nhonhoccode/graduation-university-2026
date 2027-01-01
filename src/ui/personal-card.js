import { fullName } from './guest.js'
import { fill } from '../content/fill.js'
import { h } from './dom.js'

// Giữ nguyên ảnh thiệp gốc; thêm một dải giấy ghi tên và lời nhắn riêng ở cuối ảnh tải về.
export function personalCardDownload(guest){
  if(!guest?.name)return h('a',{class:'personal-download',href:'/thiep.jpg',download:'thiep-moi-tot-nghiep.jpg'},'Lưu ảnh thiệp về máy')
  const status=h('span',{class:'personal-download-status',role:'status','aria-live':'polite'})
  const button=h('button',{class:'personal-download',type:'button'},'Tải thiệp có tên người nhận')
  button.addEventListener('click',async()=>{
    button.disabled=true;status.textContent='Đang tạo ảnh thiệp…'
    try{
      const img=new Image();img.src='/thiep.jpg';await img.decode()
      await document.fonts.load('600 46px "Be Vietnam Pro"',fullName(guest))
      const c=document.createElement('canvas'),ctx=c.getContext('2d'),w=img.naturalWidth
      ctx.font='500 31px sans-serif';const max=w-140,lines=[]
      for(const paragraph of fill(guest.note||'',guest).split('\n')){
        let line='';for(const word of paragraph.split(/\s+/).filter(Boolean)){const next=line?`${line} ${word}`:word;if(ctx.measureText(next).width>max&&line){lines.push(line);line=word}else line=next}if(line)lines.push(line)
      }
      c.width=w;c.height=img.naturalHeight+230+lines.length*43
      ctx.drawImage(img,0,0);ctx.fillStyle='#faf5e9';ctx.fillRect(0,img.naturalHeight,w,c.height-img.naturalHeight)
      ctx.fillStyle='#b38759';ctx.fillRect(0,img.naturalHeight,w,8)
      ctx.textAlign='center';ctx.fillStyle='#365d4e';ctx.font='600 27px sans-serif';ctx.fillText('THIỆP MỜI DÀNH RIÊNG CHO',w/2,img.naturalHeight+66)
      ctx.fillStyle='#233e38';ctx.font='600 46px "Be Vietnam Pro", serif';ctx.fillText(fullName(guest),w/2,img.naturalHeight+126,w-100)
      ctx.fillStyle='#5e6a5c';ctx.font='500 31px sans-serif';lines.forEach((line,i)=>ctx.fillText(line,w/2,img.naturalHeight+185+i*43,w-140))
      const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.92));if(!blob)throw Error('Không tạo được ảnh')
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='thiep-moi-rieng.jpg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
      status.textContent='Đã tải ảnh thiệp có tên người nhận.'
    }catch{status.textContent='Chưa tạo được ảnh, bạn thử lại nhé.'}finally{button.disabled=false}
  })
  return h('div',{class:'personal-download-wrap'},button,status)
}
