import {readFileSync,writeFileSync,chmodSync,existsSync} from 'node:fs'
const file='.dev.vars'
const unquote=value=>value.trim().replace(/^(['"])(.*)\1$/,'$2')
const raw=existsSync(file)?readFileSync(file,'utf8'):''
const match=raw.match(/^TELEGRAM_BOT_TOKEN[\t ]*=[\t ]*(.*)$/m),token=match?unquote(match[1]):''
async function call(method){
  let response
  try{response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{signal:AbortSignal.timeout(10000)})}catch{throw Error('Chưa kết nối được Telegram. Kiểm tra mạng rồi chạy lại nhé.')}
  const body=await response.json().catch(()=>null)
  if(!response.ok||!body?.ok)throw Error(`Telegram trả mã ${response.status}. Kiểm tra token; nếu bot đang dùng webhook, hãy dùng bot mới riêng cho lưu bút.`)
  return body.result
}
try{
  if(!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token))throw Error('Dán token BotFather cấp vào dòng TELEGRAM_BOT_TOKEN= trong .dev.vars, rồi chạy lại lệnh này. Token không được in ra terminal.')
  const bot=await call('getMe'),updates=await call('getUpdates?limit=100&timeout=0'),chats=new Map()
  for(const update of updates){const chat=(update.message??update.edited_message??update.channel_post)?.chat;if(chat)chats.set(String(chat.id),chat)}
  if(!chats.size)throw Error(`Mở https://t.me/${bot.username}, bấm Start hoặc gửi /start, rồi chạy lại lệnh này.`)
  if(chats.size>1){
    console.log('Bot có nhiều nơi nhận. Điền một Chat ID vào TELEGRAM_CHAT_ID= trong .dev.vars:')
    for(const [id,chat]of chats)console.log(`${id} — ${chat.title||[chat.first_name,chat.last_name].filter(Boolean).join(' ')||chat.type}`)
  }else{
    const id=[...chats.keys()][0],line=`TELEGRAM_CHAT_ID=${id}`
    const latest=readFileSync(file,'utf8')
    if(unquote(latest.match(/^TELEGRAM_BOT_TOKEN[\t ]*=[\t ]*(.*)$/m)?.[1]||'')!==token)throw Error('Token vừa thay đổi trong file. Chạy lại lệnh để dùng cấu hình mới nhé.')
    const next=/^TELEGRAM_CHAT_ID[\t ]*=.*$/m.test(latest)?latest.replace(/^TELEGRAM_CHAT_ID[\t ]*=.*$/m,line):`${latest.trimEnd()}\n${line}\n`
    writeFileSync(file,next);chmodSync(file,0o600)
    console.log(`Đã nhận diện bot @${bot.username} và lưu Chat ID vào .dev.vars. Không có tin nhắn thử nào được gửi.`)
    console.log('Khởi động lại Pages dev để nạp cấu hình mới. Tin lưu bút đang chờ có thể gửi lại từ trang quản lý.')
  }
}catch(error){console.error(error.message);process.exitCode=1}
