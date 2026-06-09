import { useState } from 'react'

function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()

    if (onLogin(username.trim(), password)) {
      setError('')
      setUsername('')
      setPassword('')
      return
    }

    setError('Invalid admin username or password.')
  }

  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <span style={{ fontSize: '2.5rem' }}>&#128274;</span>
        <h2 style={{ marginTop: '12px', fontSize: '1.4rem', fontWeight: 800, color: '#0a1628' }}>Admin Login</h2>
        <p style={{ marginTop: '6px', color: '#5a7a9a', fontSize: '0.875rem', lineHeight: 1.5 }}>
          Enter your admin credentials to access tournament management tools.
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '4px' }}>
        <label htmlFor="admin-username">Username</label>
        <input
          id="admin-username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Admin username"
          autoComplete="username"
          style={{ marginBottom: '12px' }}
        />

        <label htmlFor="admin-password">Password</label>
        <input
          id="admin-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Admin password"
          autoComplete="current-password"
          style={{ marginBottom: '20px' }}
        />

        {error && (
          <p className="error-text" style={{ marginBottom: '12px' }}>
            {error}
          </p>
        )}

        <button type="submit" className="save-button" style={{ width: '100%', justifyContent: 'center' }}>
          Login
        </button>
      </form>
    </div>
  )
}

export default AdminLogin
