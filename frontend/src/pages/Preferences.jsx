import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import GenrePicker from '../components/GenrePicker'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

// Lets a logged-in user change the genre preferences they picked at sign-up.
function Preferences() {
  const navigate = useNavigate()
  const { token, user, status: authStatus } = useAuth()

  const [preferences, setPreferences] = useState({}) // { genreId: 1 | -1 }
  const [loadStatus, setLoadStatus] = useState('loading') // loading | loaded | error
  const [saveStatus, setSaveStatus] = useState('idle') // idle | saving | success | error
  const [message, setMessage] = useState('')

  // Redirect to /login once we know there's no logged-in user. Waits for
  // authStatus === 'ready' so a page refresh doesn't bounce someone who
  // actually is logged in while their saved token is still being checked.
  useEffect(() => {
    if (authStatus === 'ready' && !user) {
      navigate('/login')
    }
  }, [authStatus, user, navigate])

  useEffect(() => {
    if (!token) return

    fetch(`${API_BASE_URL}/me/genres`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error('Failed to load preferences')
        return response.json()
      })
      .then((data) => {
        // The API lists every genre, with 0 for "not selected". GenrePicker
        // treats a missing key as not selected, so leave the 0s out.
        const map = {}
        for (const item of data) {
          if (item.preference !== 0) map[item.genre_id] = item.preference
        }
        setPreferences(map)
        setLoadStatus('loaded')
      })
      .catch(() => setLoadStatus('error'))
  }, [token])

  const handleSave = async () => {
    setSaveStatus('saving')
    setMessage('')

    try {
      // PUT /me/genres replaces the full preference set with what's sent.
      const response = await fetch(`${API_BASE_URL}/me/genres`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          Object.entries(preferences).map(([genreId, preference]) => ({
            genre_id: Number(genreId),
            preference,
          }))
        ),
      })

      const data = await response.json()

      if (!response.ok) {
        const detail = data.detail
        const errorMessage = Array.isArray(detail) ? detail.map((item) => item.msg).join('; ') : detail
        throw new Error(errorMessage || 'Failed to save preferences')
      }

      setSaveStatus('success')
      setMessage('Preferences saved.')
    } catch (error) {
      setSaveStatus('error')
      setMessage(error.message)
    }
  }

  if (authStatus === 'loading' || loadStatus === 'loading') {
    return (
      <div className="account-page">
        <div className="account-card">
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="account-page">
      <button type="button" className="home-link" onClick={() => navigate('/')}>
        Home
      </button>

      <div className="account-card">
        <h1>Edit genre preferences</h1>

        {loadStatus === 'error' && (
          <p className="form-message error">Couldn't load your preferences.</p>
        )}

        <GenrePicker value={preferences} onChange={setPreferences} />

        <button
          type="button"
          className="primary-button"
          onClick={handleSave}
          disabled={saveStatus === 'saving'}
        >
          {saveStatus === 'saving' ? 'Saving...' : 'Save preferences'}
        </button>

        {message && (
          <p className={`form-message ${saveStatus === 'error' ? 'error' : 'success'}`}>{message}</p>
        )}
      </div>
    </div>
  )
}

export default Preferences
