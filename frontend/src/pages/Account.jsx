// Account page - lets a logged-in user edit their profile, password, and
// genre preferences, or delete their account. Each section saves on its own.

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'
import GenrePicker from '../components/GenrePicker'
import SearchBar from '../components/SearchBar'
import { GENDER_OPTIONS, STATE_OPTIONS } from '../profile/profileFields'
import { useValidatedForm } from '../profile/useValidatedForm'

const EMPTY_PASSWORD_FORM = {
  currentPassword: '',
  password: '',
  confirmPassword: '',
}

// Username, age, gender, and state.
function ProfileSection({ user, token, onSaved }) {
  const { form, fieldProps, validateAll } = useValidatedForm({
    username: user.username,
    age: String(user.age),
    gender: user.gender,
    location: user.location,
  })

  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!validateAll()) return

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

      <form onSubmit={handleSubmit} noValidate>
        <FormField
          label="Username"
          maxLength={20}
          {...fieldProps('username')}
        />

        <FormField
          label="Age"
          type="number"
          min={13}
          max={120}
          {...fieldProps('age')}
        />

        <FormField
          label="Gender"
          options={GENDER_OPTIONS}
          {...fieldProps('gender')}
        />

        <FormField
          label="State"
          options={STATE_OPTIONS}
          {...fieldProps('location')}
        />

        <button
          type="submit"
          className="primary-button"
          disabled={status === 'saving'}
        >
          {status === 'saving' ? 'Saving...' : 'Save profile'}
        </button>
      </form>

      {message && (
        <p className={`form-message ${status === 'error' ? 'error' : 'success'}`}>
          {message}
        </p>
      )}
    </section>
  )
}

// Change password.
function PasswordSection({ token }) {
  const { form, fieldProps, validateAll, reset } =
    useValidatedForm(EMPTY_PASSWORD_FORM)

  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!validateAll()) return

    setStatus('saving')
    setMessage('')

    try {
      await apiFetch('/me/password', {
        method: 'PUT',
        token,
        body: {
          current_password: form.currentPassword,
          new_password: form.password,
        },
        fallbackError: 'Failed to change password',
      })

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

        <button
          type="submit"
          className="primary-button"
          disabled={status === 'saving'}
        >
          {status === 'saving' ? 'Saving...' : 'Change password'}
        </button>
      </form>

      {message && (
        <p className={`form-message ${status === 'error' ? 'error' : 'success'}`}>
          {message}
        </p>
      )}
    </section>
  )
}

// Genre likes and dislikes.
function GenresSection({ token }) {
  const [preferences, setPreferences] = useState({})
  const [loadStatus, setLoadStatus] = useState('loading')
  const [saveStatus, setSaveStatus] = useState('idle')
  const [message, setMessage] = useState('')

  useEffect(() => {
    apiFetch('/me/genres', { token })
      .then((data) => {
        const map = {}

        for (const item of data) {
          if (item.preference !== 0) {
            map[item.genre_id] = item.preference
          }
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
      <h2>Genre Preferences</h2>

      {loadStatus === 'loading' && <p>Loading...</p>}

      {loadStatus === 'error' && (
        <p className="form-message error">
          Couldn't load your preferences.
        </p>
      )}

      {loadStatus === 'loaded' && (
        <>
          <GenrePicker
            value={preferences}
            onChange={setPreferences}
          />

          <button
            type="button"
            className="primary-button"
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? 'Saving...' : 'Save genres'}
          </button>

          {message && (
            <p className={`form-message ${saveStatus === 'error' ? 'error' : 'success'}`}>
              {message}
            </p>
          )}
        </>
      )}
    </section>
  )
}

// Permanently delete the account. Asks for the password, then a second
// "are you sure" click, since this can't be undone.
function DeleteAccountSection({ token, onDeleted }) {
  const { form, fieldProps, validateAll } = useValidatedForm({
    currentPassword: '',
  })

  const [confirming, setConfirming] = useState(false)
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  // First click: check the password field is filled in, then ask to confirm.
  const handleSubmit = (event) => {
    event.preventDefault()
    if (!validateAll()) return
    setMessage('')
    setConfirming(true)
  }

  // Second click: actually delete.
  const handleConfirm = async () => {
    setStatus('deleting')
    setMessage('')

    try {
      await apiFetch('/me', {
        method: 'DELETE',
        token,
        body: { current_password: form.currentPassword },
        fallbackError: 'Failed to delete account',
      })

      onDeleted()
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
      setConfirming(false)
    }
  }

  return (
    <section className="account-section">
      <h2>Delete account</h2>

      <p className="delete-warning">
        This permanently deletes your account, your ratings, and your genre
        preferences. It can't be undone.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <FormField
          label="Enter your password to continue"
          type="password"
          autoComplete="current-password"
          disabled={confirming}
          {...fieldProps('currentPassword')}
        />

        {!confirming ? (
          <button type="submit" className="primary-button danger-button">
            Delete my account
          </button>
        ) : (
          <div className="delete-confirm-actions">
            <button
              type="button"
              className="primary-button secondary-button"
              onClick={() => setConfirming(false)}
              disabled={status === 'deleting'}
            >
              Cancel
            </button>
            <button
              type="button"
              className="primary-button danger-button"
              onClick={handleConfirm}
              disabled={status === 'deleting'}
            >
              {status === 'deleting' ? 'Deleting...' : 'Yes, delete permanently'}
            </button>
          </div>
        )}
      </form>

      {message && (
        <p className="form-message error">{message}</p>
      )}
    </section>
  )
}

// Main account page.
function Account() {
  const navigate = useNavigate()
  const { token, user, status: authStatus, setUser, logout } = useAuth()

  // Leave the page before clearing the login, so the "not logged in ->
  // /login" redirect below doesn't fire on the way out.
  const handleAccountDeleted = () => {
    navigate('/', { replace: true })
    logout()
  }

  const [activeTab, setActiveTab] = useState('Change User Info')

  const accountTabs = [
    'Change User Info',
    'Account Security',
    'Change Preferences',
    'View My Ratings',
    'Manage/Delete Account',
  ]

  useEffect(() => {
    if (authStatus === 'ready' && !user) {
      navigate('/login')
    }
  }, [authStatus, user, navigate])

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

      {/* Header matching the homepage */}
      <header className="home-header">

        {/* Home button */}
        <div className="header-left">
          <Link to="/" className="home-button">
            Home
          </Link>
        </div>

        {/* Centered logo */}
        <div className="header-center">
          <Link to="/" className="header-logo">
            <h1>What2Watch</h1>
          </Link>
        </div>

        {/* Search bar */}
        <div className="header-right">
          <SearchBar />
        </div>

      </header>

      {/* Account layout */}
      <div className="account-layout">

        {/* Sidebar */}
        <aside className="account-sidebar">
          <h2>Account Settings</h2>

          <nav className="account-tabs">
            {accountTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                className={`account-tab ${
                  activeTab === tab ? 'active' : ''
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </nav>
        </aside>

        {/* Main content area */}
        <main className="account-content">
          <h1>{activeTab}</h1>

          {activeTab === 'Change User Info' && (
            <ProfileSection
              user={user}
              token={token}
              onSaved={setUser}
            />
          )}

          {activeTab === 'Account Security' && (
            <PasswordSection token={token} />
          )}

          {activeTab === 'Change Preferences' && (
            <GenresSection token={token} />
          )}

          {activeTab === 'View My Ratings' && (
            <div className="account-content-placeholder">
              <p>Your ratings will go here.</p>
            </div>
          )}

          {activeTab === 'Manage/Delete Account' && (
            <DeleteAccountSection
              token={token}
              onDeleted={handleAccountDeleted}
            />
          )}
        </main>

      </div>

    </div>
  )
}

export default Account