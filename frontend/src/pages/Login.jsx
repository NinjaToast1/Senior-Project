// Login page - AuthProvider's login() does the work; on success, go home.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'

function Login() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState('idle') // idle | submitting | error
  const [message, setMessage] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus('submitting')
    setMessage('')

    const result = await login(username, password)
    if (result.success) {
      navigate('/')
    } else {
      setStatus('error')
      setMessage(result.error)
    }
  }

  return (
    <div className="account-page">
      <Link to="/" className="home-link">
        Home
      </Link>

      <div className="account-card">
        <h1>Log in</h1>

        <form onSubmit={handleSubmit} noValidate>
          <FormField
            id="username"
            label="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          <button type="submit" className="primary-button" disabled={status === 'submitting'}>
            {status === 'submitting' ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        {message && <p className="form-message error">{message}</p>}

        <p className="form-footer">
          Need an account? <Link to="/signup">Sign up</Link>
        </p>
      </div>
    </div>
  )
}

export default Login
