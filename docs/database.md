# Database design (SQLite, third normal form)

File: `server/data/maruthi.db`. Schema source: `server/schema.js`. All tables have a primary key; every non-key column depends on
the key, the whole key and nothing but the key. Repeating groups (rows of parts, labour, complaints, payments …) are separate
child tables, fixed value lists are lookup tables, and nothing is stored twice.

## Tables

| Group | Table | Key | Holds |
|---|---|---|---|
| Lookups | `permissions`, `job_statuses`, `payment_modes`, `service_types`, `accessories`, `units`, `expense_categories` | name | the allowed values |
| Users | `users` | id | name, username, role, boss (`boss_id` → users), active, password hash |
| | `user_permissions` | (user_id, perm) | which areas a user may use |
| | `sessions` | token_hash | login sessions (user_id → users) |
| Shop | `shop_settings` | id = 1 | shop name, tagline, address, phone, email, GSTIN |
| | `shop_bank` | id = 1 | bank account printed on invoices (account name, bank, branch, account no, type, IFSC) |
| | `shop_terms` | position | one terms-and-conditions line per row |
| | `counters` | name (es / jc / inv) | next estimate / job card / invoice number |
| People | `customers` | id | title, name, address, pincode, state, phone, email, GSTIN (unique by phone, or by name when there is no phone) |
| | `vehicles` | id | customer_id, registration no, chassis, make & model, year, colour (unique per customer + registration no) |
| Jobs | `jobs` | id | customer_id, vehicle_id, status, service type, km, insurance, billed_by (→ users), created_at |
| | `job_slips`, `estimates`, `job_cards`, `invoices` | job_id | one row per document with its own header fields |
| | `slip_accessories` | (job_id, accessory) | ticked accessories |
| | `slip_complaints`, `slip_parts`, `slip_labour` | (job_id, line_no) | slip lines |
| | `estimate_items` | (job_id, line_no) | estimate lines |
| | `invoice_parts`, `invoice_labour` | (job_id, line_no) | bill lines |
| | `payments` | id | job_id, date, mode, amount, reference |
| Stock | `items` | id | code, name, part no, HSN, unit, prices, minimum, opening stock |
| | `suppliers` | id | supplier names |
| | `purchase_bills` | id | supplier_id, supplier bill no, bill date (unique together) |
| | `purchase_lines` | id | bill_id, item_id, qty, rate, GST % and whether the rate includes GST |
| Money | `expenses` | id | date, category, note, amount, mode, entered_by (→ users) |
| Website | `enquiries` | id | contact-form messages |

## Why this is 3NF
* **Customer data is stored once.** The customer's name/phone/address are in `customers`; a job only points to it, so changing an address changes it for every job.
* **Vehicle data depends on the vehicle, not the job.** Registration, chassis, model, year and colour are in `vehicles`; kilometres and service type change per visit, so they are in `jobs`.
* **Bill data depends on the bill.** Supplier and bill date belong to `purchase_bills`; quantity and rate belong to each `purchase_lines` row.
* **Who billed a job** is a link to `users` (no copy of the name); permissions are rows in `user_permissions`, not a list in a text column.
* **Totals are not stored.** Net amount, paid, balance, GST, stock and profit are calculated from the rows (nothing derived is saved).

## Deliberate exceptions
* `invoice_parts.item_id` and `purchase_lines.item_id` are plain references without a foreign-key constraint. The website saves a bill and its stock item in separate requests that can arrive in either order, and old bills/purchases must stay in the reports after an item is deleted.
* `jobs.service_type`, `items.unit`, expense categories and payment modes are lookup tables that fill themselves with new values typed by the user.

## Older databases
A database from the first version (one JSON text per record) is converted automatically on the next start: the old tables are read, replaced by the tables above and the data is loaded into them.
