const MARK = /^\s*\[MẪU\]\s*/
const VARS = /\{(ban|Ban|minh|Minh|ten)\}/g
// mapUrl và đường dẫn ảnh cũng đi qua fill() để bỏ dấu [MẪU], không được viết hoa chúng.
const LINK = /^(\/|[a-z][a-z\d+.-]*:\/\/)/i

const clean = v => String(v ?? '').trim()
// Bỏ qua dấu câu đầu chuỗi để “{ban} ơi” vẫn viết hoa đúng chữ cái đầu.
const hoa = s => s.replace(/^[^\p{L}\p{N}]*\p{L}/u, m => m.toUpperCase())

export function fill(text, guest) {
  const ban = clean(guest?.call) || 'bạn'
  const minh = clean(guest?.self) || 'mình'
  const vars = { ban, Ban: hoa(ban), minh, Minh: hoa(minh), ten: clean(guest?.name) || ban }
  const s = String(text ?? '').replace(VARS, (_, k) => vars[k]).normalize('NFC').replace(MARK, '')
  return LINK.test(s) ? s : hoa(s)
}
