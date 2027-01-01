import { fail,post } from '../../_lib.js'
import { authorize } from '../../_admin.js'
import { flushFeedbackNotifications,telegramConfigured } from '../../_telegram.js'
export async function onRequestGet({request,env}){
  try{
    await authorize(request,env)
    const raw=new URL(request.url).searchParams.get('before'),cursor=raw===null?null:Number(raw)
    if(raw!==null&&(!/^[1-9]\d{0,15}$/.test(raw)||!Number.isSafeInteger(cursor)))throw fail(400,'Mốc lịch sử không hợp lệ')
    const {results}=await env.DB.prepare(`SELECT id,name,message,is_public,is_hidden,created_at,telegram_status,telegram_attempts,telegram_error,telegram_sent_at FROM feedback WHERE (?1 IS NULL OR id<?1) ORDER BY id DESC LIMIT 51`).bind(cursor).all()
    const summary=await env.DB.prepare(`SELECT COUNT(*) AS total,COALESCE(SUM(is_public=1 AND is_hidden=0),0) AS public,COALESCE(SUM(telegram_status IN ('pending','sending','failed')),0) AS pending FROM feedback`).first()
    return Response.json({entries:results.slice(0,50),nextCursor:results.length>50?results[49].id:null,telegramConfigured:telegramConfigured(env),summary},{headers:{'Cache-Control':'no-store'}})
  }catch(error){if(error instanceof Response)return error;return fail(500,'Chưa tải được lưu bút quản lý')}
}
export const onRequestPost=post(async(data,env,request,context)=>{
  await authorize(request,env)
  if(data.action==='retry'){
    if(!telegramConfigured(env))throw fail(503,'Chưa có TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID trên máy chủ')
    if(data.id!==undefined&&(!Number.isSafeInteger(data.id)||data.id<1))throw fail(400,'Mã lời chúc không hợp lệ')
    await env.DB.prepare(`UPDATE feedback SET telegram_next_at=NULL WHERE telegram_status='failed' AND (?1 IS NULL OR id=?1)`).bind(data.id??null).run()
    const job=flushFeedbackNotifications(env,{limit:3,firstId:data.id??null}).catch(()=>console.error('Chưa xử lý được hàng đợi Telegram'))
    if(context.waitUntil)context.waitUntil(job);else await job
    return Response.json({ok:true,queued:true},{status:202})
  }
  if(!['hide','show'].includes(data.action)||!Number.isSafeInteger(data.id)||data.id<1)throw fail(400,'Thao tác không hợp lệ')
  const result=await env.DB.prepare('UPDATE feedback SET is_hidden=?2 WHERE id=?1 AND is_public=1').bind(data.id,data.action==='hide'?1:0).run()
  if(!result.meta.changes)throw fail(404,'Không tìm thấy lời chúc công khai')
  return Response.json({ok:true})
})

// Pages không có onRequestHead; thiếu chốt này thì HEAD rơi xuống trình phục vụ tệp tĩnh
// và trả 200 trong khi GET trả 401 — route quản lý không được phép trả 200 cho phương thức nào cả.
export const onRequest = () => fail(405, 'Chỉ nhận GET, POST', { Allow: 'GET, POST' })
