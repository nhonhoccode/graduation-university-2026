import {get, fail,hashIp,isToken,ok,post,text } from '../_lib.js'
import { flushFeedbackNotifications } from '../_telegram.js'

const INSERT_LIMITED=`INSERT OR IGNORE INTO feedback(token,name,message,ip_hash,is_public,request_id,telegram_status)
 SELECT ?1,?2,?3,?4,?5,?6,'pending'
 WHERE (SELECT COUNT(*) FROM feedback WHERE ip_hash=?4 AND created_at>datetime('now','-1 hour'))<5
 AND (SELECT COUNT(*) FROM feedback WHERE created_at>datetime('now','-1 hour'))<200`
const publicEntry=row=>({id:row.id,name:row.name||'Một người bạn',message:row.message,createdAt:row.created_at.replace(' ','T')+'Z'})
export const onRequest=()=>fail(405,'Chỉ nhận GET hoặc POST',{Allow:'GET, POST'})
export const onRequestGet = get(async ({request,env})=>{
  try{
    if(!env.DB)return fail(503,'Lưu bút chưa sẵn sàng')
    const cursor=new URL(request.url).searchParams.get('before')
    if(cursor!==null&&(!/^[1-9]\d{0,15}$/.test(cursor)||!Number.isSafeInteger(Number(cursor))))return fail(400,'Mốc lịch sử không hợp lệ')
    const {results}=await env.DB.prepare(`SELECT id,name,message,created_at FROM feedback WHERE is_public=1 AND is_hidden=0 AND (?1 IS NULL OR id<?1) ORDER BY id DESC LIMIT 21`).bind(cursor===null?null:Number(cursor)).all()
    const total=await env.DB.prepare('SELECT COUNT(*) AS total FROM feedback WHERE is_public=1 AND is_hidden=0').first()
    return Response.json({entries:results.slice(0,20).map(publicEntry),nextCursor:results.length>20?results[19].id:null,total:total.total},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
  }catch{console.error('Không tải được lưu bút');return fail(500,'Chưa tải được lịch sử lời chúc')}
})
export const onRequestPost=post(async(data,env,request,context)=>{
  // Mồi nhử chống spam. Tên trường ĐỔI TỪ "website" sang "ghi-chu-them": tên cũ đúng loại mà
  // Chrome và trình quản lý mật khẩu tự điền, nên khách thật bị tính là bot, lời chúc bị bỏ im lặng.
  const moiNhu=data['ghi-chu-them']
  if(moiNhu!==undefined&&moiNhu!==null&&moiNhu!=='')return ok()
  // Khách chỉ thấy 503 chung, nhưng log phải nói rõ thiếu gì, kẻo deploy thiếu secret mà không ai biết.
  if(!env.DB||!env.IP_SALT){
    console.error(`Lưu bút thiếu cấu hình: ${[!env.DB&&'binding DB',!env.IP_SALT&&'secret IP_SALT'].filter(Boolean).join(', ')}`)
    throw fail(503,'Lưu bút chưa được cấu hình')
  }
  const origin=request.headers.get('origin')
  if(origin&&origin!==new URL(request.url).origin)throw fail(403,'Gửi lời chúc từ trang thiệp nhé')
  const token=data.token??null
  if(token!==null&&!isToken(token))throw fail(400,'Mã thiệp không hợp lệ')
  if(data.isPublic!==undefined&&typeof data.isPublic!=='boolean')throw fail(400,'Lựa chọn công khai không hợp lệ')
  // LƯU BÚT LÀ RIÊNG TƯ: ép bằng 0 ở máy chủ, không tin vào data.isPublic. Chủ dự án chốt là khách
  // gửi được nhưng không ai đọc được của ai; chặn ở trình duyệt thôi thì một yêu cầu tự chế vẫn
  // đẩy được lời chúc lên khối công khai. Mở lại thì trả về data.isPublic===true?1:0.
  const name=text(data.name,80,'Tên').replace(/\s+/g,' '),message=text(data.message,2000,'Lời chúc'),isPublic=0
  if(!message)throw fail(400,'Lời chúc không được để trống')
  const requestId=data.submissionId??crypto.randomUUID()
  if(typeof requestId!=='string'||!/^[a-zA-Z0-9-]{20,80}$/.test(requestId))throw fail(400,'Mã gửi không hợp lệ')
  const ipHash=await hashIp(request.headers.get('CF-Connecting-IP')??'',env.IP_SALT)
  const result=await env.DB.prepare(INSERT_LIMITED).bind(token,name||null,message,ipHash,isPublic,requestId).run()
  const row=await env.DB.prepare('SELECT id,token,name,message,is_public,is_hidden,created_at FROM feedback WHERE request_id=?1').bind(requestId).first()
  if(!row)throw fail(429,'Gửi nhiều quá, thử lại sau một giờ')
  if(row.token!==token||(row.name||'')!==name||row.message!==message||row.is_public!==isPublic)throw fail(409,'Nội dung lần gửi đã thay đổi, thử gửi lại nhé')
  const job=flushFeedbackNotifications(env,{limit:3,firstId:row.id,requestUrl:request.url}).catch(()=>console.error('Chưa xử lý được hàng đợi Telegram'))
  if(context.waitUntil)context.waitUntil(job);else await job
  return Response.json({ok:true,id:row.id,isPublic:!!row.is_public,entry:row.is_public&&!row.is_hidden?publicEntry(row):null,duplicate:!result.meta.changes},{headers:{'Cache-Control':'no-store'}})
})
