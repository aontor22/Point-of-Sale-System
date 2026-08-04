# Point of Sale System — Full Source Audit (Build 49)

**Audit date:** 3 August 2026 (Asia/Dhaka)  
**Deployment checked:** `https://point-of-sale-system-hazel.vercel.app/`  
**Uploaded source:** `Point-of-Sale-System-main(49).zip`

## 1. Executive result

The public Vercel deployment is reachable, and the uploaded project is structurally consistent. The route/OpenAPI integrity checker passes, all backend test files pass after loading test-only dependency shims, and the frontend API-service scan found no genuinely missing backend route. Five concrete defects were fixed in this audited build.

This was a **source, route-contract, permission, and automated-test audit**. A real authenticated click-through against the production database could not be completed because the execution sandbox cannot resolve the production hostname from Chromium and does not provide an interactive browser session. Therefore, production CRUD side effects and visual rendering under real data remain deployment-level checks.

## 2. Coverage inventory

- Backend modules: **35**
- Frontend page files: **116**
- Express API operations: **390**
- OpenAPI operations: **390**
- OpenAPI unique paths: **267**
- Prisma models: **93**
- Prisma migrations: **26**
- Backend automated tests after regression additions: **309 passed, 0 failed**
- Frontend API calls scanned: **358 total / 349 unique**
- Structurally missing backend endpoints: **0**
  - Two dynamic dispatch patterns (`/reports/${reportKey}` and `/finance/fiscal-periods/${id}/${action}`) initially look unmatched to a regex scanner, but resolve to explicit report routes and the `close`, `reopen`, and `lock` routes.

## 3. Fixes applied

### F-01 — Frontend Super Admin privilege escalation

**Severity:** Critical  
**File:** `src/utils/permissions.js`

Previously, any role name containing `super`, or any user having only `superadmin.view` / `superadmin.manage`, was treated as a global Super Admin. Since `hasPermission()` short-circuits for Super Admin, a read-only role could see every frontend action.

**Fix:** Super Admin bypass now requires an explicit Super Admin role identity or wildcard permission (`*` / `all`). Normal granular permissions remain granular.

### F-02 — Stock Batches menu/route permission mismatch

**Severity:** High  
**Files:** `src/utils/permissions.js`, `src/App.jsx`

The protected route requires `stock.batch`, while the sidebar permission resolver fell back to `stock.view`. Some roles could see the menu and then receive a denied page.

**Fix:** Added exact mapping: `/stock/batches` → `stock.batch`.

### F-03 — Maintenance expected end time was lost

**Severity:** Medium  
**Files:** `backend/src/middleware/auth.middleware.js`, `src/lib/api.js`

Backend returns `data.maintenanceEndTime`, but the frontend read top-level `endTime`. The maintenance page could not display the configured expected end time.

**Fix:** The interceptor now reads the nested backend field and keeps backward-compatible fallbacks.

### F-04 — Payment gateway falsely shown as Operational

**Severity:** High  
**File:** `backend/src/modules/superAdmin/superAdmin.controller.js`

The previous conditional returned `Operational` whether the gateway was configured or not.

**Fix:** Unconfigured gateway now returns `Not Configured` with warning tone.

### F-05 — Reliability and dead-action fixes

**Severity:** Medium  
**Files:** `backend/src/modules/superAdmin/superAdmin.controller.js`, `src/pages/inventory/Product.jsx`, `src/pages/inventory/logic/useProductsPage.js`

- Super Admin generic list page size is now capped at 100 and invalid page/limit values fall back safely.
- Empty company names are rejected during update.
- Deleting a nonexistent activity-log row now returns 404 instead of a false success.
- The Products page’s nonfunctional **Filters** button is now a working **Reset Filters** action. Its state-reset handler is kept in `useProductsPage.js` to preserve the project’s UI/logic separation.

## 4. Verification evidence

### Project integrity

`npm run check:project` passed:

- 138 backend JavaScript files passed syntax checking.
- 26 migrations and 93 Prisma models passed structural checks.
- 390 Express operations exactly matched 390 OpenAPI operations.

### Automated tests

The complete Node test run finished with:

- **309 tests**
- **309 passed**
- **0 failed**
- **0 skipped**

Five new regression tests protect the permission, maintenance, gateway-status, pagination, and reset-filter fixes.

> Environment note: package installation was blocked by the sandbox registry/DNS policy. Minimal local test-only shims for `jsonwebtoken`, `cloudinary`, and `xlsx` were used only to load the test graph; they are excluded from the delivered ZIP.

## 5. Important remaining findings

These are not silently changed because they require data-model or product-policy decisions.

### R-01 — Runtime database DDL in request path

**Severity:** High  
**Location:** `backend/src/modules/superAdmin/superAdmin.controller.js`, `ensureSuperAdminTables()`

Super Admin requests execute `CREATE TABLE IF NOT EXISTS` and index DDL at runtime. Prisma migrations already define these models. This can increase cold-start latency, require excessive production DB privileges, and allow schema drift.

**Recommended release:** remove runtime DDL after confirming every production environment has applied the corresponding migration. Keep migration deployment as the sole schema source.

### R-02 — Companies endpoint has unbounded full-table loading and N+1 revenue queries

**Severity:** High  
**Location:** `getCompanies()` and `formatCompanyForSuperAdmin()`

The endpoint loads every company, then runs a separate sales aggregate for every visible company. It ignores server-side page/search/status parameters, while the frontend filters and paginates in memory. This will become slow as tenant count grows.

**Recommended release:** add server-side pagination/filtering and compute revenue using one grouped query.

### R-03 — Subscription linkage uses company/package names instead of foreign keys

**Severity:** High  
**Locations:** `SuperAdminPurchaseTransaction` model and Super Admin subscription/company mapping

Transactions store `companyName` and `packageName` strings. Renaming a company/package or duplicate names can detach history or map it to the wrong record.

**Recommended release:** add nullable `companyId` and `packageId`, backfill them, then enforce relations.

### R-04 — Mixed currencies are aggregated as one revenue number

**Severity:** High  
**Location:** Super Admin transaction/subscription summaries

`amount` is summed without grouping or converting `currency`. USD and BDT records can be combined into a financially invalid total.

**Recommended release:** return totals grouped by currency, or convert through an explicit base-currency rate and show the rate timestamp.

### R-05 — Subscription fields are inferred incorrectly

**Severity:** Medium  
**Location:** `getSubscriptions()`

Billing cycle is inferred from whether the package name equals `Enterprise`; auto-renew is inferred from payment status. Neither field represents the actual package or renewal policy.

**Recommended release:** persist `billingCycle` and `autoRenew` explicitly, or join the package relation.

### R-06 — Company creation does not provision an owner/admin

**Severity:** Medium  
**Location:** `createCompany()`

Creating a company only creates the tenant record. It does not create or invite an owner/admin user, while the UI displays an owner fallback. A newly created company may be unusable until another workflow provisions a user.

### R-07 — Super Admin identifiers lack database uniqueness

**Severity:** Medium  
**Location:** Prisma models `SuperAdminPackage`, `SuperAdminDomain`, `SuperAdminPurchaseTransaction`

`packageCode`, `domain`, and `transactionNo` have indexes but no unique constraints. Duplicate business identifiers are possible.

### R-08 — Audit events are deletable

**Severity:** Medium / policy-dependent  
**Location:** Super Admin activity-log delete endpoint

Even with the corrected 404 behavior, permanent deletion weakens audit integrity. For compliance-sensitive deployments, replace deletion with retention rules, archive, or immutable append-only storage.

### R-09 — Super Admin Companies/Subscriptions UX remains client-heavy

**Severity:** Medium

- Companies and Subscriptions fetch all records before filtering/pagination.
- Some date/filter controls do not affect the request.
- Row checkboxes have no bulk operation.
- “Excel” export in the custom pages uses an HTML `.xls` technique; “PDF” uses browser print rather than a generated PDF file.
- Requests do not consistently abort stale responses.

The generic Super Admin table page is better connected, but exports only the currently loaded server page.

### R-10 — Production credential rotation

**Severity:** High operational recommendation

The Super Admin password was shared in chat. Rotate it after testing, invalidate active sessions, and use a temporary audit account for future reviews.

## 6. Module-level confidence matrix

| Area | Source/API contract | Automated coverage | Live production CRUD |
|---|---:|---:|---:|
| Authentication, cookies, lockout, logout | Pass | Pass | Not executed |
| Permissions and protected routes | Pass after fixes | Pass | Not executed |
| Products/categories/brands/units/warranty | Pass | Pass | Not executed |
| Stock/batches/adjustments/transfers/counts | Pass after mapping fix | Pass | Not executed |
| POS, promotions, returns/exchanges | Pass | Pass | Not executed |
| Purchases/orders/returns/landed cost | Pass | Pass | Not executed |
| Manufacturing | Pass | Pass | Not executed |
| Finance/accounting/tax/reconciliation/assets/budgets | Pass | Pass | Not executed |
| Reports and exports | Pass | Pass | Not executed |
| HRM/payroll | Pass | Pass | Not executed |
| Settings/maintenance/email/webhooks | Pass after maintenance fix | Pass | Not executed |
| Backup/Cloudinary | Pass | Pass with test-only loaders | Not executed |
| Super Admin dashboard/companies/packages/domains/transactions | Pass after fixes; remaining design risks listed | Regression + contract tests | Not executed |

## 7. Deployment commands

```bash
# Frontend
npm ci
npm run check:project
npm run build

# Backend
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm test
```

Do not copy any `node_modules` from this audit environment. Configure production environment variables in the hosting platforms, apply Prisma migrations before backend rollout, then deploy the frontend.

## 8. Files changed

1. `src/utils/permissions.js`
2. `src/lib/api.js`
3. `src/pages/inventory/Product.jsx`
4. `src/pages/inventory/logic/useProductsPage.js`
5. `backend/src/modules/superAdmin/superAdmin.controller.js`
6. `backend/tests/critical/superadmin-audit-regression.test.js` (new)
7. `POS49_FULL_AUDIT_REPORT.md` (new)
