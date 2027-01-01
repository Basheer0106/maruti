import { useState } from 'react'
import { F, Modal, downloadCSV } from './ui.jsx'
import { EXPENSE_CATEGORIES, PAY_MODES, fmtDate, money, num, todayStr, uid } from './utils.js'

const inr = (n) => '₹' + money(n).replace('.00', '')

export default function Expenses({ expenses, setExpenses, toast, user, canEdit = true }) {
  const today = todayStr()
  const blank = () => ({ id: uid(), date: today, category: EXPENSE_CATEGORIES[0], note: '', amount: '', mode: 'Cash', by: user?.name || '' })
  const [form, setForm] = useState(blank)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const u = (k) => (v) => setForm({ ...form, [k]: v })
  const isOther = form.category === 'Other'
  const ok = form.date && form.date <= today && num(form.amount) > 0 && (!isOther || form.note.trim())

  const save = () => {
    if (!ok) return
    setExpenses([{ ...form, amount: String(num(form.amount)) }, ...expenses])
    setForm(blank())
    toast('Expense added')
  }
  const s = q.trim().toLowerCase()
  const rows = expenses
    .filter((e) => cat === 'All' || e.category === cat)
    .filter((e) => (!from || e.date >= from) && (!to || e.date <= to))
    .filter((e) => !s || [e.note, e.category].join(' ').toLowerCase().includes(s))
    .sort((a, b) => b.date.localeCompare(a.date))
  const total = rows.reduce((t, e) => t + num(e.amount), 0)
  const month = today.slice(0, 7)
  const thisMonth = expenses.filter((e) => e.date.startsWith(month)).reduce((t, e) => t + num(e.amount), 0)
  const byCat = EXPENSE_CATEGORIES.map((c) => ({ c, t: rows.filter((e) => e.category === c).reduce((x, e) => x + num(e.amount), 0) })).filter((x) => x.t > 0)

  return (
    <div className="page">
      <div className="topbar">
        <div><h2>Expenses</h2><div className="hint">Shop expenses, salary and other costs. These reduce the profit in Reports.</div></div>
        <div className="spacer" />
        <button className="btn" onClick={() => downloadCSV('expenses.csv', ['Date', 'Category', 'Details', 'Paid by', 'Amount', 'Entered by'], rows.map((e) => [e.date, e.category, e.note, e.mode, e.amount, e.by]))}>Download CSV</button>
      </div>

      {canEdit && (
        <section className="card">
          <div className="card-h"><h3>Add expense</h3></div>
          <div className="fgrid exp-form">
            <F label="Date" type="date" max={today} value={form.date} onChange={u('date')} />
            <F label="Category" value={form.category} onChange={u('category')} options={EXPENSE_CATEGORIES} />
            <F label="Paid by" value={form.mode} onChange={u('mode')} options={PAY_MODES} />
            <F label={isOther ? 'What is this expense? *' : 'Details'} span={2} maxLength={200} required={isOther} value={form.note} onChange={u('note')} placeholder={isOther ? 'Type what this expense is for' : 'e.g. Salary – Murugan, December'} />
            <F label="Amount (₹)" type="number" required value={form.amount} onChange={u('amount')} placeholder="0" />
          </div>
          <div className="modal-actions">
            <span className="hint">{form.date > today ? 'Future dates are not allowed.' : 'Today’s date is filled in; you can change it to an earlier date.'}</span>
            <div className="spacer" />
            <button className="btn primary" disabled={!ok} onClick={save}>Add expense</button>
          </div>
        </section>
      )}

      <div className="stats s3">
        <div className="stat"><b>{inr(thisMonth)}</b><span>This month</span></div>
        <div className="stat"><b>{rows.length}</b><span>Entries shown</span></div>
        <div className="stat warn"><b>{inr(total)}</b><span>Total shown</span></div>
      </div>

      <div className="filters">
        <F label="From date" type="date" value={from} onChange={setFrom} />
        <F label="To date" type="date" value={to} onChange={setTo} />
        <F label="Category" value={cat} onChange={setCat} options={['All', ...EXPENSE_CATEGORIES]} />
        <label className="f"><span>Search</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search details…" /></label>
        <button className="btn small" onClick={() => { setFrom(''); setTo(''); setCat('All'); setQ('') }}>Clear</button>
      </div>
      {byCat.length > 0 && <div className="cat-chips">{byCat.map((x) => <span key={x.c}>{x.c}: <b>{inr(x.t)}</b></span>)}</div>}

      <div className="card tbl">
        <table>
          <thead><tr><th>Date</th><th>Category</th><th>Details</th><th>Mode</th><th className="r">Amount</th><th></th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="nw">{fmtDate(e.date)}</td><td>{e.category}</td><td>{e.note}</td><td>{e.mode}</td>
                <td className="r"><b>{money(num(e.amount))}</b></td>
                <td className="acts">{canEdit && <button className="btn small danger" onClick={() => window.confirm('Delete this expense?') && setExpenses(expenses.filter((x) => x.id !== e.id))}>Delete</button>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="6" className="empty">No expenses found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
