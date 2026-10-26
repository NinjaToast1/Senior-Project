import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import GenrePicker from '../components/GenrePicker'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

// US states + DC, matching the location column's two-letter codes.
const STATE_OPTIONS = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'],
  ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'],
  ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'],
  ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'],
  ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'],
  ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'],
  ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
  ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'],
  ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'],
  ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'],
  ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
]

const GENDER_OPTIONS = [
  ['female', 'Female'],
  ['male', 'Male'],
  ['nonbinary', 'Non-binary'],
  ['prefer_not_to_say', 'Prefer not to say'],
]

const INITIAL_FORM = {
  username: '',
  password: '',
  confirmPassword: '',
  age: '',
  gender: '',
  location: '',
  genrePreferences: {}, // { genreId: 1 (like) | -1 (dislike) }
}

// Checks the form field for validity and returns an error message if invalid, or an empty string if valid.
function validateField(field, value, form) {
  switch (field) {
    case 'username': {
      const trimmed = value.trim()
      if (!trimmed) return 'Username is required'
      if (trimmed.length < 3) return 'Must be at least 3 characters'
      if (trimmed.length > 20) return 'Must be 20 characters or fewer'
      if (!/^[A-Za-z0-9_]+$/.test(trimmed)) return 'Only letters, numbers, and underscores'
      return ''
    }
    case 'password': {
      if (!value) return 'Password is required'
      if (value.length < 8) return 'Must be at least 8 characters'
      if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'Must include a letter and a number'
      return ''
    }
    case 'confirmPassword': {
      if (!value) return 'Please confirm your password'
      if (value !== form.password) return 'Passwords do not match'
      return ''
    }
    case 'age': {
      if (!value) return 'Age is required'
      const parsed = Number(value)
      if (!Number.isInteger(parsed)) return 'Must be a whole number'
      if (parsed < 13) return 'You must be at least 13'
      if (parsed > 120) return 'Enter a valid age'
      return ''
    }
    case 'gender':
      return value ? '' : 'Please select an option'
    case 'location':
      return value ? '' : 'Please select your state'
    case 'genrePreferences':
      return Object.keys(value).length > 0 ? '' : 'Pick at least one genre (like or dislike)'
    default:
      return ''
  }
}
// Is a form valid? If so, returns an empty object. If not, returns an object with field names as keys and error messages as values.
function validateAll(form) {
  const errors = {}
  for (const field of Object.keys(form)) {
    const fieldError = validateField(field, form[field], form)
    if (fieldError) errors[field] = fieldError
  }
  return errors
}
// Handle the account creation form, including validation and submission to the backend API.
function Account() {
  const navigate = useNavigate()

  const [form, setForm] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const [status, setStatus] = useState('idle') // idle | submitting | success | error
  const [message, setMessage] = useState('')
  
  // Handle changes to the genre preferences field.
  const handleGenreChange = (nextPreferences) => {
    const nextForm = { ...form, genrePreferences: nextPreferences }
    setForm(nextForm)
    setTouched((prev) => ({ ...prev, genrePreferences: true }))
    setErrors((prev) => ({
      ...prev,
      genrePreferences: validateField('genrePreferences', nextPreferences, nextForm),
    }))
  }
  // Update a form field's value and validate it when the user types (onChange).
  const updateField = (field) => (event) => {
    const value = event.target.value
    const nextForm = { ...form, [field]: value }
    setForm(nextForm)

    setErrors((prevErrors) => {
      const nextErrors = { ...prevErrors }
      if (touched[field]) {
        nextErrors[field] = validateField(field, value, nextForm)
      }
      if (field === 'password' && touched.confirmPassword) {
        nextErrors.confirmPassword = validateField('confirmPassword', nextForm.confirmPassword, nextForm)
      }
      return nextErrors
    })
  }
  // Mark a field as "touched" and validate it when the user leaves the field (onBlur).
  const handleBlur = (field) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }))
    setErrors((prev) => ({ ...prev, [field]: validateField(field, form[field], form) }))
  }
  // Handle form submissions 
  const handleSubmit = async (event) => {
    event.preventDefault()

    const allErrors = validateAll(form)
    setErrors(allErrors)
    setTouched({
      username: true,
      password: true,
      confirmPassword: true,
      age: true,
      gender: true,
      location: true,
      genrePreferences: true,
    })
    if (Object.keys(allErrors).length > 0) {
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
      // If the response is OK, show a success message and reset the form.
      setStatus('success')
      setMessage(`Account created! User id ${data.id} (${data.username})`)
      setForm(INITIAL_FORM)
      setTouched({})
      setErrors({})
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }
  // Helper function to get the error message for a field if it has been touched.
  const fieldError = (field) => (touched[field] ? errors[field] : '')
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
            onChange={handleGenreChange}
            error={fieldError('genrePreferences')}
          />

          <button type="submit" className="primary-button" disabled={status === 'submitting'}>
            {status === 'submitting' ? 'Creating...' : 'Create account'}
          </button>
        </form>

        {message && (
          <p className={`form-message ${status === 'error' ? 'error' : 'success'}`}>{message}</p>
        )}

        <p style={{ marginTop: '16px', textAlign: 'center' }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  )
}

export default Account
