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
      <h2>Admin Login</h2>
      <p>Please enter the default admin credentials to access the sheet entry interface.</p>
      <form className="sheet-entry-form" onSubmit={handleSubmit}>
        <label htmlFor="admin-username">Username</label>
        <input
          id="admin-username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Admin username"
        />

        <label htmlFor="admin-password">Password</label>
        <input
          id="admin-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Admin password"
        />

        <button type="submit">Login</button>
        {error && <p className="error-text">{error}</p>}
      </form>
    </div>
  )
}

export default AdminLogin
