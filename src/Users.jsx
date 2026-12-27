import { useState } from 'react'
import { F, Modal, downloadCSV } from './ui.jsx'
import { PERMS, hashPw, newStaff } from './auth.js'
import { waLink } from './config.js'

const genPw = () => {
  const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const a = new Uint32Array(8); crypto.getRandomValues(a)
  return [...a].map((n) => c[n % c.length]).join('') + '@7'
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
  const ok = u.name.trim() && u.username.trim() && !taken && (!isNew ? true : pw.length >= 6) && (pw === '' || pw.length >= 6)
  const setPerm = (k, v) => setU({ ...u, perms: { ...u.perms, [k]: v } })
  const all = (v) => setU({ ...u, perms: Object.fromEntries(PERMS.map(([k]) => [k, v])) })
  return (
    <Modal title={isNew ? 'Add user' : 'Edit user'} onClose={onClose} wide>
      <div className="fgrid">
        <F label="Full name" required value={u.name} onChange={(v) => setU({ ...u, name: v })} />
        <F label="Username" required value={u.username} onChange={(v) => setU({ ...u, username: v.replace(/\s/g, '') })} />
        {u.role !== 'super' && <F label="Reports to (super admin)" value={u.boss || ''} onChange={(v) => setU({ ...u, boss: v })} options={[['', '— none —'], ...bosses.map((x) => [x.id, x.name])]} />}
        <label className="f"><span>{isNew ? 'Password (min 6 characters)' : 'New password (leave blank to keep)'}</span>
          <div className="inline">
            <input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
            <button type="button" className="btn small" onClick={() => { setPw(genPw()); setShow(true) }}>Generate</button>
          </div>
        </label>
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
        <button className="btn primary" disabled={!ok} onClick={() => onSave({ ...u, name: u.name.trim(), username: u.username.trim(), pw: pw ? hashPw(pw) : u.pw }, pw)}>Save user</button>
      </div>
    </Modal>
  )
}

export function ChangePassword({ user, onSave, onClose }) {
  const [cur, setCur] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const wrong = cur && hashPw(cur) !== user.pw
  const ok = cur && !wrong && a.length >= 6 && a === b
  return (
    <Modal title="Change my password" onClose={onClose}>
      <div className="fgrid">
        <F label="Current password" type="password" span={3} value={cur} onChange={setCur} />
        <F label="New password (min 6)" type="password" span={3} value={a} onChange={setA} />
        <F label="Repeat new password" type="password" span={3} value={b} onChange={setB} />
      </div>
      <div className="modal-actions">
        <span className="hint">{wrong ? 'Current password is wrong.' : a && b && a !== b ? 'Passwords do not match.' : ''}</span>
        <div className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ok} onClick={() => onSave(hashPw(a))}>Change password</button>
      </div>
    </Modal>
  )
}

export default function Users({ users, setUsers, me, toast }) {
  const [edit, setEdit] = useState(null)
  const [cred, setCred] = useState(null)
  const resetPw = (u) => {
    if (!window.confirm(`Make a new password for ${u.name}? The old one stops working.`)) return
    const pw = genPw()
    setUsers((all) => all.map((x) => (x.id === u.id ? { ...x, pw: hashPw(pw) } : x)))
    setCred({ name: u.name, username: u.username, pw })
  }
  const save = (u, plain) => {
    setUsers((all) => (all.some((x) => x.id === u.id) ? all.map((x) => (x.id === u.id ? u : x)) : [...all, u]))
    setEdit(null); toast('User saved')
    if (plain && (edit?.isNew || plain.length)) setCred({ name: u.name, username: u.username, pw: plain })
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
                <td><b>{u.name}</b> {u.id === me.id && <span className="hint">(you)</span>}</td>
                <td>{u.username}</td>
                <td><span className={'tag ' + (u.role === 'super' ? 'Ready' : 'Open')}>{u.role === 'super' ? 'Super admin' : 'Staff'}</span></td>
                <td>{u.role === 'super' ? <span className="sub">—</span> : users.find((x) => x.id === u.boss)?.name || <span className="sub">—</span>}</td>
                <td className="sub">{count(u)}</td>
                <td>{u.active ? 'Active' : <span style={{ color: '#b3141c' }}>Disabled</span>}</td>
                <td className="acts">
                  <button className="btn small" onClick={() => setEdit({ user: u, isNew: false })}>Edit / access</button>
                  <button className="btn small" onClick={() => resetPw(u)}>Reset password</button>
                  {u.role !== 'super' && <button className="btn small danger" onClick={() => window.confirm(`Delete user ${u.name}?`) && (setUsers((all) => all.filter((x) => x.id !== u.id)), toast('User deleted'))}>Delete</button>}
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
