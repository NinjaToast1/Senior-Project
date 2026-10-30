import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import GenrePicker from '../components/GenrePicker'
import { GENDER_OPTIONS, STATE_OPTIONS } from '../profile/profileFields'
import { useValidatedForm } from '../profile/useValidatedForm'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const INITIAL_FORM = {
  username: '',
  password: '',
  confirmPassword: '',
  age: '',
  gender: '',
  location: '',
  genrePreferences: {}, // { genreId: 1 (like) | -1 (dislike) }
}

// Handle the account creation form, including validation and submission to the backend API.
function Signup() {
  const navigate = useNavigate()
  const { login } = useAuth()

  const { form, setField, updateField, handleBlur, validateAll, fieldError } = useValidatedForm(INITIAL_FORM)
  const [status, setStatus] = useState('idle') // idle | submitting | error
  const [message, setMessage] = useState('')

  // Handle form submissions
  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!validateAll()) {
      return
    }

    setStatus('submitting')
    setMessage('')
    // Send the form data to the backend API.
    try {
      const response = await fetch(`${API_BASE_URL}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username.trim(),
          password: form.password,
          age: Number(form.age),
          gender: form.gender,
          location: form.location,
          genre_preferences: Object.entries(form.genrePreferences).map(([genreId, preference]) => ({
            genre_id: Number(genreId),
            preference,
          })),
        }),
      })
      // Parse the JSON response from the backend.
      const data = await response.json()
      // If the response is not OK, throw an error with the message from the backend.
      if (!response.ok) {
        // FastAPI validation errors come back as {"detail": [{"msg": ...}]}
        // instead of our own {"detail": "..."} - handle both shapes.
        const detail = data.detail
        const errorMessage = Array.isArray(detail)
          ? detail.map((item) => item.msg).join('; ')
          : detail || 'Account creation failed'
        throw new Error(errorMessage)
      }
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
      return
    }

    // The account exists now - log straight in with the same credentials
    // and go home, so a new user doesn't have to type them in again.
    const result = await login(form.username.trim(), form.password)
    if (result.success) {
      navigate('/')
    } else {
      setStatus('error')
      setMessage(`Account created, but logging in failed: ${result.error}. Try logging in.`)
    }
  }

  // Render the account creation form with validation and submission handling.
  return (
    <div className="account-page">
      <button
        type="button"
        className="home-link"
        onClick={() => navigate('/')}
      >
        Home
      </button>

      <div className="account-card">
        <h1>Create account</h1>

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

          <div className={`field ${fieldError('password') ? 'has-error' : ''}`}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={form.password}
              onChange={updateField('password')}
              onBlur={handleBlur('password')}
            />
            {fieldError('password') && <p className="field-error">{fieldError('password')}</p>}
          </div>

          <div className={`field ${fieldError('confirmPassword') ? 'has-error' : ''}`}>
            <label htmlFor="confirmPassword">Confirm password</label>
            <input
              id="confirmPassword"
              type="password"
              value={form.confirmPassword}
              onChange={updateField('confirmPassword')}
              onBlur={handleBlur('confirmPassword')}
            />
            {fieldError('confirmPassword') && <p className="field-error">{fieldError('confirmPassword')}</p>}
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

          <GenrePicker
            value={form.genrePreferences}
            onChange={(next) => setField('genrePreferences', next, { markTouched: true })}
            error={fieldError('genrePreferences')}
          />

          <button type="submit" className="primary-button" disabled={status === 'submitting'}>
            {status === 'submitting' ? 'Creating...' : 'Create account'}
          </button>
        </form>

        {message && <p className="form-message error">{message}</p>}

        <p style={{ marginTop: '16px', textAlign: 'center' }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  )
}

export default Signup
