// Holds login state for the whole app - any page can read it via useAuth().
import { useEffect, useState } from 'react'
import { AuthContext } from './AuthContext'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const TOKEN_STORAGE_KEY = 'what2watch_token'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY))
  const [user, setUser] = useState(null)
  // Starts 'ready' immediately if there's no saved token to check, and
  // 'loading' only while a saved token's validity is being confirmed below.
  const [status, setStatus] = useState(() => (localStorage.getItem(TOKEN_STORAGE_KEY) ? 'loading' : 'ready'))

  // On mount, verify any saved token is still valid and fetch who it belongs to.
  useEffect(() => {
    if (!token) return

    fetch(`${API_BASE_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error('Session expired')
        return response.json()
      })
      .then((data) => {
        setUser(data)
        setStatus('ready')
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_STORAGE_KEY)
        setToken(null)
        setUser(null)
        setStatus('ready')
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = async (username, password) => {
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await response.json()

      if (!response.ok) {
        const detail = data.detail
        const message = Array.isArray(detail) ? detail.map((item) => item.msg).join('; ') : detail
        throw new Error(message || 'Login failed')
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token)
      setToken(data.access_token)

      const meResponse = await fetch(`${API_BASE_URL}/me`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      })
      setUser(await meResponse.json())

      return { success: true }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ token, user, status, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
