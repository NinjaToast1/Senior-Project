// Account page - lets a logged-in user edit their profile, password, and
// genre preferences. Each section saves on its own, since each one has its
// own endpoint (PUT /me, PUT /me/password, PUT /me/genres).
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'
import GenrePicker from '../components/GenrePicker'
import { GENDER_OPTIONS, STATE_OPTIONS } from '../profile/profileFields'
import { useValidatedForm } from '../profile/useValidatedForm'

const EMPTY_PASSWORD_FORM = {
  currentPassword: '',
  password: '',
  confirmPassword: '',
}

// Username, age, gender, and state - saved together with PUT /me.
function ProfileSection({ user, token, onSaved }) {
  // Starts filled in with the user's current values. Age is kept as a
  // string while editing, the same as on the sign-up form.
  const { form, fieldProps, validateAll } = useValidatedForm({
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
      const updatedUser = await apiFetch('/me', {
        method: 'PUT',
        token,
        body: {
          username: form.username.trim(),
          age: Number(form.age),
          gender: form.gender,
          location: form.location,
        },
        fallbackError: 'Failed to save profile',
      })

      onSaved(updatedUser)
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
        <FormField label="Username" maxLength={20} {...fieldProps('username')} />
        <FormField label="Age" type="number" min={13} max={120} {...fieldProps('age')} />
        <FormField label="Gender" options={GENDER_OPTIONS} {...fieldProps('gender')} />
        <FormField label="State" options={STATE_OPTIONS} {...fieldProps('location')} />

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
  const { form, fieldProps, validateAll, reset } = useValidatedForm(EMPTY_PASSWORD_FORM)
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
      // Success is 204 No Content, so there's no response body to use.
      await apiFetch('/me/password', {
        method: 'PUT',
        token,
        body: {
          current_password: form.currentPassword,
          new_password: form.password,
        },
        fallbackError: 'Failed to change password',
      })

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
        <FormField
          label="Current password"
          type="password"
          autoComplete="current-password"
          {...fieldProps('currentPassword')}
        />
        <FormField
          label="New password"
          type="password"
          autoComplete="new-password"
          {...fieldProps('password')}
        />
        <FormField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          {...fieldProps('confirmPassword')}
        />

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
    apiFetch('/me/genres', { token })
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
      await apiFetch('/me/genres', {
        method: 'PUT',
        token,
        body: Object.entries(preferences).map(([genreId, preference]) => ({
          genre_id: Number(genreId),
          preference,
        })),
        fallbackError: 'Failed to save preferences',
      })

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
      <Link to="/" className="home-link">
        Home
      </Link>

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
