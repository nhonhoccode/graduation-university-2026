import { guestExists } from './_lib.js'

export const telegramConfigured=env=>!!(env.TELEGRAM_BOT_TOKEN?.trim()&&env.TELEGRAM_CHAT_ID?.trim())

// Không ghi lỗi fetch/URL vào log: URL của Telegram có chứa khóa bot.
export async function sendTelegram(env,message){
  if(!telegramConfigured(env))return {ok:false,error:'Chưa cấu hình Telegram',retryAfter:300}
  const text=message.length>3900?`${message.slice(0,3800).toWellFormed()}\n… Xem đầy đủ trong trang quản lý.`:message
  try{
    const response=await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN.trim()}/sendMessage`,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID.trim(),text,link_preview_options:{is_disabled:true}}),signal:AbortSignal.timeout(6000),
    })
    const body=await response.json().catch(()=>null)
    if(response.ok&&body?.ok===true)return {ok:true,messageId:body.result?.message_id??null}
    const retry=Number(body?.parameters?.retry_after)
    return {ok:false,error:`Telegram HTTP ${response.status} / ${Number(body?.error_code)||'phản hồi không hợp lệ'}`,retryAfter:Number.isFinite(retry)&&retry>0?Math.min(retry,86400):null}
  }catch{return {ok:false,error:'Telegram chưa phản hồi hoặc kết nối bị gián đoạn',retryAfter:null}}
}
const DUE=`((telegram_status IN ('pending','failed') AND (telegram_next_at IS NULL OR telegram_next_at<=datetime('now'))) OR (telegram_status='sending' AND telegram_locked_until<=datetime('now')))`

// Khách mở link riêng mà không gõ tên thì tên vẫn suy ra được từ token, đừng báo về là "Một người bạn".
// Tra invitations trước (link ?thiep=), rồi mới tới trang build sẵn /m/<token>/ khi biết URL yêu cầu.
// Người nhà gọi theo vai: "ba", không phải "ba Tuấn", giống fullName() ở src/ui/guest.js.
const label=guest=>{
  if(!guest?.name)return ''
  const group=guest.guest_group??guest.group
  return (group==='family'?guest.call??'':`${guest.call??''} ${guest.name}`).trim()
}
async function senderLabel(env,token,typed,requestUrl){
  let fromToken=''
  if(token){
    try{
      if(env.DB)fromToken=label(await env.DB.prepare('SELECT name,call,guest_group FROM invitations WHERE token=?1').bind(token).first())
      if(!fromToken&&requestUrl)fromToken=label(await guestExists(env,token,requestUrl))
    }catch{/* DB cũ chưa có bảng invitations, hoặc không đọc được trang khách */}
  }
  if(typed&&fromToken&&typed!==fromToken)return `${typed} (link của ${fromToken})`
  return typed||fromToken||'Một người bạn'
}
export async function flushFeedbackNotifications(env,{limit=3,firstId=null,requestUrl=null}={}){
  const summary={configured:telegramConfigured(env),sent:0,failed:0}
  if(!summary.configured||!env.DB)return summary
  const {results}=await env.DB.prepare(`SELECT id FROM feedback WHERE ${DUE} ORDER BY id ASC LIMIT ?1`).bind(Math.min(20,Math.max(1,limit))).all()
  const ids=[...new Set([firstId,...results.map(row=>row.id)].filter(id=>Number.isSafeInteger(id)&&id>0))].slice(0,limit)
  for(const id of ids){
    const row=await env.DB.prepare(`UPDATE feedback SET telegram_status='sending',telegram_attempts=telegram_attempts+1,telegram_locked_until=datetime('now','+45 seconds') WHERE id=?1 AND ${DUE} RETURNING id,token,name,message,is_public,telegram_attempts`).bind(id).first()
    if(!row)continue
    const status=row.is_public?'Công khai trên lưu bút':'Gửi riêng cho Nhơn'
    const answer=await sendTelegram(env,`📖 Lời chúc mới #${row.id}\nTừ: ${await senderLabel(env,row.token,row.name,requestUrl)}\n${status}\n\n${row.message}`)
    if(answer.ok){
      await env.DB.prepare(`UPDATE feedback SET telegram_status='sent',telegram_sent_at=datetime('now'),telegram_message_id=?2,telegram_locked_until=NULL,telegram_error=NULL,telegram_next_at=NULL WHERE id=?1`).bind(id,answer.messageId).run();summary.sent++
    }else{
      const delay=answer.retryAfter??Math.min(3600,30*2**Math.min(row.telegram_attempts,7))
      await env.DB.prepare(`UPDATE feedback SET telegram_status='failed',telegram_error=?2,telegram_next_at=datetime('now',?3),telegram_locked_until=NULL WHERE id=?1`).bind(id,answer.error,`+${delay} seconds`).run();summary.failed++
      if(answer.retryAfter)break
    }
    if(ids.length>1)await new Promise(resolve=>setTimeout(resolve,1100))
  }
  return summary
}
