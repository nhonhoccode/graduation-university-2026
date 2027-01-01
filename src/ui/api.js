export class ApiError extends Error {
  constructor(status) {
    super(`HTTP ${status}`)
    this.status = status
  }
}

export async function postJson(url, data) {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 15000)
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: abort.signal,
    })
    if (!res.ok) throw new ApiError(res.status)
    return res.status===204?null:await res.json().catch(()=>null)
  } finally {
    clearTimeout(timer)
  }
}
