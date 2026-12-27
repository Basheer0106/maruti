// Small shared UI pieces for the newer pages.
export function F({ label, value, onChange, type = 'text', span, options, placeholder, max, min, list, required }) {
  return (
    <label className={'f' + (span ? ' span' + span : '')}>
      <span>{label}{required ? ' *' : ''}</span>
      {options ? (
        <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
        </select>
      ) : type === 'area' ? (
        <textarea rows={3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <input type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} max={max} min={min} list={list} inputMode={type === 'number' ? 'decimal' : undefined} />
      )}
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
