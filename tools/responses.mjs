// npm run responses              đọc D1 thật (--remote)
// npm run responses -- --local   đọc D1 local, tham số phía sau chuyển nguyên cho wrangler
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const RSVP_SQL = 'SELECT token, attending, guests, note, updated_at FROM rsvp ORDER BY updated_at DESC'
const FEEDBACK_SQL = 'SELECT token, name, message, created_at FROM feedback ORDER BY id DESC'

// Nội dung do người lạ gửi: bỏ ký tự điều khiển để không chạy được escape code trên terminal.
const oneLine = value => String(value ?? '').replace(/[\u0000-\u001F\u007F-\u009F]+/g, ' ').trim()

export function report(rsvp, feedback, guests) {
  const byToken = new Map(guests.filter(g => g.token).map(g => [g.token, oneLine(`${g.call ?? 'bạn'} ${g.name}`)]))
  const guestName = token => byToken.get(token) ?? `(không rõ) ${oneLine(token)}`
  return {
    rsvp: rsvp.map(r => ({
      'Khách': guestName(r.token),
      'Trả lời': r.attending === null ? 'chỉ nhắn' : r.attending ? 'đi' : 'không',
      'Đi cùng': r.attending ? r.guests : 0,
      'Lời nhắn': oneLine(r.note),
      'Lúc (UTC)': r.updated_at,
    })),
    attending: rsvp.filter(r => r.attending).length,
    declined: rsvp.filter(r => r.attending === 0).length,
    noteOnly: rsvp.filter(r => r.attending === null).length,
    // guests là số người đi cùng, chưa tính khách.
    expected: rsvp.reduce((sum, r) => sum + (r.attending ? 1 + r.guests : 0), 0),
    feedback: feedback.map(f => ({
      'Khách': f.token ? guestName(f.token) : 'vãng lai',
      'Ký tên': oneLine(f.name),
      'Nội dung': oneLine(f.message),
      'Lúc (UTC)': f.created_at,
    })),
  }
}

function query(sql, target) {
  const db = /database_name\s*=\s*"([^"]+)"/.exec(readFileSync('wrangler.toml', 'utf8'))[1]
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', db, ...target, '--json', '--command', sql], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 64 * 1024 * 1024,
  })
  return JSON.parse(out)[0].results
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const target = process.argv.slice(2).length ? process.argv.slice(2) : ['--remote']
  const guests = existsSync('private/guests.json') ? JSON.parse(readFileSync('private/guests.json', 'utf8')) : []
  const r = report(query(RSVP_SQL, target), query(FEEDBACK_SQL, target), guests)

  console.log('RSVP')
  if (r.rsvp.length) console.table(r.rsvp)
  else console.log('Chưa có ai trả lời')
  console.log(`Đi: ${r.attending}, không đi: ${r.declined}, chỉ nhắn: ${r.noteOnly}, tổng người dự kiến: ${r.expected}`)
  console.log('\nFeedback')
  if (r.feedback.length) console.table(r.feedback)
  else console.log('Chưa có feedback')
}
