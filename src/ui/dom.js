// Dữ liệu khách và nội dung chỉ vào DOM qua đây, luôn thành text node, không bao giờ innerHTML.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
    else if (key === 'class') el.className = value
    else if (key === 'hidden') el.hidden = value
    else el.setAttribute(key, value === true ? '' : value)
  }
  el.append(...kids.flat().filter((kid) => kid != null && kid !== false))
  return el
}

// Thay cho el.replaceChildren(): iOS dưới 14 chưa có, vite không polyfill API.
export function setKids(el, ...kids) {
  el.textContent = ''
  el.append(...kids)
}

export const paragraphs = (text, cls) =>
  String(text ?? '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).map((s) => h('p', { class: cls }, s))

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Đóng hộp thoại rồi mới gỡ khỏi trang, chờ đúng lúc hiệu ứng ra chạy xong.
// styles/dialog-motion.css giữ hộp thoại hiển thị thêm một nhịp sau .close() nhờ allow-discrete;
// gỡ ngay như trước thì hiệu ứng đó không bao giờ thấy được. Hẹn giờ là lưới an toàn cho trình
// duyệt cũ không chạy transition — ở đó hộp đã khuất rồi nên gỡ muộn cũng không ai thấy.
export function dismissDialog(dlg, { remove = true } = {}) {
  dlg.close()
  if (!remove) return
  if (reducedMotion()) { dlg.remove(); return }
  let gone = false
  // dlg.open: hộp có thể được mở lại trước khi hẹn giờ chạy. Lúc đó trình duyệt bắn transitioncancel
  // chứ không phải transitionend, nên nếu không chặn ở đây thì hẹn giờ gỡ mất một hộp đang mở.
  const drop = () => { if (gone || dlg.open) return; gone = true; dlg.remove() }
  dlg.addEventListener('transitionend', event => { if (event.target === dlg) drop() })
  setTimeout(drop, 420)
}

export const safeHttp = (url) => (/^https?:\/\//i.test(url ?? '') ? url : null)

export function setBusy(btn, label) {
  btn.style.minWidth = `${btn.offsetWidth}px`
  btn.textContent = label
  btn.setAttribute('aria-busy', 'true')
}

export function setIdle(btn, label) {
  btn.style.minWidth = ''
  btn.textContent = label
  btn.removeAttribute('aria-busy')
}

export const isBusy = (btn) => btn.getAttribute('aria-busy') === 'true'
