import { fail, isToken, text } from '../../_lib.js'

import { authorize } from '../../_admin.js'

function newToken(){const alphabet='abcdefghijklmnopqrstuvwxyz234567',bytes=crypto.getRandomValues(new Uint8Array(10));return Array.from(bytes,b=>alphabet[b&31]).join('')}
function publicRow(r){return {token:r.token,name:r.name,call:r.call,self:r.self,group:r.guest_group,note:r.note,letter:r.letter,fastInvite:!!r.fast_invite,createdAt:r.created_at,updatedAt:r.updated_at,visits:{count:r.visit_count||0,lastSeen:r.visit_last_seen||null},reply:r.reply_updated_at?{attending:r.attending===null?null:!!r.attending,guests:r.guests,note:r.reply_note,updatedAt:r.reply_updated_at}:null}}
async function handle(context,handler){try{await authorize(context.request,context.env);return await handler(context)}catch(error){if(error instanceof Response)return error;console.error('Quản lý thiệp:',error);return fail(500,'Không thể lưu hoặc tải thiệp')}}
export const onRequestGet = context => handle(context,async({env})=>{
  const {results}=await env.DB.prepare(`SELECT i.*, r.attending, r.guests, r.note AS reply_note, r.updated_at AS reply_updated_at,
    v.visit_count,v.visit_last_seen FROM invitations i LEFT JOIN rsvp r ON r.token=i.token
    LEFT JOIN (SELECT token,COUNT(*) AS visit_count,MAX(last_seen) AS visit_last_seen FROM visit_sessions WHERE token IS NOT NULL GROUP BY token) v ON v.token=i.token
    ORDER BY i.created_at DESC, i.rowid DESC`).all()
  return Response.json({invitations:results.map(publicRow)},{headers:{'Cache-Control':'no-store'}})
})
export const onRequestPost = context => handle(context,async({env,request})=>{
  if(!request.headers.get('content-type')?.startsWith('application/json'))throw fail(415,'Chỉ nhận JSON')
  const raw=await request.text();if(new TextEncoder().encode(raw).length>24576)throw fail(413,'Dữ liệu quá lớn')
  let data;try{data=JSON.parse(raw)}catch{throw fail(400,'JSON không hợp lệ')}
  if(!data||typeof data!=='object'||Array.isArray(data))throw fail(400,'Dữ liệu không hợp lệ')
  if(data.action==='delete'){
    if(!isToken(data.token))throw fail(400,'Mã thiệp không hợp lệ')
    await env.DB.batch([env.DB.prepare('DELETE FROM rsvp WHERE token=?1').bind(data.token),env.DB.prepare('DELETE FROM invitations WHERE token=?1').bind(data.token)])
    return Response.json({ok:true})
  }
  const name=text(data.name,80,'Tên'),call=text(data.call,30,'Cách gọi'),self=text(data.self,30,'Xưng hô'),note=text(data.note,1000,'Lời nhắn'),letter=text(data.letter,4000,'Thư riêng')
  if(!name||!call||!self)throw fail(400,'Nhập tên và cách xưng hô')
  if(!['friend','teacher','family'].includes(data.group))throw fail(400,'Nhóm khách không hợp lệ')
  const fast=data.fastInvite===true?1:0
  if(data.token){
    if(!isToken(data.token))throw fail(400,'Mã thiệp không hợp lệ')
    const result=await env.DB.prepare(`UPDATE invitations SET name=?2,call=?3,self=?4,guest_group=?5,note=?6,letter=?7,fast_invite=?8,updated_at=datetime('now') WHERE token=?1`).bind(data.token,name,call,self,data.group,note,letter,fast).run()
    if(!result.meta.changes)throw fail(404,'Không tìm thấy thiệp')
    return Response.json({ok:true,token:data.token})
  }
  for(let attempt=0;attempt<4;attempt++){
    const token=newToken()
    const result=await env.DB.prepare('INSERT OR IGNORE INTO invitations (token,name,call,self,guest_group,note,letter,fast_invite) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)').bind(token,name,call,self,data.group,note,letter,fast).run()
    if(result.meta.changes)return Response.json({ok:true,token})
  }
  throw fail(500,'Không tạo được mã thiệp, thử lại nhé')
})

// Pages không có onRequestHead; thiếu chốt này thì HEAD rơi xuống trình phục vụ tệp tĩnh
// và trả 200 trong khi GET trả 401 — route quản lý không được phép trả 200 cho phương thức nào cả.
export const onRequest = () => fail(405, 'Chỉ nhận GET, POST', { Allow: 'GET, POST' })
