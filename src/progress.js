// Lưu tiến độ và vài ghi nhớ trên máy. localStorage có thể ném lỗi hoặc rỗng, trang vẫn phải chạy.

export function readJson(key) {
  try {
    return JSON.parse(globalThis.localStorage.getItem(key))
  } catch {
    return null
  }
}

export function writeJson(key, value) {
  try {
    globalThis.localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

const progressKey = (token) => `tien-do:${token ?? 'vang-lai'}`
const num = (v) => (Number.isFinite(v) ? v : null)

export function loadProgress(token) {
  const data = readJson(progressKey(token))
  return {
    found: Array.isArray(data?.found) ? [...new Set(data.found.filter((id) => typeof id === 'string'))] : [],
    letter: data?.letter === true,
    x: num(data?.x),
    y: num(data?.y),
  }
}

export const saveProgress = (token, data) => writeJson(progressKey(token), data)
