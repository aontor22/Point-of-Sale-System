# Zensoft POS Backend API Documentation

Generated from the checked project source and the runtime OpenAPI definition.

## Audit status

- OpenAPI version: 3.0.3
- Backend API version: 1.0.0
- Documented route paths: 179
- Documented HTTP operations: 280
- Tags/modules: 35
- Route coverage: every Express route mounted below `/api` is documented.
- Swagger UI: `/api/docs`
- OpenAPI JSON: `/api/docs.json`

## Servers

- Render Production Server: `https://point-of-sale-system-edrv.onrender.com/api`
- Local Development Server: `http://localhost:5000/api`

## Authentication

Browser clients authenticate with the server-issued HttpOnly cookie. Trusted API clients may use `Authorization: Bearer <JWT>` as a fallback. Public operations are marked **Public** in the endpoint tables. Permissions are still enforced by the backend middleware for protected business routes.

## POS promotion checkout

`POST /pos/promotions/preview` validates coupon codes, configured discounts, category/product eligibility and gift-card balance against server-side product prices. It does not consume a coupon or card balance. `POST /pos/orders` validates the cart again and writes the sale, payments, coupon usage, gift-card debit, stock changes and stock movements atomically. Client-supplied price, tax, shipping and discount totals are not trusted.

## Managed image inputs

The create/update APIs for Products, Customers, Suppliers, Billers, Warehouses, Brands and Sub Categories support both:

- `application/json` using `image` or `imageUrl` with a public HTTP/HTTPS image URL.
- `multipart/form-data` using an image file. `image` is the primary field; Brands also accept `logoFile`, `brandLogo`, `imageUpload` and `imageFile`.

External URLs are validated with SSRF protection, downloaded, checked against their MIME type and file bytes, uploaded into the authenticated company's Cloudinary folder, and only then saved to the database. Existing managed Cloudinary URLs are reused. Base64 image values are rejected for these entities. On update, omitting image fields preserves the existing image; `null` or an empty string clears it. If both a file and URL are supplied, the file takes precedence.

The Base64 and external-URL migration scripts are command-line maintenance tools, not HTTP API endpoints.


## Automated backup scheduling

The backup settings page controls `autoBackup`, `backupFrequency` and `backupRetentionDays`. The scheduled runner stores due backups as authenticated Cloudinary raw JSON assets, records success or failure in AuditLog, expires old assets according to retention settings, and exposes a permission-protected short-lived download link from backup history. Run the scheduler hourly; the command itself decides whether each enabled company is due.


## Production health monitoring

`GET /health/live` is a public process liveness probe. `GET /health/ready` is the deployment readiness probe and returns `503` when the database is unavailable or when Cloudinary is required but not configured. `GET /health/details` remains protected by `settings.view`. Health responses disable caching and never return secret values.

## Report exports

`GET /reports/{reportKey}/export` generates all filtered rows as a downloadable PDF, XLSX or CSV attachment. The endpoint requires `reports.export`, keeps company isolation, disables response caching and rejects exports above 10,000 rows. The same date, year, search and report-specific filters used by the report table are accepted.

## Common response envelope

Successful responses generally use:

```json
{
  "success": true,
  "message": "Request successful",
  "data": {}
}
```

Errors generally use:

```json
{
  "success": false,
  "message": "Something went wrong"
}
```

## Endpoint index

### Audit Logs

Company-scoped audit trail search, deletion and retention APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/audit-logs` | Bearer JWT | List and filter audit logs |
| DELETE | `/audit-logs/{id}` | Bearer JWT | Delete one audit log |
| POST | `/audit-logs/prune` | Bearer JWT | Delete old audit logs by retention age |

### Auth

Authentication APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| POST | `/auth/login` | **Public** | Login with validation, throttling and failed-attempt lockout |
| GET | `/auth/login-preview` | **Public** | Preview user identity before login |
| GET | `/auth/me` | Bearer JWT | Get current authenticated user with role and permissions |
| GET | `/permission-test` | Bearer JWT | Test permission route |
| GET | `/protected-test` | Bearer JWT | Test protected route |

### Backup & Restore

Company-scoped manual and scheduled backups, authenticated storage downloads, history, integrity verification and safe restore preview APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/backup/companies` | Bearer JWT | List companies available for backup |
| GET | `/backup/export` | Bearer JWT | Download a company-scoped JSON backup |
| GET | `/backup/history` | Bearer JWT | Get recent manual and scheduled backup history |
| GET | `/backup/history/{backupId}/download` | Bearer JWT | Create a temporary download link for a stored scheduled backup |
| POST | `/backup/restore/preview` | Bearer JWT | Validate a backup file before restore |

### Billers

Biller management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/billers` | Bearer JWT | Get all billers |
| POST | `/billers` | Bearer JWT | Create biller |
| DELETE | `/billers/{id}` | Bearer JWT | Delete biller |
| GET | `/billers/{id}` | Bearer JWT | Get biller by ID |
| PUT | `/billers/{id}` | Bearer JWT | Update biller |

### Brands

Brand management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/brands` | Bearer JWT | Get all brands |
| POST | `/brands` | Bearer JWT | Create brand |
| DELETE | `/brands/{id}` | Bearer JWT | Delete brand |
| GET | `/brands/{id}` | Bearer JWT | Get brand by ID |
| PUT | `/brands/{id}` | Bearer JWT | Update brand |

### Categories

Category management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/categories` | Bearer JWT | Get all categories |
| POST | `/categories` | Bearer JWT | Create category |
| DELETE | `/categories/{id}` | Bearer JWT | Delete category |
| GET | `/categories/{id}` | Bearer JWT | Get category by ID |
| PUT | `/categories/{id}` | Bearer JWT | Update category |

### Currency

Country-based currency preference and conversion APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/currency` | Bearer JWT | Get currency options and selected preference |
| POST | `/currency/convert` | Bearer JWT | Convert BDT amount to selected currency |
| PUT | `/currency/preference` | Bearer JWT | Save selected currency preference |
| PUT | `/currency/rates` | Bearer JWT | Save manual exchange rates |
| POST | `/currency/rates/reset` | Bearer JWT | Reset manual exchange-rate overrides |

### Customers

Customer management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/customers` | Bearer JWT | Get all customers |
| POST | `/customers` | Bearer JWT | Create customer |
| DELETE | `/customers/{id}` | Bearer JWT | Delete customer |
| GET | `/customers/{id}` | Bearer JWT | Get customer by ID |
| PUT | `/customers/{id}` | Bearer JWT | Update customer |

### Dashboard

Dashboard analytics APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/dashboard/admin` | Bearer JWT | Get admin dashboard analytics |
| GET | `/dashboard/admin2` | Bearer JWT | Get admin dashboard 2 analytics |
| POST | `/dashboard/admin2/{companyId}/reminder` | Bearer JWT | Send dashboard plan reminder |

### Delete Account Requests

Delete account request workflow APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/delete-account-requests` | Bearer JWT | List delete account requests |
| POST | `/delete-account-requests` | Bearer JWT | Create delete account request |
| DELETE | `/delete-account-requests/{id}` | Bearer JWT | Delete account request |
| GET | `/delete-account-requests/{id}` | Bearer JWT | Get delete account request by ID |
| PUT | `/delete-account-requests/{id}/status` | Bearer JWT | Update delete account request status |

### Finance & Accounts

Finance and accounts APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/finance/account-statement` | Bearer JWT | Get Account Statement |
| GET | `/finance/balance-sheet` | Bearer JWT | Get Balance Sheet |
| GET | `/finance/bank-accounts` | Bearer JWT | Get bank accounts |
| POST | `/finance/bank-accounts` | Bearer JWT | Create bank account |
| DELETE | `/finance/bank-accounts/{id}` | Bearer JWT | Delete bank account |
| PUT | `/finance/bank-accounts/{id}` | Bearer JWT | Update bank account |
| GET | `/finance/cash-flow` | Bearer JWT | Get Cash Flow |
| GET | `/finance/expenses` | Bearer JWT | Get expenses |
| POST | `/finance/expenses` | Bearer JWT | Create expense |
| DELETE | `/finance/expenses/{id}` | Bearer JWT | Delete expense |
| PUT | `/finance/expenses/{id}` | Bearer JWT | Update expense |
| GET | `/finance/income` | Bearer JWT | Get income records |
| POST | `/finance/income` | Bearer JWT | Create income |
| DELETE | `/finance/income/{id}` | Bearer JWT | Delete income |
| PUT | `/finance/income/{id}` | Bearer JWT | Update income |
| GET | `/finance/money-transfer` | Bearer JWT | Get money transfers |
| POST | `/finance/money-transfer` | Bearer JWT | Create money transfer |
| DELETE | `/finance/money-transfer/{id}` | Bearer JWT | Delete money transfer |
| PUT | `/finance/money-transfer/{id}` | Bearer JWT | Update money transfer |
| GET | `/finance/options` | Bearer JWT | Get finance form options |
| GET | `/finance/trial-balance` | Bearer JWT | Get Trial Balance |

### Health

Production liveness, readiness and protected operational health APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/health` | **Public** | Backward-compatible API liveness check |
| GET | `/health/live` | **Public** | Get service liveness status |
| GET | `/health/ready` | **Public** | Get service readiness status |
| GET | `/health/details` | Bearer JWT | Get detailed API, database, media and runtime health status |

### HRM

Human resource management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/hrm/attendance` | Bearer JWT | Get attendance records |
| POST | `/hrm/attendance` | Bearer JWT | Create attendance record |
| DELETE | `/hrm/attendance/{id}` | Bearer JWT | Delete attendance record |
| PUT | `/hrm/attendance/{id}` | Bearer JWT | Update attendance record |
| GET | `/hrm/departments` | Bearer JWT | Get departments |
| POST | `/hrm/departments` | Bearer JWT | Create department |
| DELETE | `/hrm/departments/{id}` | Bearer JWT | Delete department |
| PUT | `/hrm/departments/{id}` | Bearer JWT | Update department |
| GET | `/hrm/designations` | Bearer JWT | Get designations |
| POST | `/hrm/designations` | Bearer JWT | Create designation |
| DELETE | `/hrm/designations/{id}` | Bearer JWT | Delete designation |
| PUT | `/hrm/designations/{id}` | Bearer JWT | Update designation |
| GET | `/hrm/employees` | Bearer JWT | Get employees |
| POST | `/hrm/employees` | Bearer JWT | Create employee |
| DELETE | `/hrm/employees/{id}` | Bearer JWT | Delete employee |
| PUT | `/hrm/employees/{id}` | Bearer JWT | Update employee |
| GET | `/hrm/holidays` | Bearer JWT | Get holidays |
| POST | `/hrm/holidays` | Bearer JWT | Create holiday |
| DELETE | `/hrm/holidays/{id}` | Bearer JWT | Delete holiday |
| PUT | `/hrm/holidays/{id}` | Bearer JWT | Update holiday |
| GET | `/hrm/leaves` | Bearer JWT | Get leaves |
| POST | `/hrm/leaves` | Bearer JWT | Create leave |
| DELETE | `/hrm/leaves/{id}` | Bearer JWT | Delete leave |
| PUT | `/hrm/leaves/{id}` | Bearer JWT | Update leave |
| GET | `/hrm/options` | Bearer JWT | Get HRM options |
| GET | `/hrm/payroll` | Bearer JWT | Get payroll records |
| POST | `/hrm/payroll` | Bearer JWT | Create payroll record |
| DELETE | `/hrm/payroll/{id}` | Bearer JWT | Delete payroll record |
| PUT | `/hrm/payroll/{id}` | Bearer JWT | Update payroll record |
| GET | `/hrm/shifts` | Bearer JWT | Get shifts |
| POST | `/hrm/shifts` | Bearer JWT | Create shift |
| DELETE | `/hrm/shifts/{id}` | Bearer JWT | Delete shift |
| PUT | `/hrm/shifts/{id}` | Bearer JWT | Update shift |

### POS

Point of sale APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/pos/options` | Bearer JWT | Get POS options |
| POST | `/pos/orders` | Bearer JWT | Create POS order |
| GET | `/pos/products` | Bearer JWT | Get POS products |
| POST | `/pos/promotions/preview` | Bearer JWT | Validate and preview POS promotions |

### POS Scanner

Remote phone barcode and QR scanner APIs for POS cart

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| POST | `/pos/scan-sessions` | Bearer JWT | Create POS phone scanner session |
| DELETE | `/pos/scan-sessions/{sessionId}` | Bearer JWT | Close POS phone scanner session |
| GET | `/pos/scan-sessions/{sessionId}` | Bearer JWT | Get POS phone scanner session status |
| POST | `/pos/scan-sessions/{sessionId}/scans` | **Public** | Submit phone scanner result to POS session |

### Products

Product management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/products` | Bearer JWT | Get all products |
| POST | `/products` | Bearer JWT | Create product |
| DELETE | `/products/{id}` | Bearer JWT | Delete product |
| GET | `/products/{id}` | Bearer JWT | Get product by ID |
| PUT | `/products/{id}` | Bearer JWT | Update product |
| GET | `/products/barcode-qr/options` | Bearer JWT | Get barcode and QR print options |
| GET | `/products/barcode-qr/products` | Bearer JWT | Search products for barcode and QR print |
| GET | `/products/generate/item-code` | Bearer JWT | Generate product item code |
| GET | `/products/generate/sku` | Bearer JWT | Generate product SKU |
| POST | `/products/import` | Bearer JWT | Import products from Excel or CSV |
| POST | `/products/import/error-report` | Bearer JWT | Download product import error report |
| POST | `/products/import/preview` | Bearer JWT | Validate an Excel/CSV product import without saving |
| GET | `/products/import/template` | Bearer JWT | Download product import Excel template |
| GET | `/products/reports/expired` | Bearer JWT | Get expired products report |
| GET | `/products/reports/low-stock` | Bearer JWT | Get low stock products report |

### Profile

Logged-in user profile APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/profile` | Bearer JWT | Get logged-in profile |
| PUT | `/profile` | Bearer JWT | Update logged-in profile |
| PUT | `/profile/password` | Bearer JWT | Change profile password |

### Promo

Coupon, gift card and discount APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/promo/coupons` | Bearer JWT | Get coupons |
| POST | `/promo/coupons` | Bearer JWT | Create coupon |
| DELETE | `/promo/coupons/{id}` | Bearer JWT | Delete coupon |
| PUT | `/promo/coupons/{id}` | Bearer JWT | Update coupon |
| GET | `/promo/discounts` | Bearer JWT | Get discounts |
| POST | `/promo/discounts` | Bearer JWT | Create discount |
| DELETE | `/promo/discounts/{id}` | Bearer JWT | Delete discount |
| PUT | `/promo/discounts/{id}` | Bearer JWT | Update discount |
| GET | `/promo/gift-cards` | Bearer JWT | Get gift cards |
| POST | `/promo/gift-cards` | Bearer JWT | Create gift card |
| DELETE | `/promo/gift-cards/{id}` | Bearer JWT | Delete gift card |
| PUT | `/promo/gift-cards/{id}` | Bearer JWT | Update gift card |

### Purchases

Purchase management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/purchases` | Bearer JWT | Get company-scoped purchases |
| POST | `/purchases` | Bearer JWT | Create a validated company-scoped purchase |
| DELETE | `/purchases/{id}` | Bearer JWT | Delete a non-received company-scoped purchase |
| PUT | `/purchases/{id}` | Bearer JWT | Update a company-scoped purchase safely |
| GET | `/purchases/options` | Bearer JWT | Get purchase options |
| GET | `/purchases/orders` | Bearer JWT | Get company-scoped purchase orders |
| POST | `/purchases/orders` | Bearer JWT | Create a company-scoped purchase order |
| DELETE | `/purchases/orders/{id}` | Bearer JWT | Delete purchase order |
| PUT | `/purchases/orders/{id}` | Bearer JWT | Update a company-scoped purchase order |
| GET | `/purchases/returns` | Bearer JWT | Get company-scoped purchase returns |
| POST | `/purchases/returns` | Bearer JWT | Create a validated company-scoped purchase return |
| DELETE | `/purchases/returns/{id}` | Bearer JWT | Delete purchase return |
| PUT | `/purchases/returns/{id}` | Bearer JWT | Update a validated company-scoped purchase return |

### Reports

Reporting APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/reports/{reportKey}/export` | Bearer JWT (`reports.export`) | Export a filtered report as PDF, XLSX or CSV |
| GET | `/reports/annual` | Bearer JWT | Get annual report |
| GET | `/reports/customers` | Bearer JWT | Get customer report |
| GET | `/reports/expenses` | Bearer JWT | Get expense report |
| GET | `/reports/incomes` | Bearer JWT | Get income report |
| GET | `/reports/inventory` | Bearer JWT | Get inventory report |
| GET | `/reports/invoices` | Bearer JWT | Get invoice report |
| GET | `/reports/options` | Bearer JWT | Get report options |
| GET | `/reports/products` | Bearer JWT | Get product report |
| GET | `/reports/profit-loss` | Bearer JWT | Get profit loss report |
| GET | `/reports/purchases` | Bearer JWT | Get purchase report |
| GET | `/reports/sales` | Bearer JWT | Get sales report |
| GET | `/reports/suppliers` | Bearer JWT | Get supplier report |
| GET | `/reports/taxes` | Bearer JWT | Get tax report |

### Roles & Permissions

Role and permission management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/roles` | Bearer JWT | List roles with permissions |
| POST | `/roles` | Bearer JWT | Create role and assign permissions |
| DELETE | `/roles/{id}` | Bearer JWT | Delete role |
| GET | `/roles/{id}` | Bearer JWT | Get role by ID |
| PUT | `/roles/{id}` | Bearer JWT | Update role and role permissions |
| POST | `/roles/{id}/clone` | Bearer JWT | Clone a role with all assigned permissions |
| GET | `/roles/permissions` | Bearer JWT | List all available permissions grouped by module |

### Sales

Sales management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/sales/{id}` | Bearer JWT | Get /sales/:id |
| PATCH | `/sales/{id}/status` | Bearer JWT | Update sale status |
| GET | `/sales/dashboard` | Bearer JWT | Get sales dashboard |
| GET | `/sales/invoices` | Bearer JWT | Get invoices |
| GET | `/sales/online-orders` | Bearer JWT | Get online orders |
| GET | `/sales/pos-orders` | Bearer JWT | Get POS orders |
| GET | `/sales/pos/multi-payment-support` | Bearer JWT | Get POS multi-payment support data |
| GET | `/sales/pos/return-exchange` | Bearer JWT | Get POS return exchange data |
| GET | `/sales/pos/split-hold-bills` | Bearer JWT | Get POS split and hold bills |
| GET | `/sales/quotations` | Bearer JWT | Get quotations |
| GET | `/sales/returns` | Bearer JWT | Get sales returns |

### Settings

Application settings APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/settings` | Bearer JWT | Get all settings |
| DELETE | `/settings/{section}/{page}` | Bearer JWT | Reset settings page |
| GET | `/settings/{section}/{page}` | Bearer JWT | Get settings page |
| PUT | `/settings/{section}/{page}` | Bearer JWT | Update settings page |

### Stock

Stock management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/stock/adjustments` | Bearer JWT | List stock adjustment history |
| POST | `/stock/adjustments` | Bearer JWT | Create a transactional stock adjustment |
| DELETE | `/stock/adjustments/{id}` | Bearer JWT | Reverse and delete a stock adjustment |
| PUT | `/stock/adjustments/{id}` | Bearer JWT | Safely edit a stock adjustment |
| GET | `/stock/adjustments/options` | Bearer JWT | Get company-scoped stock adjustment options |
| GET | `/stock/batches` | Bearer JWT | List product stock batches |
| POST | `/stock/batches` | Bearer JWT | Create or increment a stock batch |
| DELETE | `/stock/batches/{id}` | Bearer JWT | Archive a stock batch |
| PUT | `/stock/batches/{id}` | Bearer JWT | Update a stock batch |
| GET | `/stock/batches/expiring` | Bearer JWT | List batches expiring within a date window |
| GET | `/stock/manage` | Bearer JWT | Get manage stock list |
| POST | `/stock/manage` | Bearer JWT | Create a product from Manage Stock |
| DELETE | `/stock/manage/{id}` | Bearer JWT | Delete a product from Manage Stock |
| PUT | `/stock/manage/{id}` | Bearer JWT | Update a product from Manage Stock |
| GET | `/stock/transfers` | Bearer JWT | Get stock transfers |
| POST | `/stock/transfers` | Bearer JWT | Create stock transfer |
| DELETE | `/stock/transfers/{id}` | Bearer JWT | Delete stock transfer |
| PUT | `/stock/transfers/{id}` | Bearer JWT | Update stock transfer |
| GET | `/stock/valuation` | Bearer JWT | Get stock valuation |
| POST | `/stock/valuation` | Bearer JWT | Create a product from Stock Valuation |
| DELETE | `/stock/valuation/{id}` | Bearer JWT | Delete a product from Stock Valuation |
| PUT | `/stock/valuation/{id}` | Bearer JWT | Update a product from Stock Valuation |

### Stock Alert Settings

Stock alert settings APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/stock-alert-settings` | Bearer JWT | Get stock alert settings |
| PUT | `/stock-alert-settings/{id}` | Bearer JWT | Update stock alert setting |
| POST | `/stock-alert-settings/generate-notifications` | Bearer JWT | Generate low-stock and expiry notifications |

### Stores

Store management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/stores` | Bearer JWT | Get all stores |
| POST | `/stores` | Bearer JWT | Create store |
| DELETE | `/stores/{id}` | Bearer JWT | Delete store |
| GET | `/stores/{id}` | Bearer JWT | Get store by ID |
| PUT | `/stores/{id}` | Bearer JWT | Update store |

### Sub Categories

Sub category management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/sub-categories` | Bearer JWT | Get all sub categories |
| POST | `/sub-categories` | Bearer JWT | Create sub category |
| DELETE | `/sub-categories/{id}` | Bearer JWT | Delete sub category |
| GET | `/sub-categories/{id}` | Bearer JWT | Get sub category by ID |
| PUT | `/sub-categories/{id}` | Bearer JWT | Update sub category |

### Super Admin

Super admin SaaS, company, package, domain, transaction, system overview and activity log APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/super-admin/activity-log` | Bearer JWT | Get super admin activity log |
| DELETE | `/super-admin/activity-log/{id}` | Bearer JWT | Delete super admin activity log entry |
| GET | `/super-admin/companies` | Bearer JWT | Get company list for super admin |
| POST | `/super-admin/companies` | Bearer JWT | Create company |
| DELETE | `/super-admin/companies/{id}` | Bearer JWT | Delete company |
| GET | `/super-admin/companies/{id}` | Bearer JWT | Get company by ID |
| PUT | `/super-admin/companies/{id}` | Bearer JWT | Update company |
| GET | `/super-admin/dashboard` | Bearer JWT | Get super admin dashboard |
| GET | `/super-admin/domains` | Bearer JWT | Get domain list |
| POST | `/super-admin/domains` | Bearer JWT | Create domain |
| DELETE | `/super-admin/domains/{id}` | Bearer JWT | Delete domain |
| GET | `/super-admin/domains/{id}` | Bearer JWT | Get domain by ID |
| PUT | `/super-admin/domains/{id}` | Bearer JWT | Update domain |
| GET | `/super-admin/overview` | Bearer JWT | Get super admin system overview |
| GET | `/super-admin/packages` | Bearer JWT | Get package list |
| POST | `/super-admin/packages` | Bearer JWT | Create package |
| DELETE | `/super-admin/packages/{id}` | Bearer JWT | Delete package |
| GET | `/super-admin/packages/{id}` | Bearer JWT | Get package by ID |
| PUT | `/super-admin/packages/{id}` | Bearer JWT | Update package |
| GET | `/super-admin/subscriptions` | Bearer JWT | Get subscriptions dashboard data |
| GET | `/super-admin/transactions` | Bearer JWT | Get purchase transaction list |
| POST | `/super-admin/transactions` | Bearer JWT | Create purchase transaction |
| DELETE | `/super-admin/transactions/{id}` | Bearer JWT | Delete purchase transaction |
| GET | `/super-admin/transactions/{id}` | Bearer JWT | Get purchase transaction by ID |
| PUT | `/super-admin/transactions/{id}` | Bearer JWT | Update purchase transaction |

### Suppliers

Supplier management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/suppliers` | Bearer JWT | Get all suppliers |
| POST | `/suppliers` | Bearer JWT | Create supplier |
| DELETE | `/suppliers/{id}` | Bearer JWT | Delete supplier |
| GET | `/suppliers/{id}` | Bearer JWT | Get supplier by ID |
| PUT | `/suppliers/{id}` | Bearer JWT | Update supplier |

### Topbar Messages

Header message APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/topbar/message-recipients` | Bearer JWT | Search company users who can receive messages |
| GET | `/topbar/messages` | Bearer JWT | List topbar messages |
| POST | `/topbar/messages` | Bearer JWT | Create topbar message |
| DELETE | `/topbar/messages/{id}` | Bearer JWT | Delete message |
| PUT | `/topbar/messages/{id}/read` | Bearer JWT | Mark message as read |

### Topbar Notifications

Header notification APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/topbar/notifications` | Bearer JWT | List topbar notifications |
| POST | `/topbar/notifications` | Bearer JWT | Create topbar notification |
| DELETE | `/topbar/notifications/{id}` | Bearer JWT | Delete notification |
| PUT | `/topbar/notifications/{id}/read` | Bearer JWT | Mark notification as read |
| PUT | `/topbar/notifications/read-all` | Bearer JWT | Mark all notifications as read |

### Units

Unit management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/units` | Bearer JWT | Get all units |
| POST | `/units` | Bearer JWT | Create unit |
| DELETE | `/units/{id}` | Bearer JWT | Delete unit |
| GET | `/units/{id}` | Bearer JWT | Get unit by ID |
| PUT | `/units/{id}` | Bearer JWT | Update unit |

### Users

User management and role assignment APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/users` | Bearer JWT | List users |
| POST | `/users` | Bearer JWT | Create user |
| DELETE | `/users/{id}` | Bearer JWT | Delete or deactivate user |
| GET | `/users/{id}` | Bearer JWT | Get user by ID |
| PUT | `/users/{id}` | Bearer JWT | Update user and assign role/status |

### Warehouses

Warehouse management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/warehouses` | Bearer JWT | Get all warehouses |
| POST | `/warehouses` | Bearer JWT | Create warehouse |
| DELETE | `/warehouses/{id}` | Bearer JWT | Delete warehouse |
| GET | `/warehouses/{id}` | Bearer JWT | Get warehouse by ID |
| PUT | `/warehouses/{id}` | Bearer JWT | Update warehouse |

### Warranties

Warranty management APIs

| Method | Endpoint | Access | Summary |
|---|---|---|---|
| GET | `/warranties` | Bearer JWT | Get all warranties |
| POST | `/warranties` | Bearer JWT | Create warranty |
| DELETE | `/warranties/{id}` | Bearer JWT | Delete warranty |
| GET | `/warranties/{id}` | Bearer JWT | Get warranty by ID |
| PUT | `/warranties/{id}` | Bearer JWT | Update warranty |

## Source files

- OpenAPI paths and schemas: `backend/src/docs/api.docs.js`
- Swagger configuration: `backend/src/config/swagger.js`
- Route/documentation coverage test: `backend/tests/critical/api-docs-route-coverage.test.js`
