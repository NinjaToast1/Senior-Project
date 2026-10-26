import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

function Login() {
  const navigate = useNavigate()
  const { login } = useAuth()
  // State variables for the username, password, submission status, and error message.
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState('idle') // idle | submitting | error
  const [message, setMessage] = useState('')
  // Handle the form submission for logging in, including calling the login function and navigating on success.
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
      <button type="button" className="home-link" onClick={() => navigate('/')}>
        Home
      </button>

      <div className="account-card">
        <h1>Log in</h1>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <button type="submit" className="primary-button" disabled={status === 'submitting'}>
            {status === 'submitting' ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        {message && <p className="form-message error">{message}</p>}

        <p style={{ marginTop: '16px', textAlign: 'center' }}>
          Need an account? <Link to="/account">Sign up</Link>
        </p>
      </div>
    </div>
  )
}

export default Login
