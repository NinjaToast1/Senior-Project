// Sign-up page - creates the account with POST /users, then logs straight in.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'
import GenrePicker from '../components/GenrePicker'
import { GENDER_OPTIONS, STATE_OPTIONS } from '../profile/profileFields'
import { useValidatedForm } from '../profile/useValidatedForm'

const INITIAL_FORM = {
  username: '',
  password: '',
  confirmPassword: '',
  age: '',
  gender: '',
  location: '',
  genrePreferences: {}, // { genreId: 1 (like) | -1 (dislike) }
}

function Signup() {
  const navigate = useNavigate()
  const { login } = useAuth()

  const { form, setField, fieldProps, fieldError, validateAll } = useValidatedForm(INITIAL_FORM)
  const [status, setStatus] = useState('idle') // idle | submitting | error
  const [message, setMessage] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!validateAll()) {
      return
    }

    setStatus('submitting')
    setMessage('')

    try {
      await apiFetch('/users', {
        method: 'POST',
        body: {
          username: form.username.trim(),
          password: form.password,
          age: Number(form.age),
          gender: form.gender,
          location: form.location,
          genre_preferences: Object.entries(form.genrePreferences).map(([genreId, preference]) => ({
            genre_id: Number(genreId),
            preference,
          })),
        },
        fallbackError: 'Account creation failed',
      })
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

  return (
    <div className="account-page">
      <Link to="/" className="home-link">
        Home
      </Link>

      <div className="account-card">
        <h1>Create account</h1>

        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Username" maxLength={20} {...fieldProps('username')} />
          <FormField label="Password" type="password" {...fieldProps('password')} />
          <FormField label="Confirm password" type="password" {...fieldProps('confirmPassword')} />
          <FormField label="Age" type="number" min={13} max={120} {...fieldProps('age')} />
          <FormField label="Gender" options={GENDER_OPTIONS} {...fieldProps('gender')} />
          <FormField label="State" options={STATE_OPTIONS} {...fieldProps('location')} />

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

        <p className="form-footer">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  )
}

export default Signup
