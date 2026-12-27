import { useState } from 'react'
import { hashPw } from './auth.js'
import { SHOW_LANDING, SITE_URL, IS_LOCAL } from './config.js'

export default function Login({ users, onLogin }) {
  const [username, setUsername] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const u = users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase())
    if (!u || u.pw !== hashPw(pw)) return setErr('Wrong username or password.')
    if (!u.active) return setErr('This account is disabled. Ask a super admin.')
    setErr('')
    onLogin(u)
  }
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <img src="/logo.png" alt="" />
        <h2>Maruthi Motors</h2>
        <p className="hint">Billing &amp; workshop manager – staff login</p>
        <label className="f"><span>Username</span><input autoFocus value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" /></label>
        <label className="f"><span>Password</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
        {err && <div className="login-err">{err}</div>}
        <button className="btn primary big" type="submit" disabled={!username || !pw}>Log in</button>
        <p className="hint">Forgot your password? Ask a super admin to reset it.</p>
        {SHOW_LANDING && <a className="link" href={IS_LOCAL ? '#/' : SITE_URL}>← Back to website</a>}
      </form>
    </div>
  )
}
