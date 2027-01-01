const stranger = { token: null, name: null, call: 'bạn', self: 'mình', group: 'stranger' }

// Dữ liệu nhúng do build sinh, nhưng hỏng thì vẫn phải mở được như khách vãng lai.
export function parseGuest(text) {
  try {
    const data = JSON.parse(text ?? 'null')
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { ...stranger }
    const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v != null && v !== ''))
    return { ...stranger, group: 'friend', ...clean }
  } catch {
    return { ...stranger }
  }
}

// Tiêu đề thiệp rẽ nhánh ở đây để khách vãng lai không thành "bạn bạn", người nhà không thành "bố Tuấn".
export const fullName = (guest) => {
  if (!guest.name) return 'bạn'
  return (guest.group === 'family' ? guest.call : `${guest.call} ${guest.name}`).normalize('NFC')
}

// Gọi thầy cô, người lớn bằng tên trống không là vô lễ, nên chỉ bạn bè mới được gọi tên riêng.
export const shortName = (guest) => (guest.name && guest.group === 'friend' ? guest.name.normalize('NFC') : fullName(guest))
