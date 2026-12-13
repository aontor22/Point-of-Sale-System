# Zensoft POS Backend API Documentation

Generated from the checked project source and the runtime OpenAPI definition.

## Audit status

- OpenAPI version: 3.0.3
- Backend API version: 1.0.0
- Documented route paths: 317
- Documented HTTP operations: 443
- Tags/modules: 37
- Catalog permissions: 395
- Last synchronization: 2026-12-08
- Route coverage: every business API operation mounted through `backend/src/routes/index.js` is documented.
- Swagger UI: `/api/docs`
- OpenAPI JSON: `/api/docs.json`

## Servers

- Render Production Server: `https://point-of-sale-system-edrw.onrender.com/api`
- Local Development Server: `http://localhost:5000/api`

## Authentication

Browser clients authenticate with the server-issued HttpOnly cookie (default `zensoft_pos_token`, configurable via `AUTH_COOKIE_NAME`). Trusted API clients may use `Authorization: Bearer <JWT>` as a fallback. Cookie-authenticated mutations also require a trusted Origin. Public routes do not require JWT; remote scanner submission instead requires a valid paired session token in the request body.

The endpoint index shows **route-level** middleware gates, not a complete authorization decision. `AND` means all listed grants; each parenthesized `OR` group requires at least one. Conditional gates apply only to the specified request mode. Existing wildcard matching, explicit platform identity, tenant scope, entitlement, controller-level authorization and business-state checks remain authoritative. A dash means no explicit route permission middleware, not unrestricted access. Swagger UI and JSON are available outside production and in production only when `ENABLE_API_DOCS` is enabled.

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

`GET /health/live` is a public process liveness probe. `GET /health/ready` is the deployment readiness probe and returns `503` when the database is unavailable or when Cloudinary is required but not configured. `GET /health/details` requires `settings.health.view`. Health responses disable caching and never return secret values.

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

## Tenant context and personal communication

Authenticated business routes in billers, brands, categories, customers, finance, HRM, ledgers, manufacturing, POS, products, promotions, purchases, reports, sales, stock, stock alerts, stores, subcategories, suppliers, units, warehouses and warranties require an existing company context for every method. Stateless product item-code and import-template reads remain exceptions. The POS scanner token route retains its existing separate authorization. The platform-specific routes, and platform user/role/catalog and audit/communication scopes, remain separate. A body or query companyId cannot satisfy the company-context requirement. Existing permission checks still apply after authentication.

Topbar messages and personal notifications use the current company/platform identity. Shared notices remain read-only at the shared-record level; the current user may dismiss them privately within the current scope. Personal unread counts exclude shared notices. Unknown explicitly addressed message recipients return 404; omitted recipient means a self-note. Audit history category/action summaries use the same selected company scope as the log list. Audit history, pruning and configuration use independent grants; messaging and optional notifications now require explicit grants.

## RBAC architecture and permission reference

**Historical acceptance baseline (12 December 2026):** backend `beb63bb`, frontend `54e28ca`; prior docs release `8b6d0a8` / `ea35ccf`. The selected acceptance phase is closed. The prior acceptance covered 354 assignable keys; the notification release defined 387 keys. This release defines 395 keys, 443 operations, eleven opt-in role presets and 79 migrations in source.

### How authorization works

1. Platform identity and tenant identity are distinct. Company context is derived from the authenticated identity; a request body or query cannot establish it.
2. A permitted administrator creates a custom role, optionally starting from a preset, and assigns explicit permission keys. Presets are not automatically assigned and are not platform identities.
3. Authentication and session validity are checked on the server. Role changes and account-status changes invalidate affected sessions as applicable.
4. Frontend route, sidebar and action guards reflect permission requirements, but backend middleware and controller/service checks remain authoritative. Business-state, entitlement, ownership and tenant checks can still deny a request even when its route grant is present.
5. The endpoint index below specifies exact route-level AND/OR and conditional gates. Not every action exists in every module; an available catalog key does not necessarily correspond to an implemented endpoint. Existing wildcard and legacy fallback semantics remain subject to server policy.

### Important policies

- Role creation, updating, cloning, deletion and assignment are independently authorized. Delegation cannot grant authority beyond the actor's allowed scope; protected or assigned roles retain their existing safeguards.
- Account activation and deactivation are independent. Cross-tenant assignment and access are rejected under the tested policy.
- Audit history requires `auditLogs.view`; single-record deletion requires `auditLogs.delete`; pruning requires `auditLogs.prune`. Audit settings use `settings.audit.view` and `settings.audit.update`. `auditLogs.export` is a deprecated compatibility key: no export endpoint exists. Existing grants are preserved, new grants are rejected, and clones omit it explicitly.
- Notifications require explicit master, category and relevant business grants plus independent actions. Messaging requires explicit master/action grants. Shared notices remain immutable; eligible users may dismiss privately. Private trusted account-security notices are read-only and independent of optional access. Unclassified legacy notices are retained and restricted to protected owner/platform review.
- The additive migrations preserve previously effective permissions where applicable. Legacy settings fallback and separate platform routes remain intentional policies. The legacy guard `settings.manage` is not an additional assignable catalog key.

### Verified acceptance evidence

| Check | Result / scope |
|---|---|
| Route access synchronization | 443/443 documented operations |
| Static permission predicate matrix | 192,753 comparisons per branch (385,506 total); not HTTP transaction tests |
| Missing-company runtime checks | 340/340 selected JWT operations returned expected 403 in prior release |
| Role actions and session tests | 58 requests across six selected scenarios passed |
| Browser presets | 8/8 exact persisted grant sets; 72 selected API read probes passed |
| Isolated performance | 280 read requests, zero errors; p95 56.5 / 158.4 / 309 ms at concurrency 1 / 4 / 8 |
| Production deployment | PR #200 backend and #201 main; release health and operator-confirmed Vercel SHA passed; final scoped acceptance exit 0 |

These results are historical evidence for the released implementation, not new certification of all possible actions. Exhaustive valid-state permutations, physical fingerprint hardware, live external integrations, production-scale capacity and Context7 are not certified. Five moderate dependency advisories remained deferred at the last audit. Notification release QA is recorded separately; historical acceptance is not reused as new notification certification.

### Opt-in employee role presets

Exact starting grant sets from `frontend/src/pages/userManagement/rolePresets.js`. An authorized administrator must explicitly save and assign a role; these presets may be customized.

| Preset | Keys |
|---|---:|
| Manager | 53 |
| Cashier | 17 |
| Inventory Manager | 44 |
| HR Manager | 35 |
| Accountant | 48 |
| Purchase Manager | 30 |
| General Employee | 14 |
| Auditor | 25 |
| Store Operations Manager | 17 |
| Sales Representative | 6 |
| Warehouse Staff | 14 |

**Manager:** `attendanceSelf.punch`, `attendanceSelf.register`, `customers.view`, `dashboard.view`, `messages.read`, `messages.send-self`, `messages.view`, `notifications.announcements.view`, `notifications.delete`, `notifications.dismiss`, `notifications.expiry.view`, `notifications.general.view`, `notifications.low-stock.view`, `notifications.purchase-returns.view`, `notifications.purchase.view`, `notifications.read`, `notifications.read-all`, `notifications.sales-returns.view`, `notifications.sales.view`, `notifications.send-self`, `notifications.stock-adjustment.view`, `notifications.stock-transfer.view`, `notifications.suppliers.view`, `notifications.view`, `products.expired.view`, `products.low-stock.view`, `products.view`, `profile.update`, `purchases.landed-cost.view`, `purchases.orders.view`, `purchases.returns.view`, `purchases.view`, `reports.annual.view`, `reports.customers.view`, `reports.expenses.view`, `reports.incomes.view`, `reports.inventory.view`, `reports.invoices.view`, `reports.products.view`, `reports.profit-loss.view`, `reports.purchases.view`, `reports.sales.view`, `reports.suppliers.view`, `reports.taxes.view`, `sales.view`, `stock.adjustments.view`, `stock.alerts.view`, `stock.batches.view`, `stock.count.view`, `stock.manage.view`, `stock.transfers.view`, `stock.valuation.view`, `suppliers.view`

**Cashier:** `attendanceSelf.punch`, `attendanceSelf.register`, `messages.read`, `messages.send-self`, `messages.view`, `notifications.announcements.view`, `notifications.delete`, `notifications.dismiss`, `notifications.general.view`, `notifications.pos.view`, `notifications.read`, `notifications.read-all`, `notifications.send-self`, `notifications.view`, `pos.create`, `pos.view`, `profile.update`

**Inventory Manager:** `attendanceSelf.punch`, `attendanceSelf.register`, `brands.view`, `categories.view`, `manufacturing.bom.view`, `manufacturing.order.view`, `messages.read`, `messages.send-self`, `messages.view`, `notifications.announcements.view`, `notifications.delete`, `notifications.dismiss`, `notifications.expiry.view`, `notifications.general.view`, `notifications.low-stock.view`, `notifications.read`, `notifications.read-all`, `notifications.send-self`, `notifications.stock-adjustment.view`, `notifications.stock-transfer.view`, `notifications.view`, `products.create`, `products.expired.view`, `products.low-stock.view`, `products.update`, `products.view`, `profile.update`, `stock.adjustments.create`, `stock.adjustments.view`, `stock.alerts.view`, `stock.batches.create`, `stock.batches.view`, `stock.count.create`, `stock.count.record`, `stock.count.submit`, `stock.count.view`, `stock.manage.view`, `stock.transfers.create`, `stock.transfers.view`, `stock.valuation.view`, `stores.view`, `units.view`, `warehouses.view`, `warranties.view`

**HR Manager:** `attendanceSelf.punch`, `attendanceSelf.register`, `hrm.attendance.create`, `hrm.attendance.update`, `hrm.attendance.view`, `hrm.departments.view`, `hrm.designations.view`, `hrm.employees.create`, `hrm.employees.update`, `hrm.employees.view`, `hrm.holidays.view`, `hrm.leaves.create`, `hrm.leaves.update`, `hrm.leaves.view`, `hrm.payroll.create`, `hrm.payroll.update`, `hrm.payroll.view`, `hrm.shifts.view`, `messages.read`, `messages.send-self`, `messages.view`, `notifications.announcements.view`, `notifications.attendance.view`, `notifications.delete`, `notifications.dismiss`, `notifications.employees.view`, `notifications.general.view`, `notifications.leaves.view`, `notifications.overtime.view`, `notifications.payroll.view`, `notifications.read`, `notifications.read-all`, `notifications.send-self`, `notifications.view`, `profile.update`

**Accountant:** `attendanceSelf.punch`, `attendanceSelf.register`, `finance.account-statement.view`, `finance.accounts.view`, `finance.balance-sheet.view`, `finance.bank-reconciliations.create`, `finance.bank-reconciliations.match`, `finance.bank-reconciliations.view`, `finance.bank-transactions.view`, `finance.bank.view`, `finance.budgets.create`, `finance.budgets.view`, `finance.cash-flow.view`, `finance.cash-registers.view`, `finance.cash-sessions.view`, `finance.daily-closings.view`, `finance.expenses.create`, `finance.expenses.view`, `finance.fiscal-periods.view`, `finance.fixed-assets.create`, `finance.fixed-assets.view`, `finance.income.create`, `finance.income.view`, `finance.journal-entries.create`, `finance.journal-entries.view`, `finance.payroll-accounting.view`, `finance.profit-loss.view`, `finance.tax-adjustments.create`, `finance.tax-codes.view`, `finance.tax-summary.view`, `finance.transfer.view`, `finance.trial-balance.view`, `ledgers.customer.view`, `ledgers.supplier.view`, `messages.read`, `messages.send-self`, `messages.view`, `notifications.accounting.view`, `notifications.announcements.view`, `notifications.bank-transfer.view`, `notifications.delete`, `notifications.dismiss`, `notifications.general.view`, `notifications.read`, `notifications.read-all`, `notifications.send-self`, `notifications.view`, `profile.update`

**Purchase Manager:** `attendanceSelf.punch`, `attendanceSelf.register`, `messages.read`, `messages.send-self`, `messages.view`, `notifications.announcements.view`, `notifications.delete`, `notifications.dismiss`, `notifications.general.view`, `notifications.purchase-returns.view`, `notifications.purchase.view`, `notifications.read`, `notifications.read-all`, `notifications.send-self`, `notifications.suppliers.view`, `notifications.view`, `products.view`, `profile.update`, `purchases.create`, `purchases.landed-cost.manage`, `purchases.landed-cost.view`, `purchases.orders.create`, `purchases.orders.update`, `purchases.orders.view`, `purchases.returns.create`, `purchases.returns.update`, `purchases.returns.view`, `purchases.update`, `purchases.view`, `suppliers.view`

**General Employee:** `attendanceSelf.punch`, `attendanceSelf.register`, `messages.read`, `messages.send-self`, `messages.view`, `notifications.announcements.view`, `notifications.delete`, `notifications.dismiss`, `notifications.general.view`, `notifications.read`, `notifications.read-all`, `notifications.send-self`, `notifications.view`, `profile.update`

**Auditor:** `auditLogs.view`, `finance.account-statement.view`, `finance.balance-sheet.view`, `finance.cash-flow.view`, `finance.fiscal-periods.view`, `finance.journal-entries.view`, `finance.profit-loss.view`, `finance.trial-balance.view`, `messages.view`, `notifications.announcements.view`, `notifications.audit.view`, `notifications.general.view`, `notifications.view`, `reports.annual.view`, `reports.customers.view`, `reports.expenses.view`, `reports.incomes.view`, `reports.inventory.view`, `reports.invoices.view`, `reports.products.view`, `reports.profit-loss.view`, `reports.purchases.view`, `reports.sales.view`, `reports.suppliers.view`, `reports.taxes.view`

**Store Operations Manager:** `attendanceSelf.punch`, `attendanceSelf.register`, `customers.view`, `dashboard.view`, `products.expired.view`, `products.low-stock.view`, `products.view`, `profile.update`, `purchases.orders.view`, `purchases.view`, `sales.view`, `stock.alerts.view`, `stock.count.view`, `stock.manage.view`, `stock.transfers.view`, `stores.view`, `warehouses.view`

**Sales Representative:** `attendanceSelf.punch`, `attendanceSelf.register`, `customers.view`, `products.view`, `profile.update`, `sales.view`

**Warehouse Staff:** `attendanceSelf.punch`, `attendanceSelf.register`, `products.view`, `profile.update`, `stock.batches.view`, `stock.count.create`, `stock.count.record`, `stock.count.submit`, `stock.count.view`, `stock.manage.view`, `stock.transfers.create`, `stock.transfers.view`, `stores.view`, `warehouses.view`

The three additional presets are company-scoped, not branch or warehouse row restricted. Future Auditor presets contain view grants only; existing roles are unchanged. See [RBAC coverage report](RBAC_COVERAGE_REPORT.md).

### Optional personal capabilities

Messages are optional and require explicit master/action grants. Recipients must be active, eligible and in the current scope. Delete retains the existing bilateral deletion behavior; grant it deliberately. Profile editing and attendance registration/punch require separate explicit grants. Own account read/password change and own attendance status/revoke remain self-service. Shared company currency changes require settings.financial.update; ordinary local currency display remains available. Platform identity remains non-delegable.

Existing role holders retain explicit profile and attendance grants; custom roles do not automatically receive messaging grants. Protected company admin/owner roles receive messaging grants. A role shared with the owner receives the same grants. Old messages are not deleted. All old sessions are invalidated once.

### Complete assignable permission catalog (395 keys)

The following is the source catalog, grouped by canonical module. Descriptions are catalog labels, not guarantees of endpoint availability; consult the endpoint index for actual route gates.

| Module | Count |
|---|---:|
| `attendanceSelf` | 2 |
| `auditLogs` | 4 |
| `billers` | 4 |
| `brands` | 4 |
| `categories` | 4 |
| `customers` | 4 |
| `dashboard` | 1 |
| `finance` | 79 |
| `hrm` | 43 |
| `ledgers` | 10 |
| `manufacturing` | 18 |
| `messages` | 5 |
| `notifications` | 33 |
| `pos` | 3 |
| `products` | 10 |
| `profile` | 1 |
| `promo` | 16 |
| `purchases` | 16 |
| `reports` | 26 |
| `roles` | 7 |
| `sales` | 6 |
| `settings` | 29 |
| `stock` | 34 |
| `stores` | 4 |
| `subCategories` | 4 |
| `superadmin` | 2 |
| `suppliers` | 4 |
| `units` | 4 |
| `users` | 10 |
| `warehouses` | 4 |
| `warranties` | 4 |

#### auditLogs (4)

| Permission key | Description |
|---|---|
| `auditLogs.delete` | Delete audit logs |
| `auditLogs.export` | Deprecated — no export endpoint; existing grants preserved |
| `auditLogs.prune` | Prune audit logs by retention age |
| `auditLogs.view` | View audit logs |

#### billers (4)

| Permission key | Description |
|---|---|
| `billers.create` | Create billers |
| `billers.delete` | Delete billers |
| `billers.update` | Update billers |
| `billers.view` | View billers |

#### brands (4)

| Permission key | Description |
|---|---|
| `brands.create` | Create brands |
| `brands.delete` | Delete brands |
| `brands.update` | Update brands |
| `brands.view` | View brands |

#### categories (4)

| Permission key | Description |
|---|---|
| `categories.create` | Create categories |
| `categories.delete` | Delete categories |
| `categories.update` | Update categories |
| `categories.view` | View categories |

#### customers (4)

| Permission key | Description |
|---|---|
| `customers.create` | Create customers |
| `customers.delete` | Delete customers |
| `customers.update` | Update customers |
| `customers.view` | View customers |

#### dashboard (1)

| Permission key | Description |
|---|---|
| `dashboard.view` | View dashboards |

#### finance (79)

| Permission key | Description |
|---|---|
| `finance.account-statement.export` | Export account statement and general ledger |
| `finance.account-statement.view` | View account statement and general ledger |
| `finance.accounting.sync` | Synchronize accounting postings |
| `finance.accounts.create` | Create chart accounts |
| `finance.accounts.update` | Update chart accounts |
| `finance.accounts.view` | View chart of accounts |
| `finance.balance-sheet.export` | Export balance sheet |
| `finance.balance-sheet.view` | View balance sheet |
| `finance.bank-reconciliations.auto-match` | Auto-match reconciliation lines |
| `finance.bank-reconciliations.complete` | Complete bank reconciliations |
| `finance.bank-reconciliations.create` | Create bank reconciliations |
| `finance.bank-reconciliations.match` | Match reconciliation lines |
| `finance.bank-reconciliations.view` | View bank reconciliations |
| `finance.bank-transactions.view` | View bank activity |
| `finance.bank.create` | Create bank accounts |
| `finance.bank.delete` | Delete bank accounts |
| `finance.bank.export` | Export bank accounts |
| `finance.bank.manage` | Manage bank accounts |
| `finance.bank.update` | Update bank accounts |
| `finance.bank.view` | View bank accounts |
| `finance.budgets.approve` | Approve budgets |
| `finance.budgets.create` | Create budgets |
| `finance.budgets.update` | Update budgets |
| `finance.budgets.view` | View budgets and budget variance |
| `finance.cash-flow.export` | Export cash flow |
| `finance.cash-flow.view` | View cash flow |
| `finance.cash-registers.create` | Create cash registers |
| `finance.cash-registers.update` | Update cash registers |
| `finance.cash-registers.view` | View cash registers |
| `finance.cash-sessions.close` | Close cash sessions |
| `finance.cash-sessions.movement` | Record cash movements |
| `finance.cash-sessions.open` | Open cash sessions |
| `finance.cash-sessions.view` | View cash sessions |
| `finance.create` | Create finance records |
| `finance.daily-closings.view` | View daily closings |
| `finance.delete` | Delete finance records |
| `finance.expenses.create` | Create expense records |
| `finance.expenses.delete` | Delete expense records |
| `finance.expenses.export` | Export expense records |
| `finance.expenses.update` | Update expense records |
| `finance.expenses.view` | View expense records |
| `finance.fiscal-periods.close` | Close fiscal periods |
| `finance.fiscal-periods.create` | Create fiscal periods |
| `finance.fiscal-periods.lock` | Lock fiscal periods |
| `finance.fiscal-periods.reopen` | Reopen fiscal periods |
| `finance.fiscal-periods.view` | View fiscal periods |
| `finance.fixed-assets.create` | Create fixed assets |
| `finance.fixed-assets.depreciate` | Post asset depreciation |
| `finance.fixed-assets.dispose` | Dispose of fixed assets |
| `finance.fixed-assets.view` | View fixed assets |
| `finance.income.create` | Create income records |
| `finance.income.delete` | Delete income records |
| `finance.income.export` | Export income records |
| `finance.income.update` | Update income records |
| `finance.income.view` | View income records |
| `finance.journal-entries.create` | Create draft journals |
| `finance.journal-entries.post` | Post draft journals |
| `finance.journal-entries.view` | View journal entries |
| `finance.journal-entries.void` | Void journal entries |
| `finance.payroll-accounting.accrue` | Accrue payroll |
| `finance.payroll-accounting.pay` | Pay payroll |
| `finance.payroll-accounting.view` | View payroll accounting |
| `finance.profit-loss.view` | View journal-backed profit and loss |
| `finance.tax-accounting.sync` | Synchronize tax accounting |
| `finance.tax-adjustments.create` | Create tax adjustments |
| `finance.tax-codes.create` | Create tax codes |
| `finance.tax-codes.update` | Update tax codes |
| `finance.tax-codes.view` | View tax codes |
| `finance.tax-summary.view` | View tax summary |
| `finance.transfer.create` | Create money transfers |
| `finance.transfer.delete` | Delete money transfers |
| `finance.transfer.export` | Export money transfers |
| `finance.transfer.manage` | Manage money transfers |
| `finance.transfer.update` | Update money transfers |
| `finance.transfer.view` | View money transfers |
| `finance.trial-balance.export` | Export trial balance |
| `finance.trial-balance.view` | View trial balance |
| `finance.update` | Update finance records |
| `finance.view` | View finance module |

#### hrm (43)

| Permission key | Description |
|---|---|
| `hrm.attendance.create` | Create HRM attendance |
| `hrm.attendance.delete` | Delete HRM attendance |
| `hrm.attendance.manage` | Manage attendance |
| `hrm.attendance.update` | Update HRM attendance |
| `hrm.attendance.view` | View HRM attendance |
| `hrm.create` | Create HRM records |
| `hrm.delete` | Delete HRM records |
| `hrm.departments.create` | Create HRM departments |
| `hrm.departments.delete` | Delete HRM departments |
| `hrm.departments.update` | Update HRM departments |
| `hrm.departments.view` | View HRM departments |
| `hrm.designations.create` | Create HRM designations |
| `hrm.designations.delete` | Delete HRM designations |
| `hrm.designations.update` | Update HRM designations |
| `hrm.designations.view` | View HRM designations |
| `hrm.employees.create` | Create HRM employees |
| `hrm.employees.delete` | Delete HRM employees |
| `hrm.employees.update` | Update HRM employees |
| `hrm.employees.view` | View HRM employees |
| `hrm.holidays.create` | Create HRM holidays |
| `hrm.holidays.delete` | Delete HRM holidays |
| `hrm.holidays.update` | Update HRM holidays |
| `hrm.holidays.view` | View HRM holidays |
| `hrm.leaves.create` | Create HRM leaves |
| `hrm.leaves.delete` | Delete HRM leaves |
| `hrm.leaves.update` | Update HRM leaves |
| `hrm.leaves.view` | View HRM leaves |
| `hrm.overtime.apply` | Quote and apply payroll overtime |
| `hrm.overtime.correction.apply` | Apply approved overtime correction |
| `hrm.overtime.correction.request` | Request overtime correction |
| `hrm.overtime.correction.review` | Review overtime correction |
| `hrm.overtime.decide` | Decide attendance overtime |
| `hrm.payroll.create` | Create HRM payroll |
| `hrm.payroll.delete` | Delete HRM payroll |
| `hrm.payroll.manage` | Manage payroll |
| `hrm.payroll.update` | Update HRM payroll |
| `hrm.payroll.view` | View payroll |
| `hrm.shifts.create` | Create HRM shifts |
| `hrm.shifts.delete` | Delete HRM shifts |
| `hrm.shifts.update` | Update HRM shifts |
| `hrm.shifts.view` | View HRM shifts |
| `hrm.update` | Update HRM records |
| `hrm.view` | View HRM module |

#### ledgers (10)

| Permission key | Description |
|---|---|
| `ledgers.customer.adjust` | Adjust customer balance |
| `ledgers.customer.export` | Export and print customer ledger statements |
| `ledgers.customer.receipt` | Receive customer payment |
| `ledgers.customer.refund` | Refund customer advance or credit |
| `ledgers.customer.view` | View customer ledger statements |
| `ledgers.supplier.adjust` | Adjust supplier balance |
| `ledgers.supplier.export` | Export and print supplier ledger statements |
| `ledgers.supplier.payment` | Pay supplier |
| `ledgers.supplier.refund` | Receive supplier refund |
| `ledgers.supplier.view` | View supplier ledger statements |

#### manufacturing (18)

| Permission key | Description |
|---|---|
| `manufacturing.bom.activate` | Activate BOM revisions |
| `manufacturing.bom.archive` | Archive BOM revisions |
| `manufacturing.bom.create` | Create draft bills of material |
| `manufacturing.bom.delete` | Delete unused draft bills of material |
| `manufacturing.bom.manage` | Create and manage bill of material revisions |
| `manufacturing.bom.update` | Edit draft bills of material |
| `manufacturing.bom.view` | View bill of material revisions |
| `manufacturing.complete` | Complete manufacturing orders and post inventory |
| `manufacturing.order.cancel` | Cancel eligible manufacturing orders |
| `manufacturing.order.create` | Create manufacturing orders |
| `manufacturing.order.delete` | Delete draft manufacturing orders |
| `manufacturing.order.export` | Export manufacturing material allocations |
| `manufacturing.order.manage` | Create, release and cancel manufacturing orders |
| `manufacturing.order.release` | Release orders and plan materials |
| `manufacturing.order.replan` | Replan remaining manufacturing materials |
| `manufacturing.order.view` | View manufacturing orders |
| `manufacturing.reverse` | Reverse the latest unchanged manufacturing production run |
| `manufacturing.view` | View bills of material and manufacturing orders |

#### pos (3)

| Permission key | Description |
|---|---|
| `pos.create` | Create POS orders |
| `pos.scanner.manage` | Manage POS remote phone scanner pairing |
| `pos.view` | View POS |

#### products (10)

| Permission key | Description |
|---|---|
| `products.create` | Create products |
| `products.delete` | Delete products |
| `products.expired.view` | View expired products |
| `products.export` | Export product lists and expired products |
| `products.import` | Import products from Excel or CSV |
| `products.low-stock.view` | View low stock products |
| `products.print.barcode` | Print product barcodes |
| `products.print.qr` | Print product QR codes |
| `products.update` | Update products |
| `products.view` | View products |

#### promo (16)

| Permission key | Description |
|---|---|
| `promo.coupons.create` | Create coupons |
| `promo.coupons.delete` | Delete coupons |
| `promo.coupons.update` | Update coupons |
| `promo.coupons.view` | View coupons |
| `promo.create` | Create promo records |
| `promo.delete` | Delete promo records |
| `promo.discounts.create` | Create discounts |
| `promo.discounts.delete` | Delete discounts |
| `promo.discounts.update` | Update discounts |
| `promo.discounts.view` | View discounts |
| `promo.gift-cards.create` | Create gift cards |
| `promo.gift-cards.delete` | Delete gift cards |
| `promo.gift-cards.update` | Update gift cards |
| `promo.gift-cards.view` | View gift cards |
| `promo.update` | Update promo records |
| `promo.view` | View promo module |

#### purchases (16)

| Permission key | Description |
|---|---|
| `purchases.create` | Create purchases |
| `purchases.delete` | Delete purchases |
| `purchases.landed-cost.manage` | Create and edit draft landed costs |
| `purchases.landed-cost.post` | Post landed costs to inventory and accounting |
| `purchases.landed-cost.view` | View landed cost allocations |
| `purchases.orders.create` | Create purchase orders |
| `purchases.orders.delete` | Delete purchase orders |
| `purchases.orders.update` | Update purchase orders |
| `purchases.orders.view` | View purchase orders |
| `purchases.returns.complete` | Complete purchase returns |
| `purchases.returns.create` | Create purchase returns |
| `purchases.returns.delete` | Delete purchase returns |
| `purchases.returns.update` | Update purchase returns |
| `purchases.returns.view` | View purchase returns |
| `purchases.update` | Update purchases |
| `purchases.view` | View purchases |

#### reports (26)

| Permission key | Description |
|---|---|
| `reports.annual.export` | Export annual report |
| `reports.annual.view` | View annual report |
| `reports.customers.export` | Export customers report |
| `reports.customers.view` | View customers report |
| `reports.expenses.export` | Export expenses report |
| `reports.expenses.view` | View expenses report |
| `reports.export` | Export reports |
| `reports.incomes.export` | Export incomes report |
| `reports.incomes.view` | View incomes report |
| `reports.inventory.export` | Export inventory report |
| `reports.inventory.view` | View inventory report |
| `reports.invoices.export` | Export invoices report |
| `reports.invoices.view` | View invoices report |
| `reports.products.export` | Export products report |
| `reports.products.view` | View products report |
| `reports.profit-loss.export` | Export profit loss report |
| `reports.profit-loss.view` | View profit loss report |
| `reports.purchases.export` | Export purchases report |
| `reports.purchases.view` | View purchases report |
| `reports.sales.export` | Export sales report |
| `reports.sales.view` | View sales report |
| `reports.suppliers.export` | Export suppliers report |
| `reports.suppliers.view` | View suppliers report |
| `reports.taxes.export` | Export taxes report |
| `reports.taxes.view` | View taxes report |
| `reports.view` | View reports |

#### roles (7)

| Permission key | Description |
|---|---|
| `roles.assign` | Assign roles and account types |
| `roles.clone` | Clone roles |
| `roles.create` | Create roles |
| `roles.delete` | Delete roles |
| `roles.manage` | Manage roles and permissions |
| `roles.update` | Update roles |
| `roles.view` | View roles and permissions |

#### sales (6)

| Permission key | Description |
|---|---|
| `sales.create` | Create sales |
| `sales.delete` | Delete sales |
| `sales.return` | Return or exchange sales |
| `sales.status.update` | Update safe sale status |
| `sales.update` | Update sales |
| `sales.view` | View sales |

#### settings (29)

| Permission key | Description |
|---|---|
| `settings.app.update` | Update app settings |
| `settings.app.view` | View app settings |
| `settings.audit.update` | Update audit configuration |
| `settings.audit.view` | View audit configuration |
| `settings.backup.download` | Download a stored backup |
| `settings.backup.export` | Export a manual company backup |
| `settings.backup.history` | View backup history and recovery readiness |
| `settings.backup.preview` | Preview backup restore compatibility |
| `settings.backup.update` | Update backup configuration |
| `settings.backup.verify` | Verify backup integrity |
| `settings.backup.view` | View backup configuration |
| `settings.cloudinary.update` | Update stored Cloudinary page settings |
| `settings.cloudinary.view` | View managed media usage |
| `settings.email.test` | Test saved SMTP configuration |
| `settings.email.update` | Update SMTP configuration |
| `settings.email.view` | View SMTP configuration |
| `settings.financial.update` | Update financial settings |
| `settings.financial.view` | View financial settings |
| `settings.general.update` | Update general settings |
| `settings.general.view` | View general settings |
| `settings.health.view` | View detailed service health |
| `settings.other.update` | Update other settings |
| `settings.other.view` | View other settings |
| `settings.system.update` | Update system settings |
| `settings.system.view` | View system settings |
| `settings.update` | Update settings |
| `settings.view` | View settings |
| `settings.website.update` | Update website settings |
| `settings.website.view` | View website settings |

#### stock (34)

| Permission key | Description |
|---|---|
| `stock.adjust` | Adjust stock |
| `stock.adjustments.create` | Create stock adjustments |
| `stock.adjustments.delete` | Reverse and delete stock adjustments |
| `stock.adjustments.update` | Update stock adjustments |
| `stock.adjustments.view` | View stock adjustments |
| `stock.alerts.generate` | Generate low-stock and expiry notifications |
| `stock.alerts.update` | Update product stock alert thresholds |
| `stock.alerts.view` | View stock alert settings and location filters |
| `stock.batches.create` | Create or increment stock batches |
| `stock.batches.delete` | Archive stock batches |
| `stock.batches.update` | Update stock batches |
| `stock.batches.view` | View stock batches |
| `stock.count.approve` | Approve or return physical stock counts |
| `stock.count.cancel` | Cancel unposted physical stock counts |
| `stock.count.create` | Create physical stock count snapshots |
| `stock.count.export` | Export physical stock count sheets |
| `stock.count.manage` | Create and enter physical stock counts |
| `stock.count.post` | Post approved physical stock count variances |
| `stock.count.record` | Start and record physical stock counts (manual, scan and unexpected items) |
| `stock.count.reopen` | Return physical stock counts for correction |
| `stock.count.submit` | Submit physical stock counts for approval |
| `stock.count.view` | View physical stock counts |
| `stock.delete` | Delete stock records |
| `stock.manage.export` | Export Manage Stock data |
| `stock.manage.update` | Update stock and product details through Manage Stock |
| `stock.manage.view` | View Manage Stock |
| `stock.transfer` | Transfer stock |
| `stock.transfers.create` | Create stock transfers |
| `stock.transfers.export` | Export stock transfers |
| `stock.transfers.view` | View stock transfers |
| `stock.update` | Update stock |
| `stock.valuation.revalue` | Revalue inventory cost with audit history |
| `stock.valuation.view` | View stock valuation and category filters |
| `stock.view` | View stock |

#### stores (4)

| Permission key | Description |
|---|---|
| `stores.create` | Create stores |
| `stores.delete` | Delete stores |
| `stores.update` | Update stores |
| `stores.view` | View stores |

#### subCategories (4)

| Permission key | Description |
|---|---|
| `subCategories.create` | Create sub categories |
| `subCategories.delete` | Delete sub categories |
| `subCategories.update` | Update sub categories |
| `subCategories.view` | View sub categories |

#### superadmin (2)

| Permission key | Description |
|---|---|
| `superadmin.manage` | Manage super admin area |
| `superadmin.view` | View super admin area |

#### suppliers (4)

| Permission key | Description |
|---|---|
| `suppliers.create` | Create suppliers |
| `suppliers.delete` | Delete suppliers |
| `suppliers.update` | Update suppliers |
| `suppliers.view` | View suppliers |

#### units (4)

| Permission key | Description |
|---|---|
| `units.create` | Create units |
| `units.delete` | Delete units |
| `units.update` | Update units |
| `units.view` | View units |

#### users (10)

| Permission key | Description |
|---|---|
| `users.create` | Create users |
| `users.delete` | Deactivate users |
| `users.deletion-requests.create` | Create account deletion requests |
| `users.deletion-requests.delete` | Remove account deletion requests |
| `users.deletion-requests.review` | Review account deletion requests |
| `users.deletion-requests.view` | View account deletion requests |
| `users.status.activate` | Activate user accounts |
| `users.status.deactivate` | Suspend or deactivate user accounts |
| `users.update` | Update users |
| `users.view` | View users |

#### warehouses (4)

| Permission key | Description |
|---|---|
| `warehouses.create` | Create warehouses |
| `warehouses.delete` | Delete warehouses |
| `warehouses.update` | Update warehouses |
| `warehouses.view` | View warehouses |

#### warranties (4)

| Permission key | Description |
|---|---|
| `warranties.create` | Create warranties |
| `warranties.delete` | Delete warranties |
| `warranties.update` | Update warranties |
| `warranties.view` | View warranties |

#### messages (5)

| Permission key | Description |
|---|---|
| `messages.view` | Master access to own messages |
| `messages.read` | Mark received messages as read |
| `messages.delete` | Delete a message for both participants |
| `messages.send-self` | Send a note to yourself |
| `messages.send-others` | Send messages and view eligible recipient directory |

#### profile (1)

| Permission key | Description |
|---|---|
| `profile.update` | Edit own profile information and avatar |

#### attendanceSelf (2)

| Permission key | Description |
|---|---|
| `attendanceSelf.register` | Register own attendance passkey |
| `attendanceSelf.punch` | Record own passkey attendance |

### Notifications: explicit grants and business category policy

Master `notifications.view` is independent of module wildcards. No optional access is granted by `*` alone. The real platform identity remains privileged. Company system Admin roles receive new grants; existing custom roles remain OFF until explicitly assigned. Existing role grants are not removed. The migration invalidates pre-policy sessions once; all users must sign in again. Notification storage becomes server-only (Supabase REST grants revoked). All legacy rows are preserved but only protected owner/platform can review eligible current-scope legacy rows; no title/link guessing. Essential private server-generated `account-security` notices are reserved and read-only; existing auth/account flows remain unchanged. No new security-event producer is introduced. Global shared business notices are excluded; only global announcements are shared across companies. Manual free-text authors are trusted within their authorized category; semantic content classification is not guaranteed. No new business event producers are added beyond categorizing existing stock/expiry and overdue-payment producers. Unused categories are available for explicitly authorized manual creation or future trusted producers. Notification category permissions are conjunctive with the exact business rights listed below and the current subscription feature entitlement. Authorized full company backup exports remain a separate privileged data-access path.

| Category | Additional business grants (all required) |
|---|---|
| `general` | None |
| `announcements` | None |
| `sales` | `sales.view` |
| `pos` | `pos.view` |
| `sales-returns` | `sales.view` |
| `low-stock` | `products.low-stock.view` |
| `expiry` | `stock.batches.view` |
| `stock-transfer` | `stock.transfers.view` |
| `stock-adjustment` | `stock.adjustments.view` |
| `purchase` | `purchases.view` |
| `purchase-returns` | `purchases.returns.view` |
| `suppliers` | `suppliers.view` |
| `payments` | `sales.view`, `finance.account-statement.view` |
| `bank-transfer` | `finance.transfer.view` |
| `accounting` | `finance.accounts.view` |
| `financial` | `finance.view` |
| `employees` | `hrm.employees.view` |
| `attendance` | `hrm.attendance.view` |
| `leaves` | `hrm.leaves.view` |
| `overtime` | `hrm.attendance.view`, `hrm.payroll.view` |
| `payroll` | `hrm.payroll.view` |
| `audit` | `auditLogs.view` |
| `backup` | `settings.backup.history` |
| `users` | `users.view` |
| `roles` | `roles.view` |

### Notifications permission group

| Permission | Description |
|---|---|
| `notifications.view` | Master access to optional notifications |
| `notifications.read` | Mark a personal notification read |
| `notifications.read-all` | Mark visible personal notifications read |
| `notifications.delete` | Delete visible personal notifications |
| `notifications.dismiss` | Dismiss visible shared notices privately |
| `notifications.send-self` | Create own categorized notice |
| `notifications.send-others` | Send categorized notice to same-company user |
| `notifications.legacy.view` | Review unclassified legacy notices (protected company owner / platform only) |
| `notifications.general.view` | View General notices notifications |
| `notifications.announcements.view` | View Company announcements notifications |
| `notifications.sales.view` | View Sales notifications |
| `notifications.pos.view` | View POS notifications |
| `notifications.sales-returns.view` | View Sales returns notifications |
| `notifications.low-stock.view` | View Low stock notifications |
| `notifications.expiry.view` | View Expired and expiring batches notifications |
| `notifications.stock-transfer.view` | View Stock transfers notifications |
| `notifications.stock-adjustment.view` | View Stock adjustments notifications |
| `notifications.purchase.view` | View Purchases notifications |
| `notifications.purchase-returns.view` | View Purchase returns notifications |
| `notifications.suppliers.view` | View Supplier alerts notifications |
| `notifications.payments.view` | View Overdue invoice payments notifications |
| `notifications.bank-transfer.view` | View Bank transfers notifications |
| `notifications.accounting.view` | View Accounting notifications |
| `notifications.financial.view` | View Financial alerts notifications |
| `notifications.employees.view` | View Employees notifications |
| `notifications.attendance.view` | View Attendance notifications |
| `notifications.leaves.view` | View Leaves notifications |
| `notifications.overtime.view` | View Overtime notifications |
| `notifications.payroll.view` | View Payroll notifications |
| `notifications.audit.view` | View Audit notifications |
| `notifications.backup.view` | View Backup notifications |
| `notifications.users.view` | View User management notifications |
| `notifications.roles.view` | View Role changes notifications |

## Endpoint index

### Audit Logs

Company-scoped audit trail search, deletion and retention APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| POST | `/audit-logs/prune` | Cookie / Bearer JWT | `auditLogs.prune` | Delete old audit logs by retention age |
| DELETE | `/audit-logs/{id}` | Cookie / Bearer JWT | `auditLogs.delete` | Delete one audit log |
| GET | `/audit-logs` | Cookie / Bearer JWT | `auditLogs.view` | List and filter audit logs |

### Auth

Authentication APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/auth/login-preview` | Public (no JWT) | — | Preview user identity before login |
| POST | `/auth/login` | Public (no JWT) | — | Login with validation, throttling and failed-attempt lockout |
| POST | `/auth/logout` | Public (no JWT) | — | Clear the HttpOnly authentication cookie |
| GET | `/auth/me` | Cookie / Bearer JWT | — | Get current authenticated user with role and permissions |

### Backup & Restore

Company-scoped manual and scheduled backups, authenticated storage downloads, history, integrity verification and safe restore preview APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/backup/companies` | Cookie / Bearer JWT | (`settings.backup.history` OR `settings.backup.export` OR `settings.backup.download` OR `settings.backup.verify` OR `settings.backup.preview`) | List companies available for backup |
| GET | `/backup/export` | Cookie / Bearer JWT | `settings.backup.export` | Download a company-scoped JSON backup |
| GET | `/backup/history/{backupId}/download` | Cookie / Bearer JWT | `settings.backup.download` | Create a temporary download link for a stored scheduled backup |
| POST | `/backup/history/{backupId}/verify` | Cookie / Bearer JWT | `settings.backup.verify` | Read back and verify a stored scheduled backup |
| GET | `/backup/history` | Cookie / Bearer JWT | `settings.backup.history` | Get recent manual and scheduled backup history |
| GET | `/backup/recovery-status` | Cookie / Bearer JWT | `settings.backup.history` | Get company backup recovery readiness |
| POST | `/backup/restore/preview` | Cookie / Bearer JWT | `settings.backup.preview` | Validate a backup file before restore |

### Billers

Biller management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/billers/{id}` | Cookie / Bearer JWT | `billers.delete` | Delete biller |
| GET | `/billers/{id}` | Cookie / Bearer JWT | `billers.view` | Get biller by ID |
| PUT | `/billers/{id}` | Cookie / Bearer JWT | `billers.update` | Update biller |
| GET | `/billers` | Cookie / Bearer JWT | `billers.view` | Get all billers |
| POST | `/billers` | Cookie / Bearer JWT | `billers.create` | Create biller |

### Brands

Brand management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/brands/{id}` | Cookie / Bearer JWT | `brands.delete` | Delete brand |
| GET | `/brands/{id}` | Cookie / Bearer JWT | `brands.view` | Get brand by ID |
| PUT | `/brands/{id}` | Cookie / Bearer JWT | `brands.update` | Update brand |
| GET | `/brands` | Cookie / Bearer JWT | `brands.view` | Get all brands |
| POST | `/brands` | Cookie / Bearer JWT | `brands.create` | Create brand |

### Categories

Category management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/categories/{id}` | Cookie / Bearer JWT | `categories.delete` | Delete category |
| GET | `/categories/{id}` | Cookie / Bearer JWT | `categories.view` | Get category by ID |
| PUT | `/categories/{id}` | Cookie / Bearer JWT | `categories.update` | Update category |
| GET | `/categories` | Cookie / Bearer JWT | `categories.view` | Get all categories |
| POST | `/categories` | Cookie / Bearer JWT | `categories.create` | Create category |

### Currency

Country-based currency preference and conversion APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| POST | `/currency/convert` | Cookie / Bearer JWT | — | Convert BDT amount to selected currency |
| PUT | `/currency/preference` | Cookie / Bearer JWT | `settings.financial.update` | Save selected currency preference |
| POST | `/currency/rates/reset` | Cookie / Bearer JWT | `settings.financial.update` | Reset manual exchange-rate overrides |
| PUT | `/currency/rates` | Cookie / Bearer JWT | `settings.financial.update` | Save manual exchange rates |
| GET | `/currency` | Cookie / Bearer JWT | — | Get currency options and selected preference |

### Customers

Customer management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/customers/options` | Cookie / Bearer JWT | `customers.view` | Get customer custom field configuration |
| DELETE | `/customers/{id}` | Cookie / Bearer JWT | `customers.delete` | Delete customer |
| GET | `/customers/{id}` | Cookie / Bearer JWT | `customers.view` | Get customer by ID |
| PUT | `/customers/{id}` | Cookie / Bearer JWT | `customers.update` | Update customer |
| GET | `/customers` | Cookie / Bearer JWT | `customers.view` | Get all customers |
| POST | `/customers` | Cookie / Bearer JWT | `customers.create` | Create customer |

### Dashboard

Dashboard analytics APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| POST | `/dashboard/admin2/{companyId}/reminder` | Cookie / Bearer JWT | `superadmin.manage` | Send dashboard plan reminder |
| GET | `/dashboard/admin2` | Cookie / Bearer JWT | `superadmin.view` | Get admin dashboard 2 analytics |
| GET | `/dashboard/admin` | Cookie / Bearer JWT | `dashboard.view` | Get admin dashboard analytics |

### Delete Account Requests

Delete account request workflow APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/delete-account-requests/options` | Cookie / Bearer JWT | `users.deletion-requests.create` | Get eligible deletion-request targets |
| PUT | `/delete-account-requests/{id}/status` | Cookie / Bearer JWT | `users.deletion-requests.review` | Update delete account request status |
| DELETE | `/delete-account-requests/{id}` | Cookie / Bearer JWT | `users.deletion-requests.delete` | Delete account request |
| GET | `/delete-account-requests/{id}` | Cookie / Bearer JWT | `users.deletion-requests.view` | Get delete account request by ID |
| GET | `/delete-account-requests` | Cookie / Bearer JWT | `users.deletion-requests.view` | List delete account requests |
| POST | `/delete-account-requests` | Cookie / Bearer JWT | `users.deletion-requests.create` | Create delete account request |

### Finance & Accounts

Finance and accounts APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/finance/account-statement` | Cookie / Bearer JWT | `finance.account-statement.view`; export=1: `finance.account-statement.export` | Get Account Statement |
| POST | `/finance/accounting/sync` | Cookie / Bearer JWT | `finance.accounting.sync` | Idempotently post missing operational transactions to the general ledger |
| PUT | `/finance/accounts/{id}` | Cookie / Bearer JWT | `finance.accounts.update` | Update a chart account |
| GET | `/finance/accounts` | Cookie / Bearer JWT | `finance.accounts.view` | List the company chart of accounts |
| POST | `/finance/accounts` | Cookie / Bearer JWT | `finance.accounts.create` | Create a chart account |
| GET | `/finance/balance-sheet` | Cookie / Bearer JWT | `finance.balance-sheet.view`; export=1: `finance.balance-sheet.export` | Get Balance Sheet |
| DELETE | `/finance/bank-accounts/{id}` | Cookie / Bearer JWT | `finance.bank.delete` | Delete bank account |
| PUT | `/finance/bank-accounts/{id}` | Cookie / Bearer JWT | `finance.bank.update` | Update bank account |
| GET | `/finance/bank-accounts` | Cookie / Bearer JWT | `finance.bank.view`; export=1: `finance.bank.export` | Get bank accounts |
| POST | `/finance/bank-accounts` | Cookie / Bearer JWT | `finance.bank.create` | Create bank account |
| GET | `/finance/bank-reconciliations/options` | Cookie / Bearer JWT | (`finance.bank-reconciliations.view` OR `finance.bank-reconciliations.create`) | Get reconciliation account choices |
| POST | `/finance/bank-reconciliations/{id}/auto-match` | Cookie / Bearer JWT | `finance.bank-reconciliations.auto-match` | Auto-match statement lines to book transactions by amount and date |
| POST | `/finance/bank-reconciliations/{id}/complete` | Cookie / Bearer JWT | `finance.bank-reconciliations.complete` | Complete a balanced bank reconciliation and freeze its snapshot |
| POST | `/finance/bank-reconciliations/{id}/lines/{lineId}/match` | Cookie / Bearer JWT | `finance.bank-reconciliations.match` | Match, unmatch or review a bank statement line |
| GET | `/finance/bank-reconciliations/{id}/lines/{lineId}/options` | Cookie / Bearer JWT | `finance.bank-reconciliations.view` AND `finance.bank-reconciliations.match` | Get eligible book transactions for an unmatched draft statement line |
| GET | `/finance/bank-reconciliations` | Cookie / Bearer JWT | `finance.bank-reconciliations.view` | List bank reconciliations and statement lines |
| POST | `/finance/bank-reconciliations` | Cookie / Bearer JWT | `finance.bank-reconciliations.create` | Create an idempotent bank reconciliation from signed statement lines |
| GET | `/finance/bank-transactions` | Cookie / Bearer JWT | `finance.bank-transactions.view` | List immutable bank-account transactions |
| GET | `/finance/budget-variance` | Cookie / Bearer JWT | `finance.budgets.view` | Compare budget lines with posted actual journals |
| POST | `/finance/budgets/{id}/approve` | Cookie / Bearer JWT | `finance.budgets.approve` | Approve or permanently lock a budget |
| PUT | `/finance/budgets/{id}` | Cookie / Bearer JWT | `finance.budgets.update` | Update a draft budget |
| GET | `/finance/budgets` | Cookie / Bearer JWT | `finance.budgets.view` | List annual budgets and account-month lines |
| POST | `/finance/budgets` | Cookie / Bearer JWT | `finance.budgets.create` | Create a draft account-level budget |
| GET | `/finance/cash-flow` | Cookie / Bearer JWT | `finance.cash-flow.view`; export=1: `finance.cash-flow.export` | Get Cash Flow |
| PUT | `/finance/cash-registers/{id}` | Cookie / Bearer JWT | `finance.cash-registers.update` | Update cash register metadata or status |
| GET | `/finance/cash-registers` | Cookie / Bearer JWT | `finance.cash-registers.view` | List company cash registers |
| POST | `/finance/cash-registers` | Cookie / Bearer JWT | `finance.cash-registers.create` | Create a cash register |
| POST | `/finance/cash-sessions/open` | Cookie / Bearer JWT | `finance.cash-sessions.open` | Open an idempotent cash register session |
| POST | `/finance/cash-sessions/{id}/close` | Cookie / Bearer JWT | `finance.cash-sessions.close` | Atomically close and reconcile a cash session |
| POST | `/finance/cash-sessions/{id}/movements` | Cookie / Bearer JWT | `finance.cash-sessions.movement` | Record idempotent cash in, cash out or adjustment |
| GET | `/finance/cash-sessions` | Cookie / Bearer JWT | `finance.cash-sessions.view` | List cash register sessions |
| GET | `/finance/daily-closings/preview` | Cookie / Bearer JWT | `finance.cash-sessions.view` | Preview server-calculated daily closing |
| GET | `/finance/daily-closings` | Cookie / Bearer JWT | `finance.daily-closings.view` | List immutable daily closings |
| POST | `/finance/daily-closings` | Cookie / Bearer JWT | `finance.cash-sessions.close` | Close a cash session through the daily-closing endpoint |
| GET | `/finance/expenses/options` | Cookie / Bearer JWT | `finance.expenses.view` | Get expenses form choices |
| DELETE | `/finance/expenses/{id}` | Cookie / Bearer JWT | `finance.expenses.delete` | Delete expense |
| PUT | `/finance/expenses/{id}` | Cookie / Bearer JWT | `finance.expenses.update` | Update expense |
| GET | `/finance/expenses` | Cookie / Bearer JWT | `finance.expenses.view`; export=1: `finance.expenses.export` | Get expenses |
| POST | `/finance/expenses` | Cookie / Bearer JWT | `finance.expenses.create` | Create expense |
| GET | `/finance/financial-statements` | Cookie / Bearer JWT | (`finance.balance-sheet.view` OR `finance.trial-balance.view` OR `finance.cash-flow.view` OR `finance.profit-loss.view`) | Get journal-backed trial balance, profit and loss, balance sheet and cash flow |
| GET | `/finance/fiscal-periods/{id}/close-preview` | Cookie / Bearer JWT | `finance.fiscal-periods.view` | Preview draft journals, tax controls and period net income before closing |
| POST | `/finance/fiscal-periods/{id}/close` | Cookie / Bearer JWT | `finance.fiscal-periods.close` | Close a fiscal period after draft journals are cleared |
| POST | `/finance/fiscal-periods/{id}/lock` | Cookie / Bearer JWT | `finance.fiscal-periods.lock` | Permanently lock a closed fiscal period |
| POST | `/finance/fiscal-periods/{id}/reopen` | Cookie / Bearer JWT | `finance.fiscal-periods.reopen` | Reopen a closed but not locked fiscal period |
| GET | `/finance/fiscal-periods` | Cookie / Bearer JWT | `finance.fiscal-periods.view` | List fiscal periods |
| POST | `/finance/fiscal-periods` | Cookie / Bearer JWT | `finance.fiscal-periods.create` | Create a non-overlapping fiscal period |
| POST | `/finance/fixed-assets/{id}/depreciate` | Cookie / Bearer JWT | `finance.fixed-assets.depreciate` | Post idempotent straight-line depreciation with asset/period request validation |
| POST | `/finance/fixed-assets/{id}/dispose` | Cookie / Bearer JWT | `finance.fixed-assets.dispose` | Depreciate through disposal, reconcile proceeds, and post gain or loss |
| GET | `/finance/fixed-assets` | Cookie / Bearer JWT | `finance.fixed-assets.view` | List fixed assets and depreciation history |
| POST | `/finance/fixed-assets` | Cookie / Bearer JWT | `finance.fixed-assets.create` | Acquire, operationally pay, and automatically post a fixed asset |
| GET | `/finance/general-ledger` | Cookie / Bearer JWT | `finance.account-statement.view`; export=1: `finance.account-statement.export` | Get account-level journal lines with running balance |
| GET | `/finance/income/options` | Cookie / Bearer JWT | `finance.income.view` | Get income form choices |
| DELETE | `/finance/income/{id}` | Cookie / Bearer JWT | `finance.income.delete` | Delete income |
| PUT | `/finance/income/{id}` | Cookie / Bearer JWT | `finance.income.update` | Update income |
| GET | `/finance/income` | Cookie / Bearer JWT | `finance.income.view`; export=1: `finance.income.export` | Get income records |
| POST | `/finance/income` | Cookie / Bearer JWT | `finance.income.create` | Create income |
| POST | `/finance/journal-entries/{id}/post` | Cookie / Bearer JWT | `finance.journal-entries.post` | Post a balanced journal and apply bank/cash impacts atomically |
| POST | `/finance/journal-entries/{id}/void` | Cookie / Bearer JWT | `finance.journal-entries.void` | Void a posted journal through an automatic reversing entry |
| GET | `/finance/journal-entries` | Cookie / Bearer JWT | `finance.journal-entries.view` | List double-entry journals |
| POST | `/finance/journal-entries` | Cookie / Bearer JWT | `finance.journal-entries.create` | Create an idempotent balanced journal draft |
| GET | `/finance/money-transfer/options` | Cookie / Bearer JWT | `finance.transfer.view` | Get money transfer account choices |
| DELETE | `/finance/money-transfer/{id}` | Cookie / Bearer JWT | `finance.transfer.delete` | Delete money transfer |
| PUT | `/finance/money-transfer/{id}` | Cookie / Bearer JWT | `finance.transfer.update` | Update money transfer |
| GET | `/finance/money-transfer` | Cookie / Bearer JWT | `finance.transfer.view`; export=1: `finance.transfer.export` | Get money transfers |
| POST | `/finance/money-transfer` | Cookie / Bearer JWT | `finance.transfer.create` | Create money transfer |
| GET | `/finance/operations/options` | Cookie / Bearer JWT | (`finance.view` OR `finance.cash-registers.create` OR `finance.cash-registers.update` OR `finance.cash-sessions.open` OR `finance.cash-sessions.movement` OR `finance.cash-sessions.close` OR `finance.cash-sessions.view` OR `finance.journal-entries.create` OR `finance.fixed-assets.create` OR `finance.fixed-assets.dispose` OR `finance.payroll-accounting.pay` OR `finance.budgets.create` OR `finance.budgets.update` OR `finance.tax-codes.create` OR `finance.tax-codes.update` OR `finance.tax-adjustments.create` OR `finance.tax-accounting.sync` OR `finance.account-statement.view`) | Get finance operation options |
| GET | `/finance/options` | Cookie / Bearer JWT | `finance.view` | Get finance form options |
| POST | `/finance/payroll-accounting/{id}/accrue` | Cookie / Bearer JWT | `finance.payroll-accounting.accrue` | Accrue gross payroll, deductions and net payable |
| POST | `/finance/payroll-accounting/{id}/pay` | Cookie / Bearer JWT | `finance.payroll-accounting.pay` | Pay accrued payroll, update bank/cash operations, and clear salary payable |
| GET | `/finance/payroll-accounting` | Cookie / Bearer JWT | `finance.payroll-accounting.view` | List payroll accrual and payment status |
| POST | `/finance/tax-accounting/sync` | Cookie / Bearer JWT | `finance.tax-accounting.sync` | Reclassify gross sales tax into output VAT for an open fiscal period |
| POST | `/finance/tax-adjustments` | Cookie / Bearer JWT | `finance.tax-adjustments.create` | Post an idempotent double-entry tax adjustment |
| PUT | `/finance/tax-codes/{id}` | Cookie / Bearer JWT | `finance.tax-codes.update` | Update a VAT or tax code |
| GET | `/finance/tax-codes` | Cookie / Bearer JWT | `finance.tax-codes.view` | List company VAT and tax codes |
| POST | `/finance/tax-codes` | Cookie / Bearer JWT | `finance.tax-codes.create` | Create a VAT or tax code linked to a ledger account |
| GET | `/finance/tax-summary` | Cookie / Bearer JWT | `finance.tax-summary.view` | Get output VAT, input VAT, withholding and net tax payable |
| GET | `/finance/trial-balance` | Cookie / Bearer JWT | `finance.trial-balance.view`; export=1: `finance.trial-balance.export` | Get Trial Balance |

### Health

Production liveness, readiness and protected operational health APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/health/details` | Cookie / Bearer JWT | `settings.health.view` | Get detailed API and database health status |
| GET | `/health/live` | Public (no JWT) | — | Get service liveness status |
| GET | `/health/ready` | Public (no JWT) | — | Get service readiness status |
| GET | `/health` | Public (no JWT) | — | Backward-compatible API liveness check |

### Party Ledgers

Customer and supplier balances, statements, aging and atomic settlement APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/ledgers/options` | Cookie / Bearer JWT | (`ledgers.customer.view` OR `ledgers.supplier.view`) | Get party ledger options |
| GET | `/ledgers/parties` | Cookie / Bearer JWT | partyType=CUSTOMER: `ledgers.customer.view`; partyType=SUPPLIER: `ledgers.supplier.view` | Get customer or supplier ledger balances |
| POST | `/ledgers/settlements` | Cookie / Bearer JWT | partyType=CUSTOMER: `ledgers.customer.view`; partyType=SUPPLIER: `ledgers.supplier.view`; partyType=CUSTOMER and type=CUSTOMER_RECEIPT: `ledgers.customer.receipt`; partyType=CUSTOMER and type=CUSTOMER_REFUND: `ledgers.customer.refund`; partyType=CUSTOMER and type=ADJUSTMENT: `ledgers.customer.adjust`; partyType=SUPPLIER and type=SUPPLIER_PAYMENT: `ledgers.supplier.payment`; partyType=SUPPLIER and type=SUPPLIER_REFUND: `ledgers.supplier.refund`; partyType=SUPPLIER and type=ADJUSTMENT: `ledgers.supplier.adjust` | Create an atomic customer or supplier settlement |
| GET | `/ledgers/statement` | Cookie / Bearer JWT | partyType=CUSTOMER: `ledgers.customer.view`; partyType=SUPPLIER: `ledgers.supplier.view`; partyType=CUSTOMER and export=1: `ledgers.customer.export`; partyType=SUPPLIER and export=1: `ledgers.supplier.export` | Get a customer or supplier statement |

### HRM

Human resource management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/hrm/attendance/options` | Cookie / Bearer JWT | `hrm.attendance.view` | Get attendance employee choices |
| POST | `/hrm/attendance/passkeys/punch/options` | Cookie / Bearer JWT | `attendanceSelf.punch` | Begin employee attendance passkey verification |
| POST | `/hrm/attendance/passkeys/punch/verify` | Cookie / Bearer JWT | `attendanceSelf.punch` | Verify passkey and record employee attendance |
| POST | `/hrm/attendance/passkeys/register/options` | Cookie / Bearer JWT | `attendanceSelf.register` | Begin employee attendance passkey registration |
| POST | `/hrm/attendance/passkeys/register/verify` | Cookie / Bearer JWT | `attendanceSelf.register` | Complete employee attendance passkey registration |
| POST | `/hrm/attendance/passkeys/self/revoke` | Cookie / Bearer JWT | — | Revoke own attendance passkey |
| POST | `/hrm/attendance/passkeys/self/status` | Cookie / Bearer JWT | — | Get own attendance status, work date and active passkeys |
| GET | `/hrm/attendance/{id}/overtime-decision` | Cookie / Bearer JWT | `hrm.attendance.view` AND `hrm.payroll.view` | Read attendance overtime decision |
| POST | `/hrm/attendance/{id}/overtime-decision` | Cookie / Bearer JWT | `hrm.attendance.view` AND `hrm.payroll.view` AND `hrm.overtime.decide` | Record a final overtime time decision |
| DELETE | `/hrm/attendance/{id}` | Cookie / Bearer JWT | `hrm.attendance.delete` | Delete attendance record |
| PUT | `/hrm/attendance/{id}` | Cookie / Bearer JWT | `hrm.attendance.update` | Update attendance record |
| GET | `/hrm/attendance` | Cookie / Bearer JWT | `hrm.attendance.view` | Get attendance records |
| POST | `/hrm/attendance` | Cookie / Bearer JWT | `hrm.attendance.create` | Create attendance record |
| DELETE | `/hrm/departments/{id}` | Cookie / Bearer JWT | `hrm.departments.delete` | Delete department |
| PUT | `/hrm/departments/{id}` | Cookie / Bearer JWT | `hrm.departments.update` | Update department |
| GET | `/hrm/departments` | Cookie / Bearer JWT | `hrm.departments.view` | Get departments |
| POST | `/hrm/departments` | Cookie / Bearer JWT | `hrm.departments.create` | Create department |
| DELETE | `/hrm/designations/{id}` | Cookie / Bearer JWT | `hrm.designations.delete` | Delete designation |
| PUT | `/hrm/designations/{id}` | Cookie / Bearer JWT | `hrm.designations.update` | Update designation |
| GET | `/hrm/designations` | Cookie / Bearer JWT | `hrm.designations.view` | Get designations |
| POST | `/hrm/designations` | Cookie / Bearer JWT | `hrm.designations.create` | Create designation |
| GET | `/hrm/employees/options` | Cookie / Bearer JWT | (`hrm.employees.view` OR `hrm.employees.create` OR `hrm.employees.update`) | Get employee form reference choices |
| DELETE | `/hrm/employees/{id}` | Cookie / Bearer JWT | `hrm.employees.delete` | Delete employee |
| PUT | `/hrm/employees/{id}` | Cookie / Bearer JWT | `hrm.employees.update` | Update employee |
| GET | `/hrm/employees` | Cookie / Bearer JWT | `hrm.employees.view` | Get employees |
| POST | `/hrm/employees` | Cookie / Bearer JWT | `hrm.employees.create` | Create employee |
| DELETE | `/hrm/holidays/{id}` | Cookie / Bearer JWT | `hrm.holidays.delete` | Delete holiday |
| PUT | `/hrm/holidays/{id}` | Cookie / Bearer JWT | `hrm.holidays.update` | Update holiday |
| GET | `/hrm/holidays` | Cookie / Bearer JWT | `hrm.holidays.view` | Get holidays |
| POST | `/hrm/holidays` | Cookie / Bearer JWT | `hrm.holidays.create` | Create holiday |
| GET | `/hrm/leaves/options` | Cookie / Bearer JWT | (`hrm.leaves.view` OR `hrm.leaves.create` OR `hrm.leaves.update`) | Get leave employee choices |
| DELETE | `/hrm/leaves/{id}` | Cookie / Bearer JWT | `hrm.leaves.delete` | Delete leave |
| PUT | `/hrm/leaves/{id}` | Cookie / Bearer JWT | `hrm.leaves.update` | Update leave |
| GET | `/hrm/leaves` | Cookie / Bearer JWT | `hrm.leaves.view` | Get leaves |
| POST | `/hrm/leaves` | Cookie / Bearer JWT | `hrm.leaves.create` | Create leave |
| GET | `/hrm/options` | Cookie / Bearer JWT | `hrm.view` | Get HRM options |
| GET | `/hrm/payroll/options` | Cookie / Bearer JWT | (`hrm.payroll.view` OR `hrm.payroll.create` OR `hrm.payroll.update`) | Get payroll employee choices |
| POST | `/hrm/payroll/overtime-corrections/{correctionId}/apply` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` AND `hrm.overtime.correction.apply` | Apply an approved correction to the next unposted payroll |
| POST | `/hrm/payroll/overtime-corrections/{correctionId}/review` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` AND `hrm.overtime.correction.review` | Approve or reject an overtime correction request |
| GET | `/hrm/payroll/{id}/attendance-preview` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` | Preview recorded attendance and overtime candidates for an existing payroll month |
| POST | `/hrm/payroll/{id}/overtime-application/quote` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` AND `hrm.overtime.apply` | Calculate a read-only overtime monetary quote |
| GET | `/hrm/payroll/{id}/overtime-application` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` | Read saved payroll overtime application |
| POST | `/hrm/payroll/{id}/overtime-application` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` AND `hrm.overtime.apply` | Apply an explicitly confirmed overtime quote once |
| GET | `/hrm/payroll/{id}/overtime-corrections` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` | Read immutable overtime correction history |
| POST | `/hrm/payroll/{id}/overtime-corrections` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` AND `hrm.overtime.correction.request` | Request an audited overtime correction |
| GET | `/hrm/payroll/{id}/overtime-summary` | Cookie / Bearer JWT | `hrm.payroll.view` AND `hrm.attendance.view` | Read approved, rejected and pending overtime minutes for a payroll month |
| DELETE | `/hrm/payroll/{id}` | Cookie / Bearer JWT | `hrm.payroll.delete` | Delete payroll record |
| PUT | `/hrm/payroll/{id}` | Cookie / Bearer JWT | `hrm.payroll.update` | Update payroll record |
| GET | `/hrm/payroll` | Cookie / Bearer JWT | `hrm.payroll.view` | Get payroll records |
| POST | `/hrm/payroll` | Cookie / Bearer JWT | `hrm.payroll.create` | Create payroll record |
| DELETE | `/hrm/shifts/{id}` | Cookie / Bearer JWT | `hrm.shifts.delete` | Delete shift |
| PUT | `/hrm/shifts/{id}` | Cookie / Bearer JWT | `hrm.shifts.update` | Update shift |
| GET | `/hrm/shifts` | Cookie / Bearer JWT | `hrm.shifts.view` | Get shifts |
| POST | `/hrm/shifts` | Cookie / Bearer JWT | `hrm.shifts.create` | Create shift |

### POS

Point of sale APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/pos/options` | Cookie / Bearer JWT | `pos.view` | Get POS options |
| POST | `/pos/orders` | Cookie / Bearer JWT | `pos.create` | Create POS order |
| GET | `/pos/products` | Cookie / Bearer JWT | `pos.view` | Get POS products |
| POST | `/pos/promotions/preview` | Cookie / Bearer JWT | `pos.view` | Validate and preview POS promotions |

### POS Scanner

Remote phone barcode and QR scanner APIs for POS cart

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| POST | `/pos/scan-sessions/{sessionId}/scans` | Scanner session token (body) | — | Submit phone scanner result to POS session |
| DELETE | `/pos/scan-sessions/{sessionId}` | Cookie / Bearer JWT | `pos.view` AND `pos.scanner.manage` | Close POS phone scanner session |
| GET | `/pos/scan-sessions/{sessionId}` | Cookie / Bearer JWT | `pos.view` AND `pos.scanner.manage` | Get POS phone scanner session status |
| POST | `/pos/scan-sessions` | Cookie / Bearer JWT | `pos.view` AND `pos.scanner.manage` | Create POS phone scanner session |

### Products

Product management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/products/barcode-qr/options` | Cookie / Bearer JWT | mode=barcode: `products.print.barcode`; mode=qr: `products.print.qr`; mode omitted: `products.print.barcode` AND `products.print.qr` | Get barcode and QR print options |
| GET | `/products/barcode-qr/products` | Cookie / Bearer JWT | mode=barcode: `products.print.barcode`; mode=qr: `products.print.qr`; mode omitted: `products.print.barcode` AND `products.print.qr` | Search products for barcode and QR print |
| GET | `/products/generate/item-code` | Cookie / Bearer JWT | `products.create` | Generate product item code |
| GET | `/products/generate/sku` | Cookie / Bearer JWT | `products.create` | Generate product SKU |
| POST | `/products/import/error-report` | Cookie / Bearer JWT | `products.import` | Download product import error report |
| POST | `/products/import/preview` | Cookie / Bearer JWT | `products.import` | Validate an Excel/CSV product import without saving |
| GET | `/products/import/template` | Cookie / Bearer JWT | `products.import` | Download product import Excel template |
| POST | `/products/import` | Cookie / Bearer JWT | `products.import` | Import products from Excel or CSV |
| GET | `/products/options/create` | Cookie / Bearer JWT | `products.create` | Limited company-scoped product creation choices and product custom field settings. |
| GET | `/products/options/list` | Cookie / Bearer JWT | `products.view` | Limited category, brand and unit choices and product custom field settings. |
| GET | `/products/reports/expired` | Cookie / Bearer JWT | `products.expired.view`; export=1: `products.export` | Get expired products report |
| GET | `/products/reports/low-stock/options` | Cookie / Bearer JWT | `products.low-stock.view` | Get low stock report filter choices |
| GET | `/products/reports/low-stock` | Cookie / Bearer JWT | `products.low-stock.view` | Get low stock products report |
| DELETE | `/products/{id}` | Cookie / Bearer JWT | `products.delete` | Delete product |
| GET | `/products/{id}` | Cookie / Bearer JWT | `products.view` | Get product by ID |
| PUT | `/products/{id}` | Cookie / Bearer JWT | `products.update` | Update product |
| GET | `/products` | Cookie / Bearer JWT | `products.view`; export=1: `products.export` | Get all products |
| POST | `/products` | Cookie / Bearer JWT | `products.create` | Create product |

### Profile

Logged-in user profile APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| PUT | `/profile/password` | Cookie / Bearer JWT | — | Change profile password |
| GET | `/profile` | Cookie / Bearer JWT | — | Get logged-in profile |
| PUT | `/profile` | Cookie / Bearer JWT | `profile.update` | Update logged-in profile |

### Promo

Coupon, gift card and discount APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/promo/coupons/{id}` | Cookie / Bearer JWT | `promo.coupons.delete` | Delete coupon |
| PUT | `/promo/coupons/{id}` | Cookie / Bearer JWT | `promo.coupons.update` | Update coupon |
| GET | `/promo/coupons` | Cookie / Bearer JWT | `promo.coupons.view` | Get coupons |
| POST | `/promo/coupons` | Cookie / Bearer JWT | `promo.coupons.create` | Create coupon |
| GET | `/promo/discounts/options` | Cookie / Bearer JWT | (`promo.discounts.create` OR `promo.discounts.update`) | Get discount target choices |
| DELETE | `/promo/discounts/{id}` | Cookie / Bearer JWT | `promo.discounts.delete` | Delete discount |
| PUT | `/promo/discounts/{id}` | Cookie / Bearer JWT | `promo.discounts.update` | Update discount |
| GET | `/promo/discounts` | Cookie / Bearer JWT | `promo.discounts.view` | Get discounts |
| POST | `/promo/discounts` | Cookie / Bearer JWT | `promo.discounts.create` | Create discount |
| DELETE | `/promo/gift-cards/{id}` | Cookie / Bearer JWT | `promo.gift-cards.delete` | Delete gift card |
| PUT | `/promo/gift-cards/{id}` | Cookie / Bearer JWT | `promo.gift-cards.update` | Update gift card |
| GET | `/promo/gift-cards` | Cookie / Bearer JWT | `promo.gift-cards.view` | Get gift cards |
| POST | `/promo/gift-cards` | Cookie / Bearer JWT | `promo.gift-cards.create` | Create gift card |

### Purchases

Purchase management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/purchases/landed-costs/options` | Cookie / Bearer JWT | `purchases.landed-cost.view` | Get eligible purchases and landed-cost form options |
| POST | `/purchases/landed-costs/{id}/cancel` | Cookie / Bearer JWT | `purchases.landed-cost.manage` | Cancel a landed-cost draft |
| GET | `/purchases/landed-costs/{id}/export` | Cookie / Bearer JWT | `purchases.landed-cost.view` | Export landed-cost allocations |
| POST | `/purchases/landed-costs/{id}/post` | Cookie / Bearer JWT | `purchases.landed-cost.post` | Post landed costs to inventory and accounting |
| DELETE | `/purchases/landed-costs/{id}` | Cookie / Bearer JWT | `purchases.landed-cost.manage` | Delete a landed-cost draft |
| GET | `/purchases/landed-costs/{id}` | Cookie / Bearer JWT | `purchases.landed-cost.view` | Get landed-cost details |
| PUT | `/purchases/landed-costs/{id}` | Cookie / Bearer JWT | `purchases.landed-cost.manage` | Update a landed-cost draft |
| GET | `/purchases/landed-costs` | Cookie / Bearer JWT | `purchases.landed-cost.view` | List landed-cost records |
| POST | `/purchases/landed-costs` | Cookie / Bearer JWT | `purchases.landed-cost.manage` | Create a landed-cost draft |
| GET | `/purchases/options` | Cookie / Bearer JWT | `purchases.view` | Get purchase options |
| GET | `/purchases/orders/options` | Cookie / Bearer JWT | `purchases.orders.view` | Get purchase orders form choices |
| DELETE | `/purchases/orders/{id}` | Cookie / Bearer JWT | `purchases.orders.delete` | Delete purchase order |
| PUT | `/purchases/orders/{id}` | Cookie / Bearer JWT | `purchases.orders.update` | Update a company-scoped purchase order |
| GET | `/purchases/orders` | Cookie / Bearer JWT | `purchases.orders.view` | Get company-scoped purchase orders |
| POST | `/purchases/orders` | Cookie / Bearer JWT | `purchases.orders.create` | Create a company-scoped purchase order |
| GET | `/purchases/returns/options` | Cookie / Bearer JWT | `purchases.returns.view` | Get purchase returns form choices |
| POST | `/purchases/returns/{id}/complete` | Cookie / Bearer JWT | `purchases.returns.complete` | Atomically complete and reconcile a purchase return |
| DELETE | `/purchases/returns/{id}` | Cookie / Bearer JWT | `purchases.returns.delete` | Delete a non-completed purchase return |
| PUT | `/purchases/returns/{id}` | Cookie / Bearer JWT | `purchases.returns.update` | Update a pending company-scoped purchase return |
| GET | `/purchases/returns` | Cookie / Bearer JWT | `purchases.returns.view` | Get company-scoped purchase returns |
| POST | `/purchases/returns` | Cookie / Bearer JWT | `purchases.returns.create` | Create a validated company-scoped purchase return |
| DELETE | `/purchases/{id}` | Cookie / Bearer JWT | `purchases.delete` | Delete a non-received company-scoped purchase |
| PUT | `/purchases/{id}` | Cookie / Bearer JWT | `purchases.update` | Update a company-scoped purchase safely |
| GET | `/purchases` | Cookie / Bearer JWT | `purchases.view` | Get company-scoped purchases |
| POST | `/purchases` | Cookie / Bearer JWT | `purchases.create` | Create a validated company-scoped purchase |

### Reports

Reporting APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/reports/annual` | Cookie / Bearer JWT | `reports.annual.view` | Get annual report |
| GET | `/reports/customers` | Cookie / Bearer JWT | `reports.customers.view` | Get customer report |
| GET | `/reports/expenses` | Cookie / Bearer JWT | `reports.expenses.view` | Get expense report |
| GET | `/reports/incomes` | Cookie / Bearer JWT | `reports.incomes.view` | Get income report |
| GET | `/reports/inventory` | Cookie / Bearer JWT | `reports.inventory.view` | Get inventory report |
| GET | `/reports/invoices` | Cookie / Bearer JWT | `reports.invoices.view` | Get invoice report |
| GET | `/reports/options` | Cookie / Bearer JWT | (`reports.sales.view` OR `reports.purchases.view` OR `reports.inventory.view` OR `reports.invoices.view` OR `reports.suppliers.view` OR `reports.customers.view` OR `reports.products.view` OR `reports.expenses.view` OR `reports.incomes.view` OR `reports.taxes.view` OR `reports.profit-loss.view` OR `reports.annual.view`); reportKey=sales: `reports.sales.view`; reportKey=purchases: `reports.purchases.view`; reportKey=inventory: `reports.inventory.view`; reportKey=invoices: `reports.invoices.view`; reportKey=suppliers: `reports.suppliers.view`; reportKey=customers: `reports.customers.view`; reportKey=products: `reports.products.view`; reportKey=expenses: `reports.expenses.view`; reportKey=incomes: `reports.incomes.view`; reportKey=taxes: `reports.taxes.view`; reportKey=profit-loss: `reports.profit-loss.view`; reportKey=annual: `reports.annual.view` | Get report options |
| GET | `/reports/products` | Cookie / Bearer JWT | `reports.products.view` | Get product report |
| GET | `/reports/profit-loss` | Cookie / Bearer JWT | `reports.profit-loss.view` | Get profit loss report |
| GET | `/reports/purchases` | Cookie / Bearer JWT | `reports.purchases.view` | Get purchase report |
| GET | `/reports/sales` | Cookie / Bearer JWT | `reports.sales.view` | Get sales report |
| GET | `/reports/suppliers` | Cookie / Bearer JWT | `reports.suppliers.view` | Get supplier report |
| GET | `/reports/taxes` | Cookie / Bearer JWT | `reports.taxes.view` | Get tax report |
| GET | `/reports/{reportKey}/export` | Cookie / Bearer JWT | reportKey=sales: `reports.sales.view` AND `reports.sales.export`; reportKey=purchases: `reports.purchases.view` AND `reports.purchases.export`; reportKey=inventory: `reports.inventory.view` AND `reports.inventory.export`; reportKey=invoices: `reports.invoices.view` AND `reports.invoices.export`; reportKey=suppliers: `reports.suppliers.view` AND `reports.suppliers.export`; reportKey=customers: `reports.customers.view` AND `reports.customers.export`; reportKey=products: `reports.products.view` AND `reports.products.export`; reportKey=expenses: `reports.expenses.view` AND `reports.expenses.export`; reportKey=incomes: `reports.incomes.view` AND `reports.incomes.export`; reportKey=taxes: `reports.taxes.view` AND `reports.taxes.export`; reportKey=profit-loss: `reports.profit-loss.view` AND `reports.profit-loss.export`; reportKey=annual: `reports.annual.view` AND `reports.annual.export` | Export a filtered report |

### Roles & Permissions

Role and permission management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/roles/permissions` | Cookie / Bearer JWT | `roles.view` | List all available permissions grouped by module |
| POST | `/roles/{id}/clone` | Cookie / Bearer JWT | `roles.clone` | Clone a role with assignable permissions |
| DELETE | `/roles/{id}` | Cookie / Bearer JWT | `roles.delete` | Delete role |
| GET | `/roles/{id}` | Cookie / Bearer JWT | `roles.view` | Get role by ID |
| PUT | `/roles/{id}` | Cookie / Bearer JWT | `roles.update` | Update role and role permissions |
| GET | `/roles` | Cookie / Bearer JWT | `roles.view` | List roles with permissions |
| POST | `/roles` | Cookie / Bearer JWT | `roles.create` | Create role and assign permissions |

### Sales

Sales management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/sales/dashboard` | Cookie / Bearer JWT | `sales.view` | Get sales dashboard |
| GET | `/sales/invoices` | Cookie / Bearer JWT | `sales.view` | Get invoices |
| GET | `/sales/online-orders` | Cookie / Bearer JWT | `sales.view` | Get online orders |
| GET | `/sales/pos-orders` | Cookie / Bearer JWT | `sales.view` | Get POS orders |
| GET | `/sales/pos/multi-payment-support` | Cookie / Bearer JWT | `sales.view` | Get POS multi-payment support data |
| GET | `/sales/pos/return-exchange` | Cookie / Bearer JWT | `sales.view` | Get POS return exchange data |
| GET | `/sales/pos/split-hold-bills` | Cookie / Bearer JWT | `sales.view` | Get POS split and hold bills |
| GET | `/sales/quotations` | Cookie / Bearer JWT | `sales.view` | Get quotations |
| GET | `/sales/returns` | Cookie / Bearer JWT | `sales.view` | Get sales returns |
| GET | `/sales/{id}/return-context` | Cookie / Bearer JWT | `sales.view` | Get partial-return and exchange context |
| POST | `/sales/{id}/return-exchange` | Cookie / Bearer JWT | `sales.return` | Process an atomic partial return or product exchange |
| POST | `/sales/{id}/return` | Cookie / Bearer JWT | `sales.return` | Safely return a completed sale |
| PATCH | `/sales/{id}/status` | Cookie / Bearer JWT | `sales.status.update` | Update sale status |
| GET | `/sales/{id}` | Cookie / Bearer JWT | `sales.view` | Get /sales/:id |

### Settings

Application settings APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/settings/cloudinary/usage` | Cookie / Bearer JWT | `settings.cloudinary.view` | Get Cloudinary usage dashboard |
| GET | `/settings/public/website` | Public (no JWT) | — | Get public website settings |
| GET | `/settings/runtime/{section}/{page}` | Cookie / Bearer JWT | (`settings.view` OR `settings.general.view` OR `settings.website.view` OR `settings.app.view` OR `settings.other.view`) | Get limited runtime settings |
| POST | `/settings/system/email/test` | Cookie / Bearer JWT | `settings.email.test` | Test company SMTP settings |
| DELETE | `/settings/{section}/{page}` | Cookie / Bearer JWT | normalized section=financial or section=system and page=currency: `settings.financial.update`; normalized section=general: `settings.general.update`; normalized section=website: `settings.website.update`; normalized section=app: `settings.app.update`; normalized section=other: `settings.other.update`; normalized section=system and page in (security, maintenance): `settings.system.update`; normalized section=system and page=audit-log: `settings.audit.update`; normalized section=system and page=backup: `settings.backup.update`; normalized section=system and page=email: `settings.email.update`; normalized section=system and page=cloudinary-usage: `settings.cloudinary.update`; remaining legacy settings pages: `settings.update` | Reset settings page |
| GET | `/settings/{section}/{page}` | Cookie / Bearer JWT | normalized section=financial or section=system and page=currency: `settings.financial.view`; normalized section=general: `settings.general.view`; normalized section=website: `settings.website.view`; normalized section=app: `settings.app.view`; normalized section=other: `settings.other.view`; normalized section=system and page in (security, maintenance): `settings.system.view`; normalized section=system and page=audit-log: `settings.audit.view`; normalized section=system and page=backup: `settings.backup.view`; normalized section=system and page=email: `settings.email.view`; normalized section=system and page=cloudinary-usage: `settings.cloudinary.view`; remaining legacy settings pages: `settings.view` | Get settings page |
| PUT | `/settings/{section}/{page}` | Cookie / Bearer JWT | normalized section=financial or section=system and page=currency: `settings.financial.update`; normalized section=general: `settings.general.update`; normalized section=website: `settings.website.update`; normalized section=app: `settings.app.update`; normalized section=other: `settings.other.update`; normalized section=system and page in (security, maintenance): `settings.system.update`; normalized section=system and page=audit-log: `settings.audit.update`; normalized section=system and page=backup: `settings.backup.update`; normalized section=system and page=email: `settings.email.update`; normalized section=system and page=cloudinary-usage: `settings.cloudinary.update`; remaining legacy settings pages: `settings.update` | Update settings page |
| GET | `/settings` | Cookie / Bearer JWT | `settings.view` | Get all settings |

### Stock

Stock management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/stock/adjustments/options` | Cookie / Bearer JWT | `stock.adjustments.view` | Get company-scoped stock adjustment options |
| DELETE | `/stock/adjustments/{id}` | Cookie / Bearer JWT | `stock.adjustments.delete` | Reverse and delete a stock adjustment |
| PUT | `/stock/adjustments/{id}` | Cookie / Bearer JWT | `stock.adjustments.update` | Safely edit a stock adjustment |
| GET | `/stock/adjustments` | Cookie / Bearer JWT | `stock.adjustments.view` | List stock adjustment history |
| POST | `/stock/adjustments` | Cookie / Bearer JWT | `stock.adjustments.create` | Create a transactional stock adjustment |
| GET | `/stock/batches/expiring` | Cookie / Bearer JWT | `stock.batches.view` | List batches expiring within a date window |
| GET | `/stock/batches/options` | Cookie / Bearer JWT | `stock.batches.view`; (`stock.batches.create` OR `stock.batches.update`) | Get batches reference choices |
| DELETE | `/stock/batches/{id}` | Cookie / Bearer JWT | `stock.batches.delete` | Archive a stock batch |
| PUT | `/stock/batches/{id}` | Cookie / Bearer JWT | `stock.batches.update` | Update a stock batch |
| GET | `/stock/batches` | Cookie / Bearer JWT | `stock.batches.view` | List product stock batches |
| POST | `/stock/batches` | Cookie / Bearer JWT | `stock.batches.create` | Create or increment a stock batch |
| GET | `/stock/counts/options` | Cookie / Bearer JWT | `stock.count.view` | Get physical stock count location options |
| POST | `/stock/counts/{id}/approve` | Cookie / Bearer JWT | `stock.count.approve` | Approve a submitted physical count |
| POST | `/stock/counts/{id}/cancel` | Cookie / Bearer JWT | `stock.count.cancel` | Cancel an editable physical count |
| GET | `/stock/counts/{id}/export` | Cookie / Bearer JWT | `stock.count.view` AND `stock.count.export` | Export a physical count sheet |
| PUT | `/stock/counts/{id}/items/{itemId}` | Cookie / Bearer JWT | `stock.count.record` | Record a counted quantity and variance reason |
| POST | `/stock/counts/{id}/items` | Cookie / Bearer JWT | `stock.count.record` | Add unexpected stock to an editable count |
| POST | `/stock/counts/{id}/post` | Cookie / Bearer JWT | `stock.count.post` | Post approved count variances and reconcile inventory |
| POST | `/stock/counts/{id}/reopen` | Cookie / Bearer JWT | `stock.count.reopen` | Return a submitted or approved count for correction |
| POST | `/stock/counts/{id}/scan` | Cookie / Bearer JWT | `stock.count.record` | Count a snapshot item by batch, SKU or item-code scan |
| POST | `/stock/counts/{id}/start` | Cookie / Bearer JWT | `stock.count.record` | Start a draft physical count |
| POST | `/stock/counts/{id}/submit` | Cookie / Bearer JWT | `stock.count.submit` | Submit a fully counted session for approval |
| GET | `/stock/counts/{id}` | Cookie / Bearer JWT | `stock.count.view` | Get one physical stock count with paginated items and audit events |
| GET | `/stock/counts` | Cookie / Bearer JWT | `stock.count.view` | List physical stock count sessions |
| POST | `/stock/counts` | Cookie / Bearer JWT | `stock.count.create` | Create an inventory snapshot for a physical stock count |
| GET | `/stock/integrity` | Cookie / Bearer JWT | `stock.view` | Get stock integrity report |
| GET | `/stock/manage/options` | Cookie / Bearer JWT | `stock.manage.view` | Get manage reference choices |
| DELETE | `/stock/manage/{id}` | Cookie / Bearer JWT | `products.delete` | Delete a product from Manage Stock |
| PUT | `/stock/manage/{id}` | Cookie / Bearer JWT | `products.update` AND `stock.manage.update` | Update a product from Manage Stock |
| GET | `/stock/manage` | Cookie / Bearer JWT | `stock.manage.view` | Get manage stock list |
| POST | `/stock/manage` | Cookie / Bearer JWT | `products.create` | Create a product from Manage Stock |
| GET | `/stock/transfers/options` | Cookie / Bearer JWT | `stock.transfers.view` AND `stock.transfers.create` | Get company-scoped stock transfer options |
| DELETE | `/stock/transfers/{id}` | Cookie / Bearer JWT | `stock.delete` | Reject deletion of a posted stock transfer |
| PUT | `/stock/transfers/{id}` | Cookie / Bearer JWT | `stock.transfer` | Reject mutation of a posted stock transfer |
| GET | `/stock/transfers` | Cookie / Bearer JWT | `stock.transfers.view` | Get stock transfers |
| POST | `/stock/transfers` | Cookie / Bearer JWT | `stock.transfers.create` | Create an immutable batch-backed stock transfer |
| GET | `/stock/valuation/options` | Cookie / Bearer JWT | `stock.valuation.view` | Get stock valuation category filters |
| POST | `/stock/valuation/{id}/revalue` | Cookie / Bearer JWT | `stock.valuation.revalue` | Revalue product inventory cost |
| DELETE | `/stock/valuation/{id}` | Cookie / Bearer JWT | `products.delete` | Stock Valuation delete is disabled |
| PUT | `/stock/valuation/{id}` | Cookie / Bearer JWT | `stock.valuation.revalue` | Revalue product cost from Stock Valuation |
| GET | `/stock/valuation` | Cookie / Bearer JWT | `stock.valuation.view` | Get stock valuation |
| POST | `/stock/valuation` | Cookie / Bearer JWT | `products.create` | Stock Valuation create is disabled |

### Stock Alert Settings

Stock alert settings APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| POST | `/stock-alert-settings/generate-notifications` | Cookie / Bearer JWT | `stock.alerts.generate` | Generate low-stock and expiry notifications |
| GET | `/stock-alert-settings/options` | Cookie / Bearer JWT | `stock.alerts.view` | Get stock alert location filters |
| PUT | `/stock-alert-settings/{id}` | Cookie / Bearer JWT | `stock.alerts.update` | Update stock alert setting |
| GET | `/stock-alert-settings` | Cookie / Bearer JWT | `stock.alerts.view` | Get stock alert settings |

### Stores

Store management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/stores/{id}` | Cookie / Bearer JWT | `stores.delete` | Delete store |
| GET | `/stores/{id}` | Cookie / Bearer JWT | `stores.view` | Get store by ID |
| PUT | `/stores/{id}` | Cookie / Bearer JWT | `stores.update` | Update store |
| GET | `/stores` | Cookie / Bearer JWT | `stores.view` | Get all stores |
| POST | `/stores` | Cookie / Bearer JWT | `stores.create` | Create store |

### Sub Categories

Sub category management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/sub-categories/options` | Cookie / Bearer JWT | `subCategories.view` | Limited company-scoped category choices. |
| DELETE | `/sub-categories/{id}` | Cookie / Bearer JWT | `subCategories.delete` | Delete sub category |
| GET | `/sub-categories/{id}` | Cookie / Bearer JWT | `subCategories.view` | Get sub category by ID |
| PUT | `/sub-categories/{id}` | Cookie / Bearer JWT | `subCategories.update` | Update sub category |
| GET | `/sub-categories` | Cookie / Bearer JWT | `subCategories.view` | Get all sub categories |
| POST | `/sub-categories` | Cookie / Bearer JWT | `subCategories.create` | Create sub category |

### Super Admin

Super admin SaaS, company, package, domain, transaction, system overview and activity log APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/super-admin/activity-log/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Delete super admin activity log entry |
| GET | `/super-admin/activity-log` | Cookie / Bearer JWT | `superadmin.view` | Get super admin activity log |
| PATCH | `/super-admin/companies/{id}/lifecycle` | Cookie / Bearer JWT | `superadmin.manage` | Suspend or reactivate a company |
| POST | `/super-admin/companies/{id}/owner/reset-password` | Cookie / Bearer JWT | `superadmin.manage` | Reset designated company owner password |
| PUT | `/super-admin/companies/{id}/owner` | Cookie / Bearer JWT | `superadmin.manage` | Transfer designated company ownership |
| DELETE | `/super-admin/companies/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Archive company |
| GET | `/super-admin/companies/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Get company by ID |
| PUT | `/super-admin/companies/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Update company |
| GET | `/super-admin/companies` | Cookie / Bearer JWT | `superadmin.manage` | Get company list for super admin |
| POST | `/super-admin/companies` | Cookie / Bearer JWT | `superadmin.manage` | Create company |
| GET | `/super-admin/dashboard` | Cookie / Bearer JWT | `superadmin.view` | Get super admin dashboard |
| DELETE | `/super-admin/domains/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Delete domain |
| GET | `/super-admin/domains/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Get domain by ID |
| PUT | `/super-admin/domains/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Update domain |
| GET | `/super-admin/domains` | Cookie / Bearer JWT | `superadmin.manage` | Get domain list |
| POST | `/super-admin/domains` | Cookie / Bearer JWT | `superadmin.manage` | Create domain |
| GET | `/super-admin/overview` | Cookie / Bearer JWT | `superadmin.view` | Get super admin system overview |
| DELETE | `/super-admin/packages/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Delete package |
| GET | `/super-admin/packages/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Get package by ID |
| PUT | `/super-admin/packages/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Update package |
| GET | `/super-admin/packages` | Cookie / Bearer JWT | `superadmin.manage` | Get package list |
| POST | `/super-admin/packages` | Cookie / Bearer JWT | `superadmin.manage` | Create package |
| GET | `/super-admin/reports/companies/{id}` | Cookie / Bearer JWT | `superadmin.view` | Get company subscription and payment history analytics |
| GET | `/super-admin/reports/export` | Cookie / Bearer JWT | `superadmin.view` | Export a filtered super admin report as CSV |
| GET | `/super-admin/reports` | Cookie / Bearer JWT | `superadmin.view` | Get super admin analytics report |
| POST | `/super-admin/subscriptions/reconcile` | Cookie / Bearer JWT | `superadmin.manage` | Reconcile subscription lifecycle |
| POST | `/super-admin/subscriptions/{id}/activate` | Cookie / Bearer JWT | `superadmin.manage` | Activate a paid subscription |
| PATCH | `/super-admin/subscriptions/{id}/cancel` | Cookie / Bearer JWT | `superadmin.manage` | Cancel a subscription |
| POST | `/super-admin/subscriptions/{id}/renew` | Cookie / Bearer JWT | `superadmin.manage` | Renew a subscription |
| GET | `/super-admin/subscriptions` | Cookie / Bearer JWT | `superadmin.manage` | Get subscriptions dashboard data |
| DELETE | `/super-admin/transactions/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Delete purchase transaction |
| GET | `/super-admin/transactions/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Get purchase transaction by ID |
| PUT | `/super-admin/transactions/{id}` | Cookie / Bearer JWT | `superadmin.manage` | Update purchase transaction |
| GET | `/super-admin/transactions` | Cookie / Bearer JWT | `superadmin.manage` | Get purchase transaction list |
| POST | `/super-admin/transactions` | Cookie / Bearer JWT | `superadmin.manage` | Create purchase transaction |

### Suppliers

Supplier management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/suppliers/{id}` | Cookie / Bearer JWT | `suppliers.delete` | Delete supplier |
| GET | `/suppliers/{id}` | Cookie / Bearer JWT | `suppliers.view` | Get supplier by ID |
| PUT | `/suppliers/{id}` | Cookie / Bearer JWT | `suppliers.update` | Update supplier |
| GET | `/suppliers` | Cookie / Bearer JWT | `suppliers.view` | Get all suppliers |
| POST | `/suppliers` | Cookie / Bearer JWT | `suppliers.create` | Create supplier |

### Topbar Messages

Header message APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| GET | `/topbar/message-recipients` | Cookie / Bearer JWT | `messages.view` AND `messages.send-others` | Search company users who can receive messages |
| PUT | `/topbar/messages/{id}/read` | Cookie / Bearer JWT | `messages.view` AND `messages.read` | Mark message as read |
| DELETE | `/topbar/messages/{id}` | Cookie / Bearer JWT | `messages.view` AND `messages.delete` | Delete message |
| GET | `/topbar/messages` | Cookie / Bearer JWT | `messages.view` | List topbar messages |
| POST | `/topbar/messages` | Cookie / Bearer JWT | `messages.view`; (`messages.send-self` OR `messages.send-others`) | Create topbar message |

### Topbar Notifications

Header notification APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| PUT | `/topbar/notifications/read-all` | Cookie / Bearer JWT | `notifications.view` AND `notifications.read-all` | Mark all notifications as read |
| PUT | `/topbar/notifications/{id}/read` | Cookie / Bearer JWT | `notifications.view` AND `notifications.read` | Mark notification as read |
| DELETE | `/topbar/notifications/{id}` | Cookie / Bearer JWT | `notifications.view`; (`notifications.delete` OR `notifications.dismiss`) | Delete notification |
| GET | `/topbar/notifications` | Cookie / Bearer JWT | — | List topbar notifications |
| POST | `/topbar/notifications` | Cookie / Bearer JWT | `notifications.view`; (`notifications.send-self` OR `notifications.send-others`) | Create topbar notification |

### Units

Unit management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/units/{id}` | Cookie / Bearer JWT | `units.delete` | Delete unit |
| GET | `/units/{id}` | Cookie / Bearer JWT | `units.view` | Get unit by ID |
| PUT | `/units/{id}` | Cookie / Bearer JWT | `units.update` | Update unit |
| GET | `/units` | Cookie / Bearer JWT | `units.view` | Get all units |
| POST | `/units` | Cookie / Bearer JWT | `units.create` | Create unit |

### Users

User management and role assignment APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/users/{id}` | Cookie / Bearer JWT | `users.status.deactivate` | Delete or deactivate user |
| GET | `/users/{id}` | Cookie / Bearer JWT | `users.view` | Get user by ID |
| PUT | `/users/{id}` | Cookie / Bearer JWT | `users.update` | Update user and assign role/status |
| GET | `/users` | Cookie / Bearer JWT | `users.view` | List users |
| POST | `/users` | Cookie / Bearer JWT | `users.create` | Create user |

### Warehouses

Warehouse management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports.

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/warehouses/{id}` | Cookie / Bearer JWT | `warehouses.delete` | Delete warehouse |
| GET | `/warehouses/{id}` | Cookie / Bearer JWT | `warehouses.view` | Get warehouse by ID |
| PUT | `/warehouses/{id}` | Cookie / Bearer JWT | `warehouses.update` | Update warehouse |
| GET | `/warehouses` | Cookie / Bearer JWT | `warehouses.view` | Get all warehouses |
| POST | `/warehouses` | Cookie / Bearer JWT | `warehouses.create` | Create warehouse |

### Warranties

Warranty management APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| DELETE | `/warranties/{id}` | Cookie / Bearer JWT | `warranties.delete` | Delete warranty |
| GET | `/warranties/{id}` | Cookie / Bearer JWT | `warranties.view` | Get warranty by ID |
| PUT | `/warranties/{id}` | Cookie / Bearer JWT | `warranties.update` | Update warranty |
| GET | `/warranties` | Cookie / Bearer JWT | `warranties.view` | Get all warranties |
| POST | `/warranties` | Cookie / Bearer JWT | `warranties.create` | Create warranty |

### Manufacturing

Company-scoped bills of material, FEFO/FIFO material planning and replanning, assembly, atomic completion and controlled latest-run reversal APIs

| Method | Endpoint | Authentication | Route permission gates | Summary |
|---|---|---|---|---|
| POST | `/manufacturing/boms/{id}/activate` | Cookie / Bearer JWT | `manufacturing.bom.activate` | Activate a BOM revision |
| POST | `/manufacturing/boms/{id}/archive` | Cookie / Bearer JWT | `manufacturing.bom.archive` | Archive a BOM revision |
| DELETE | `/manufacturing/boms/{id}` | Cookie / Bearer JWT | `manufacturing.bom.delete` | Delete an unused draft BOM |
| GET | `/manufacturing/boms/{id}` | Cookie / Bearer JWT | `manufacturing.bom.view` | Get a BOM revision |
| PUT | `/manufacturing/boms/{id}` | Cookie / Bearer JWT | `manufacturing.bom.update` | Update a draft BOM revision |
| GET | `/manufacturing/boms` | Cookie / Bearer JWT | `manufacturing.bom.view` | List bill-of-material revisions |
| POST | `/manufacturing/boms` | Cookie / Bearer JWT | `manufacturing.bom.create` | Create a draft bill of material |
| GET | `/manufacturing/options` | Cookie / Bearer JWT | (`manufacturing.bom.view` OR `manufacturing.order.view`) | Get manufacturing products, active BOMs and locations |
| POST | `/manufacturing/orders/{id}/cancel` | Cookie / Bearer JWT | `manufacturing.order.cancel` | Cancel a draft or released manufacturing order |
| POST | `/manufacturing/orders/{id}/complete` | Cookie / Bearer JWT | `manufacturing.complete` | Post a full or partial manufacturing completion |
| POST | `/manufacturing/orders/{id}/completions/{completionId}/reverse` | Cookie / Bearer JWT | `manufacturing.reverse` | Reverse the latest manufacturing production run |
| GET | `/manufacturing/orders/{id}/export` | Cookie / Bearer JWT | `manufacturing.order.view` AND `manufacturing.order.export` | Export manufacturing material allocations |
| POST | `/manufacturing/orders/{id}/release` | Cookie / Bearer JWT | `manufacturing.order.release` | Release and plan manufacturing materials |
| POST | `/manufacturing/orders/{id}/replan-materials` | Cookie / Bearer JWT | `manufacturing.order.replan` | Replan remaining manufacturing materials |
| DELETE | `/manufacturing/orders/{id}` | Cookie / Bearer JWT | `manufacturing.order.delete` | Delete a draft manufacturing order |
| GET | `/manufacturing/orders/{id}` | Cookie / Bearer JWT | `manufacturing.order.view` | Get manufacturing order details |
| GET | `/manufacturing/orders` | Cookie / Bearer JWT | `manufacturing.order.view` | List manufacturing orders |
| POST | `/manufacturing/orders` | Cookie / Bearer JWT | `manufacturing.order.create` | Create a manufacturing order |

## Source files

- OpenAPI paths and schemas: `backend/src/docs/api.docs.js`
- Swagger configuration: `backend/src/config/swagger.js`
- Generated route access metadata: `backend/src/docs/route-access.generated.json`
- Synchronization: `node backend/scripts/sync-api-docs.js --write` (from repository root)
- Check without changes: `node backend/scripts/sync-api-docs.js --check`
- Route/documentation coverage test: `backend/tests/critical/api-docs-route-coverage.test.js`
