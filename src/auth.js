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
