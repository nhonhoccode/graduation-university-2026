import { fail, get, isToken } from '../_lib.js'

export const onRequestGet = get(async ({request,env})=>{
  const token=new URL(request.url).searchParams.get('token')
  if(!isToken(token))return fail(400,'Mã thiệp không hợp lệ')
  if(!env.DB)return fail(503,'Chưa có dữ liệu thiệp')
  try{
    const r=await env.DB.prepare('SELECT token,name,call,self,guest_group,note,letter,fast_invite FROM invitations WHERE token=?1').bind(token).first()
    if(!r)return fail(404,'Không tìm thấy thiệp')
    return Response.json({token:r.token,name:r.name,call:r.call,self:r.self,group:r.guest_group,note:r.note,letter:r.letter,fastInvite:!!r.fast_invite},{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}})
  }catch(error){console.error('Không tải được thiệp',error);return fail(503,'Chưa tải được thiệp')}
})

// Pages không có onRequestHead; thiếu chốt này thì HEAD rơi xuống trình phục vụ tệp tĩnh
// và trả 200 trong khi GET trả 401 — route quản lý không được phép trả 200 cho phương thức nào cả.
export const onRequest = () => fail(405, 'Chỉ nhận GET', { Allow: 'GET' })
