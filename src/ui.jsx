// Small shared UI pieces for the newer pages.
import { useState } from 'react'
export const emailOk = (v) => !String(v || '').trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim())
export const mobileOk = (v) => String(v || '').replace(/\D/g, '').length === 10
// keep only the digits (phone, pincode, year…) or a plain decimal number (amounts, quantities, %)
export const onlyDigits = (v) => String(v ?? '').replace(/\D/g, '')
export const onlyDecimal = (v) => {
  const t = String(v ?? '').replace(/[^0-9.]/g, '')
  const i = t.indexOf('.')
  return i < 0 ? t : t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '')
}

export function F({ label, value, onChange, type = 'text', span, options, placeholder, max, min, list, required, digits, maxLength, error }) {
  const numeric = type === 'number'
  const clean = digits ? onlyDigits : numeric ? onlyDecimal : null
  return (
    <label className={'f' + (span ? ' span' + span : '')}>
      <span>{label}{required ? ' *' : ''}</span>
      {options ? (
        <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
        </select>
      ) : type === 'area' ? (
        <textarea rows={3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} />
      ) : (
        <input type={numeric ? 'text' : type} value={value ?? ''} onChange={(e) => onChange(clean ? clean(e.target.value) : e.target.value)} placeholder={placeholder} max={max} min={min} list={list} maxLength={maxLength} inputMode={digits ? 'numeric' : numeric ? 'decimal' : undefined} />
      )}
      {error && <i className="ferr">{error}</i>}
    </label>
  )
}

export function Section({ title, children, right }) {
  return (
    <section className="card">
      <div className="card-h"><h3>{title}</h3>{right}</div>
      <div className="fgrid">{children}</div>
    </section>
  )
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={wide ? { width: 'min(980px,100%)' } : undefined} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}

export function downloadCSV(name, header, rows) {
  const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"'
  const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
}

// Real .xlsx download (opens in Excel / Google Sheets). rows = 2D array; a cell can be a value or { value, fontWeight: 'bold' }.
export async function downloadXlsx(fileName, rows, widths) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  await writeXlsxFile(rows, { columns: widths ? widths.map((w) => ({ width: w })) : undefined, worker: false }).toFile(fileName)
}

// password box with an eye button to show / hide what was typed
export function PasswordBox({ value, onChange, autoComplete, autoFocus, show: showProp, setShow: setShowProp }) {
  const [own, setOwn] = useState(false)
  const show = showProp ?? own
  const toggle = () => (setShowProp || setOwn)(!show)
  return (
    <div className="pwbox">
      <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} autoFocus={autoFocus} />
      <button type="button" className="eye" onClick={toggle} title={show ? 'Hide password' : 'Show password'} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><path d="M1 1l22 22" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
        )}
      </button>
    </div>
  )
}
