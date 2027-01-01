import { fill } from '../content/fill.js'
import { readJson, writeJson } from '../progress.js'
import { ApiError, postJson } from './api.js'
import { h, isBusy, setBusy, setIdle, setKids } from './dom.js'
import { stamp } from './paper.js'

const MAX_GUESTS = 5

// attending null = khách không chọn ô, chỉ gửi lời nhắn.
const stampText = (answer) => (answer.attending === false ? 'Hẹn dịp khác' : 'Đã nhận')

function summary(answer, guest) {
  if (answer.attending === null) return fill('{Minh} nhận được lời nhắn rồi, cảm ơn {ban} nha.', guest)
  if (!answer.attending) return fill('{Ban} bận hôm đó rồi. Hẹn {ban} dịp khác nha.', guest)
  return fill(answer.guests ? `{Ban} sẽ tới, đi cùng ${answer.guests} người.` : '{Ban} sẽ tới.', guest)
}

// Người lớn tự xưng theo vai ("Cô sẽ tới"). Xét group chứ không xét call: bạn bè gọi là "cậu" vẫn là "Mình sẽ tới".
export function answerLabels(guest) {
  const toi = guest.group === 'friend' ? 'mình' : '{ban}'
  return { yes: fill(`${toi} sẽ tới`, guest), no: fill(`Tiếc quá, ${toi} bận`, guest) }
}

// onStamp đổi con dấu trên thiệp theo câu trả lời.
export function rsvpSection(guest, onStamp) {
  const key = `rsvp:${guest.token}`
  let count = 0

  const box = (value, label) => {
    const input = h('input', { type: 'radio', name: 'tham-du', value, onchange: toggleExtra })
    return { input, label: h('label', { class: 'o-chon' }, input, h('span', null, label)) }
  }
  const labels = answerLabels(guest)
  const yes = box('co', labels.yes)
  const no = box('khong', labels.no)
  const choiceError = h('p', { id: 'rsvp-loi-chon', class: 'loi', hidden: true })

  const num = h('output', { class: 'dem-so', 'aria-live': 'polite' }, '0')
  const minus = h('button', { class: 'nut nut-phu dem-nut', type: 'button', 'aria-label': 'Bớt một người', disabled: true, onclick: () => setCount(count - 1, plus) }, '−')
  const plus = h('button', { class: 'nut nut-phu dem-nut', type: 'button', 'aria-label': 'Thêm một người', onclick: () => setCount(count + 1, minus) }, '+')
  const countLabel = h('span', { id: 'rsvp-dem', class: 'nhan-o' }, fill('Số người đi cùng (không tính {ban})', guest))
  const note = h('textarea', { id: 'rsvp-nhan', class: 'o-nhap', rows: 3, maxlength: 2000 })
  const extra = h('div', { class: 'rsvp-them', hidden: true },
    countLabel,
    h('div', { class: 'dem', role: 'group', 'aria-labelledby': 'rsvp-dem' }, minus, num, plus))
  const noteBox = h('div', { class: 'rsvp-them' },
    h('label', { class: 'nhan-o', for: 'rsvp-nhan' }, 'Lời nhắn (không bắt buộc)'),
    note)

  const send = h('button', { class: 'nut', type: 'submit' }, 'Gửi câu trả lời')
  const sendError = h('p', { class: 'loi', role: 'alert', hidden: true })
  const question = fill('{Ban} có tới được không?', guest)
  // Câu hỏi hiện ở đầu phiếu, legend giữ lại cho trình đọc màn hình đọc theo nhóm ô chọn.
  const fields = h('fieldset', { class: 'vo' },
    h('legend', { class: 'an' }, question),
    yes.label, no.label, extra, noteBox, choiceError)
  const form = h('form', { class: 'rsvp-form', novalidate: true, onsubmit: submit }, fields, send, sendError)

  const stampBox = h('div', { class: 'rsvp-dau' })
  const done = h('div', { class: 'rsvp-xong', hidden: true })
  const head = h('div', { class: 'phieu-dau' },
    h('h2', { id: 'tra-loi-ten', class: 'tieu-phieu', tabindex: -1 }, question),
    h('p', null, fill('Chọn một ô, hoặc chỉ cần để lại vài dòng cho {minh} rồi bấm Gửi. Đổi ý thì {ban} cứ gửi lại nha.', guest)))
  const section = h('section', { id: 'tra-loi', class: 'rsvp', 'aria-labelledby': 'tra-loi-ten' }, head, h('div', { class: 'phieu-cat' }, form, done))

  function setCount(value, other) {
    const focused = document.activeElement
    count = Math.min(MAX_GUESTS, Math.max(0, value))
    num.textContent = String(count)
    minus.disabled = count === 0
    plus.disabled = count === MAX_GUESTS
    if (focused?.disabled) other?.focus() // nút vừa disabled làm rơi focus bàn phím
  }

  function toggleExtra() {
    extra.hidden = !yes.input.checked
    choiceError.hidden = true
    for (const input of [yes.input, no.input, note]) input.removeAttribute('aria-invalid')
  }

  function showDone(answer, editLabel) {
    onStamp(stampText(answer))
    setKids(stampBox, stamp(stampText(answer)))
    setKids(done,
      stampBox,
      h('p', { role: 'status', tabindex: -1 }, summary(answer, guest)),
      answer.note && h('p', { class: 'trich' }, answer.note),
      h('button', { class: 'lien-ket', type: 'button', onclick: edit }, editLabel))
    form.hidden = true
    done.hidden = false
  }

  function edit() {
    onStamp('Hẹn 25.11')
    done.hidden = true
    form.hidden = false
    ;(yes.input.checked ? yes.input : no.input.checked ? no.input : note).focus()
  }

  async function submit(e) {
    e.preventDefault()
    if (isBusy(send)) return
    const text = note.value.trim()
    if (!yes.input.checked && !no.input.checked && !text) {
      choiceError.textContent = fill('{Ban} chọn một ô hoặc viết vài dòng cho {minh} nha.', guest)
      choiceError.hidden = false
      for (const input of [yes.input, no.input, note]) {
        input.setAttribute('aria-invalid', 'true')
        input.setAttribute('aria-describedby', choiceError.id)
      }
      note.focus()
      return
    }

    const attending = yes.input.checked ? true : no.input.checked ? false : null
    const answer = { attending, guests: attending ? count : 0, note: text }
    sendError.hidden = true
    setBusy(send, 'Đang gửi…')
    fields.disabled = true
    try {
      await postJson('/api/rsvp', { token: guest.token, ...answer })
      writeJson(key, answer)
      setIdle(send, 'Gửi câu trả lời')
      showDone(answer, 'Sửa lại')
      done.querySelector('[role=status]').focus({ preventScroll: true })
    } catch (err) {
      setIdle(send, 'Gửi lại')
      sendError.textContent = fill(err instanceof ApiError && err.status === 404
        ? 'Thiệp này chưa được ghi nhận. {Ban} nhắn trực tiếp cho {minh} giúp nha.'
        : 'Chưa gửi được. Mạng đang yếu, {ban} bấm Gửi lại nha.', guest)
      sendError.hidden = false
      sendError.scrollIntoView({ block: 'nearest' })
    } finally {
      fields.disabled = false
    }
  }

  const saved = readJson(key)
  if (saved && (typeof saved.attending === 'boolean' || (saved.attending === null && saved.note))) {
    if (saved.attending !== null) (saved.attending ? yes : no).input.checked = true
    setCount(Number.isInteger(saved.guests) ? saved.guests : 0)
    note.value = typeof saved.note === 'string' ? saved.note : ''
    toggleExtra()
    showDone({ ...saved, guests: count, note: note.value }, 'Đổi câu trả lời')
  }

  return section
}
