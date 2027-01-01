import { useState } from 'react'
import { api } from './api.js'
import { PasswordBox } from './ui.jsx'
import { SHOW_LANDING, HOME_HREF } from './config.js'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setErr('')
    try { onLogin(await api.login(username.trim(), password)) } catch (ex) { setErr(ex.message); setBusy(false) }
  }
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <img src="/logo.png" alt="" />
        <h2>Maruthi Motors</h2>
        <p className="hint">Billing &amp; workshop manager – staff login</p>
        {err && <div className="login-err">{err}</div>}
        <label className="f"><span>Username</span><input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus /></label>
        <label className="f"><span>Password</span><PasswordBox value={password} onChange={setPassword} autoComplete="current-password" /></label>
        <button className="btn primary big" type="submit" disabled={!username.trim() || !password || busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="hint">Forgot your password? Ask a super admin to reset it.</p>
        {SHOW_LANDING && <a className="link" href={HOME_HREF}>← Back to website</a>}
      </form>
    </div>
  )
}
