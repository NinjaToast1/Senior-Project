// Every request to the FastAPI backend goes through apiFetch, so the base
// URL, JSON/auth headers, and error handling live in one place.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

// FastAPI validation errors come back as {"detail": [{"msg": ...}]}
// instead of our own {"detail": "..."} - handle both shapes.
function errorMessageFrom(data, fallback) {
  const detail = data?.detail
  const message = Array.isArray(detail) ? detail.map((item) => item.msg).join('; ') : detail
  return message || fallback
}

// fetch() for the backend. `path` is relative to API_BASE_URL, `body` is
// sent as JSON, and `token` adds the Authorization header. Resolves to the
// parsed JSON (null for 204 No Content). A non-2xx response throws an Error
// with the backend's message, or `fallbackError` if it didn't send one.
export async function apiFetch(path, { method = 'GET', body, token, signal, fallbackError = 'Request failed' } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })

  if (!response.ok) {
    // Error bodies are normally JSON, but not always (e.g. a plain-text
    // 500) - the fallback message covers that case.
    const data = await response.json().catch(() => null)
    throw new Error(errorMessageFrom(data, fallbackError))
  }
  return response.status === 204 ? null : response.json()
}
