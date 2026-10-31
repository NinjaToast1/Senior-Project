// Holds login state for the whole app - any page can read it via useAuth().
import { useEffect, useState } from 'react'
import { apiFetch } from '../api'
import { AuthContext } from './AuthContext'

// localStorage key for the JWT, so a login survives page reloads.
const TOKEN_STORAGE_KEY = 'what2watch_token'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY))
  const [user, setUser] = useState(null)
  // Starts 'ready' immediately if there's no saved token to check, and
  // 'loading' only while a saved token's validity is being confirmed below.
  const [status, setStatus] = useState(token ? 'loading' : 'ready')

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    setToken(null)
    setUser(null)
  }

  // On mount, verify any saved token is still valid and fetch who it belongs to.
  useEffect(() => {
    if (!token) return

    apiFetch('/me', { token })
      .then(setUser)
      .catch(() => logout())
      .finally(() => setStatus('ready'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Resolves to { success: true }, or { success: false, error } with a
  // message to show - never throws.
  const login = async (username, password) => {
    try {
      const { access_token } = await apiFetch('/login', {
        method: 'POST',
        body: { username, password },
        fallbackError: 'Login failed',
      })

      // Load the profile before saving the token, so a failed /me leaves the user fully logged out.
      const userData = await apiFetch('/me', {
        token: access_token,
        fallbackError: 'Could not load user profile',
      })

      localStorage.setItem(TOKEN_STORAGE_KEY, access_token)
      setToken(access_token)
      setUser(userData)

      return { success: true }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  // setUser is shared too, so the account page can swap in the updated
  // profile after a save without a separate GET /me (e.g. so Home's
  // "Hi, {username}" shows a new username right away).
  return (
    <AuthContext.Provider value={{ token, user, status, login, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}
