import { useState } from 'react'
import { F, Modal, PasswordBox, downloadCSV } from './ui.jsx'
import { PASSWORD_RULES, PERMS, newStaff, passwordOk } from './auth.js'
import { api } from './api.js'
import { waLink } from './config.js'

// a random password that always follows the rules (upper, lower, number, special character)
const genPw = () => {
  const pick = (set, n) => { const a = new Uint32Array(n); crypto.getRandomValues(a); return [...a].map((x) => set[x % set.length]) }
  const chars = [...pick('ABCDEFGHJKLMNPQRSTUVWXYZ', 3), ...pick('abcdefghjkmnpqrstuvwxyz', 4), ...pick('23456789', 3), ...pick('@#$%&!', 2)]
  const r = new Uint32Array(chars.length); crypto.getRandomValues(r)
  return chars.map((c, i) => [c, r[i]]).sort((x, y) => x[1] - y[1]).map((x) => x[0]).join('')
}
// live checklist under a password box
function PwRules({ pw }) {
  return (
    <ul className="pw-rules">
      {PASSWORD_RULES.map(([label, test]) => <li key={label} className={test(pw) ? 'ok' : ''}>{test(pw) ? '✓' : '○'} {label}</li>)}
    </ul>
  )
}

function Credentials({ cred, onClose }) {
  const text = `Maruthi Motors billing login\nLogin page: ${window.location.origin}/#/login\nUsername: ${cred.username}\nPassword: ${cred.pw}\nPlease change your password after first login.`
  return (
    <Modal title={'Login credentials – ' + cred.name} onClose={onClose}>
      <div className="cred-box">
        <div><span>Username</span><b>{cred.username}</b></div>
        <div><span>Password</span><b>{cred.pw}</b></div>
      </div>
      <p className="hint">Passwords are stored scrambled, so this is the only time it can be shown. Copy or send it now. If it is lost, use "Reset password" to make a new one.</p>
      <div className="modal-actions">
        <button className="btn" onClick={() => navigator.clipboard?.writeText(text)}>Copy</button>
        <a className="btn wa-btn" target="_blank" rel="noreferrer" href={waLink(text, '')}>Send on WhatsApp</a>
        <div className="spacer" />
        <button className="btn primary" onClick={onClose}>Done</button>
      </div>
    </Modal>
  )
}

function UserModal({ user, isNew, users, onSave, onClose }) {
  const bosses = users.filter((x) => x.role === 'super')
  const [show, setShow] = useState(false)
  const [u, setU] = useState({ ...user, perms: { ...user.perms } })
  const [pw, setPw] = useState('')
  const super_ = u.role === 'super'
  const taken = users.some((x) => x.id !== u.id && x.username.toLowerCase() === u.username.trim().toLowerCase())
  const ok = u.name.trim() && u.username.trim() && !taken && (!isNew ? true : passwordOk(pw)) && (pw === '' || passwordOk(pw))
  const setPerm = (k, v) => setU({ ...u, perms: { ...u.perms, [k]: v } })
  const all = (v) => setU({ ...u, perms: Object.fromEntries(PERMS.map(([k]) => [k, v])) })
  return (
    <Modal title={isNew ? 'Add user' : 'Edit user'} onClose={onClose} wide>
      <div className="fgrid">
        <F label="Full name" maxLength={60} required value={u.name} onChange={(v) => setU({ ...u, name: v })} />
        <F label="Username" maxLength={30} required value={u.username} onChange={(v) => setU({ ...u, username: v.replace(/\s/g, '') })} />
        {u.role !== 'super' && <F label="Reports to (super admin)" value={u.boss || ''} onChange={(v) => setU({ ...u, boss: v })} options={[['', '— none —'], ...bosses.map((x) => [x.id, x.name])]} />}
        <label className="f"><span>{isNew ? 'Password' : 'New password (leave blank to keep)'}</span>
          <div className="inline">
            <PasswordBox value={pw} onChange={setPw} autoComplete="new-password" show={show} setShow={setShow} />
            <button type="button" className="btn small" onClick={() => { setPw(genPw()); setShow(true) }}>Generate</button>
          </div>
        </label>
        {(isNew || pw) && <div className="span3"><PwRules pw={pw} /></div>}
      </div>
      {taken && <p className="hint" style={{ color: '#b3141c' }}>That username is already used.</p>}
      <div className="card-h" style={{ marginTop: 16 }}>
        <h3>Access limits {super_ && <span className="hint">(super admins always have full access)</span>}</h3>
        {!super_ && <div className="row-gap"><button className="btn small" onClick={() => all(true)}>Select all</button><button className="btn small" onClick={() => all(false)}>Clear all</button></div>}
      </div>
      <div className="checks perm-grid">
        {PERMS.map(([k, label]) => (
          <label key={k}>
            <input type="checkbox" disabled={super_} checked={super_ ? true : !!u.perms[k]} onChange={(e) => setPerm(k, e.target.checked)} />
            {label}
          </label>
        ))}
      </div>
      {!super_ && (
        <label className="checks" style={{ marginTop: 14 }}>
          <label><input type="checkbox" checked={u.active} onChange={(e) => setU({ ...u, active: e.target.checked })} /> Account active (can log in)</label>
        </label>
      )}
      <div className="modal-actions">
        <div className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => onSave({ ...u, name: u.name.trim(), username: u.username.trim() }, pw)}>Save user</button>
      </div>
    </Modal>
  )
}

export function ChangePassword({ onSave, onClose }) {
  const [cur, setCur] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const ok = cur && passwordOk(a) && a === b && !busy
  const go = async () => { setBusy(true); setErr(''); try { await onSave(cur, a) } catch (e) { setErr(e.message); setBusy(false) } }
  return (
    <Modal title="Change my password" onClose={onClose}>
      <div className="fgrid">
        <label className="f span3"><span>Current password</span><PasswordBox value={cur} onChange={setCur} autoComplete="current-password" /></label>
        <label className="f span3"><span>New password</span><PasswordBox value={a} onChange={setA} autoComplete="new-password" /></label>
        <div className="span3"><PwRules pw={a} /></div>
        <label className="f span3"><span>Repeat new password</span><PasswordBox value={b} onChange={setB} autoComplete="new-password" /></label>
      </div>
      <div className="modal-actions">
        <span className="hint" style={{ color: '#b3141c' }}>{err || (a && b && a !== b ? 'Passwords do not match.' : '')}</span>
        <div className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={go}>Change password</button>
      </div>
    </Modal>
  )
}

export default function Users({ users, refresh, me, toast }) {
  const [edit, setEdit] = useState(null)
  const [cred, setCred] = useState(null)
  const resetPw = async (u) => {
    if (!window.confirm(`Make a new password for ${u.name}? The old one stops working.`)) return
    const pw = genPw()
    try { await api.saveUser({ ...u, password: pw }); await refresh(); setCred({ name: u.name, username: u.username, pw }) } catch (e) { toast(e.message) }
  }
  const save = async (u, plain) => {
    try {
      await api.saveUser({ ...u, password: plain || undefined })
      await refresh()
      setEdit(null); toast('User saved')
      if (plain) setCred({ name: u.name, username: u.username, pw: plain })
    } catch (e) { toast(e.message) }
  }
  const remove = async (u) => {
    if (!window.confirm(`Delete user ${u.name}?`)) return
    try { await api.deleteUser(u.id); await refresh(); toast('User deleted') } catch (e) { toast(e.message) }
  }
  const count = (u) => (u.role === 'super' ? 'Full access' : Object.values(u.perms).filter(Boolean).length + ' of ' + PERMS.length + ' areas')
  return (
    <div className="page">
      <div className="topbar">
        <div><h2>Super admin &amp; staff accounts</h2><div className="hint">Two super admins have full access and can create users. For each user, tick the areas they may open.</div></div>
        <div className="spacer" />
        <button className="btn" onClick={() => downloadCSV('users.csv', ['Name', 'Username', 'Role', 'Reports to', 'Status', 'Access'], users.map((u) => [u.name, u.username, u.role === 'super' ? 'Super admin' : 'Staff', users.find((x) => x.id === u.boss)?.name || '', u.active ? 'Active' : 'Disabled', u.role === 'super' ? 'Full access' : PERMS.filter(([k]) => u.perms[k]).map(([, l]) => l).join('; ')]))}>Download CSV</button>
        <button className="btn primary" onClick={() => setEdit({ user: newStaff(), isNew: true })}>+ Add user</button>
      </div>
      <div className="card tbl">
        <table>
          <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Reports to</th><th>Access</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="nw"><b>{u.name}</b> {u.id === me.id && <span className="hint">(you)</span>}</td>
                <td className="nw">{u.username}</td>
                <td className="nw"><span className={'tag ' + (u.role === 'super' ? 'Ready' : 'Open')}>{u.role === 'super' ? 'Super admin' : 'Staff'}</span></td>
                <td className="nw">{u.role === 'super' ? <span className="sub">—</span> : users.find((x) => x.id === u.boss)?.name || <span className="sub">—</span>}</td>
                <td className="sub">{count(u)}</td>
                <td>{u.active ? 'Active' : <span style={{ color: '#b3141c' }}>Disabled</span>}</td>
                <td className="acts">
                  <button className="btn small" onClick={() => setEdit({ user: u, isNew: false })}>Edit / access</button>
                  <button className="btn small" onClick={() => resetPw(u)}>Reset password</button>
                  {u.role !== 'super' && <button className="btn small danger" onClick={() => remove(u)}>Delete</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">Login is checked inside this browser only. It keeps staff out of pages they should not use, but it is not a replacement for a server-side login if the data must be protected from technical users.</p>
      {cred && <Credentials cred={cred} onClose={() => setCred(null)} />}
      {edit && <UserModal user={edit.user} isNew={edit.isNew} users={users} onSave={save} onClose={() => setEdit(null)} />}
    </div>
  )
}
