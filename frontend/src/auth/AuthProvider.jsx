// Holds login state for the whole app - any page can read it via useAuth().
import { useEffect, useState } from 'react'
import { AuthContext } from './AuthContext'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
// The key used to store the JWT token in localStorage. This is used to persist the login state across page reloads.
const TOKEN_STORAGE_KEY = 'what2watch_token'

// The AuthProvider component wraps the app and provides authentication state and functions to its children via context.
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

  // The login function sends the username and password to the backend, handles the response, and updates the authentication state accordingly.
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

      // Load the profile before saving the token, so a failed /me leaves the user fully logged out.
      const meResponse = await fetch(`${API_BASE_URL}/me`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      })
      if (!meResponse.ok) throw new Error('Could not load user profile')
      const userData = await meResponse.json()

      localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token)
      setToken(data.access_token)
      setUser(userData)

      return { success: true }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }
  
// The logout function clears the token and user state, effectively logging the user out of the application.
  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    setToken(null)
    setUser(null)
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
