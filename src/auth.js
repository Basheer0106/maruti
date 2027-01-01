// Access areas that can be switched on for a user (the server enforces them).
export const PERMS = [
  ['dashboard', 'Dashboard'],
  ['customers', 'Customers'],
  ['jobs', 'All Jobs'],
  ['slips', 'Inventory Slips'],
  ['estimates', 'Estimates'],
  ['jobcards', 'Job Cards'],
  ['proforma', 'Pre-Invoices'],
  ['invoices', 'Invoices'],
  ['payments', 'Record payments'],
  ['inventory', 'Inventory & purchases'],
  ['expenses', 'Expenses'],
  ['enquiries', 'Website enquiries'],
  ['reports', 'Reports & profit'],
  ['settings', 'Shop settings'],
]
export const noPerms = () => Object.fromEntries(PERMS.map(([k]) => [k, false]))
export const newStaff = () => ({ id: '', isNew: true, name: '', username: '', role: 'staff', boss: '', perms: { ...noPerms(), dashboard: true, customers: true }, active: true })

// Rules for every new password (same checks run on the server)
export const PASSWORD_RULES = [
  ['At least 8 characters', (p) => p.length >= 8],
  ['An uppercase letter (A-Z)', (p) => /[A-Z]/.test(p)],
  ['A lowercase letter (a-z)', (p) => /[a-z]/.test(p)],
  ['A number (0-9)', (p) => /[0-9]/.test(p)],
  ['A special character (@ # $ % & !)', (p) => /[^A-Za-z0-9]/.test(p)],
  ['No spaces', (p) => !/\s/.test(p)],
]
export const passwordOk = (p) => PASSWORD_RULES.every(([, t]) => t(String(p || '')))
