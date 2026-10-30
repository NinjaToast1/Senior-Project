// Account page - lets a logged-in user edit their profile, password, and
// genre preferences. Each section saves on its own, since each one has its
// own endpoint (PUT /me, PUT /me/password, PUT /me/genres).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import GenrePicker from '../components/GenrePicker'
import { GENDER_OPTIONS, STATE_OPTIONS } from '../profile/profileFields'
import { useValidatedForm } from '../profile/useValidatedForm'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const EMPTY_PASSWORD_FORM = {
  currentPassword: '',
  password: '',
  confirmPassword: '',
}

// FastAPI validation errors come back as {"detail": [{"msg": ...}]}
// instead of our own {"detail": "..."} - handle both shapes.
function errorMessageFrom(data, fallback) {
  const detail = data.detail
  const message = Array.isArray(detail) ? detail.map((item) => item.msg).join('; ') : detail
  return message || fallback
}

// Username, age, gender, and state - saved together with PUT /me.
function ProfileSection({ user, token, onSaved }) {
  // Starts filled in with the user's current values. Age is kept as a
  // string while editing, the same as on the sign-up form.
  const { form, updateField, handleBlur, validateAll, fieldError } = useValidatedForm({
    username: user.username,
    age: String(user.age),
    gender: user.gender,
    location: user.location,
  })
  const [status, setStatus] = useState('idle') // idle | saving | success | error
  const [message, setMessage] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!validateAll()) {
      return
    }

    setStatus('saving')
    setMessage('')

    try {
      const response = await fetch(`${API_BASE_URL}/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: form.username.trim(),
          age: Number(form.age),
          gender: form.gender,
          location: form.location,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(errorMessageFrom(data, 'Failed to save profile'))
      }

      onSaved(data)
      setStatus('success')
      setMessage('Profile saved.')
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }

  return (
    <section className="account-section">
      <h2>Profile</h2>

      <form onSubmit={handleSubmit} noValidate>
        <div className={`field ${fieldError('username') ? 'has-error' : ''}`}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            maxLength={20}
            value={form.username}
            onChange={updateField('username')}
            onBlur={handleBlur('username')}
          />
          {fieldError('username') && <p className="field-error">{fieldError('username')}</p>}
        </div>

        <div className={`field ${fieldError('age') ? 'has-error' : ''}`}>
          <label htmlFor="age">Age</label>
          <input
            id="age"
            type="number"
            min={13}
            max={120}
            value={form.age}
            onChange={updateField('age')}
            onBlur={handleBlur('age')}
          />
          {fieldError('age') && <p className="field-error">{fieldError('age')}</p>}
        </div>

        <div className={`field ${fieldError('gender') ? 'has-error' : ''}`}>
          <label htmlFor="gender">Gender</label>
          <select
            id="gender"
            value={form.gender}
            onChange={updateField('gender')}
            onBlur={handleBlur('gender')}
          >
            <option value="">Select...</option>
            {GENDER_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {fieldError('gender') && <p className="field-error">{fieldError('gender')}</p>}
        </div>

        <div className={`field ${fieldError('location') ? 'has-error' : ''}`}>
          <label htmlFor="location">State</label>
          <select
            id="location"
            value={form.location}
            onChange={updateField('location')}
            onBlur={handleBlur('location')}
          >
            <option value="">Select...</option>
            {STATE_OPTIONS.map(([code, name]) => (
              <option key={code} value={code}>{name}</option>
            ))}
          </select>
          {fieldError('location') && <p className="field-error">{fieldError('location')}</p>}
        </div>

        <button type="submit" className="primary-button" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving...' : 'Save profile'}
        </button>
      </form>

      {message && (
        <p className={`form-message ${status === 'error' ? 'error' : 'success'}`}>{message}</p>
      )}
    </section>
  )
}

// Change password - needs the current password, checked by PUT /me/password.
function PasswordSection({ token }) {
  const { form, updateField, handleBlur, validateAll, reset, fieldError } = useValidatedForm(EMPTY_PASSWORD_FORM)
  const [status, setStatus] = useState('idle') // idle | saving | success | error
  const [message, setMessage] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!validateAll()) {
      return
    }

    setStatus('saving')
    setMessage('')

    try {
      const response = await fetch(`${API_BASE_URL}/me/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: form.currentPassword,
          new_password: form.password,
        }),
      })

      // Success is 204 No Content - only an error response has a JSON body.
      if (!response.ok) {
        const data = await response.json()
        throw new Error(errorMessageFrom(data, 'Failed to change password'))
      }

      // Clear the fields so the passwords don't stay sitting in the form.
      reset(EMPTY_PASSWORD_FORM)
      setStatus('success')
      setMessage('Password changed.')
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }

  return (
    <section className="account-section">
      <h2>Change password</h2>

      <form onSubmit={handleSubmit} noValidate>
        <div className={`field ${fieldError('currentPassword') ? 'has-error' : ''}`}>
          <label htmlFor="currentPassword">Current password</label>
          <input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={updateField('currentPassword')}
            onBlur={handleBlur('currentPassword')}
          />
          {fieldError('currentPassword') && <p className="field-error">{fieldError('currentPassword')}</p>}
        </div>

        <div className={`field ${fieldError('password') ? 'has-error' : ''}`}>
          <label htmlFor="password">New password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={updateField('password')}
            onBlur={handleBlur('password')}
          />
          {fieldError('password') && <p className="field-error">{fieldError('password')}</p>}
        </div>

        <div className={`field ${fieldError('confirmPassword') ? 'has-error' : ''}`}>
          <label htmlFor="confirmPassword">Confirm new password</label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={updateField('confirmPassword')}
            onBlur={handleBlur('confirmPassword')}
          />
          {fieldError('confirmPassword') && <p className="field-error">{fieldError('confirmPassword')}</p>}
        </div>

        <button type="submit" className="primary-button" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving...' : 'Change password'}
        </button>
      </form>

      {message && (
        <p className={`form-message ${status === 'error' ? 'error' : 'success'}`}>{message}</p>
      )}
    </section>
  )
}

// Genre likes/dislikes - loaded from and saved to /me/genres.
function GenresSection({ token }) {
  const [preferences, setPreferences] = useState({}) // { genreId: 1 | -1 }
  const [loadStatus, setLoadStatus] = useState('loading') // loading | loaded | error
  const [saveStatus, setSaveStatus] = useState('idle') // idle | saving | success | error
  const [message, setMessage] = useState('')

  useEffect(() => {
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
        throw new Error(errorMessageFrom(data, 'Failed to save preferences'))
      }

      setSaveStatus('success')
      setMessage('Genres saved.')
    } catch (error) {
      setSaveStatus('error')
      setMessage(error.message)
    }
  }

  return (
    <section className="account-section">
      <h2>Genres</h2>

      {loadStatus === 'loading' && <p>Loading...</p>}
      {loadStatus === 'error' && (
        <p className="form-message error">Couldn't load your preferences.</p>
      )}

      {/* Hidden until loaded - otherwise saving early would send an empty
          set and wipe out the user's saved genres. */}
      {loadStatus === 'loaded' && (
        <>
          <GenrePicker value={preferences} onChange={setPreferences} />

          <button
            type="button"
            className="primary-button"
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? 'Saving...' : 'Save genres'}
          </button>

          {message && (
            <p className={`form-message ${saveStatus === 'error' ? 'error' : 'success'}`}>{message}</p>
          )}
        </>
      )}
    </section>
  )
}

function Account() {
  const navigate = useNavigate()
  const { token, user, status: authStatus, setUser } = useAuth()

  // Redirect to /login once we know there's no logged-in user. Waits for
  // authStatus === 'ready' so a page refresh doesn't bounce someone who
  // actually is logged in while their saved token is still being checked.
  useEffect(() => {
    if (authStatus === 'ready' && !user) {
      navigate('/login')
    }
  }, [authStatus, user, navigate])

  // Covers both "still checking the saved token" and the moment before the
  // redirect above kicks in - the sections below all need a real user.
  if (!user) {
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
        <h1>Account</h1>

        <ProfileSection user={user} token={token} onSaved={setUser} />
        <PasswordSection token={token} />
        <GenresSection token={token} />
      </div>
    </div>
  )
}

export default Account
