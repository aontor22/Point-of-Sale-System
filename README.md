# Zensoft POS

A production-oriented, multi-tenant Point of Sale and business management platform built with React, Express, Prisma, and PostgreSQL.

The application covers POS checkout, FIFO inventory, sales, purchases, finance, HRM, reporting, role-based access control, company isolation, Cloudinary media storage, health monitoring, and protected backup workflows.

## Live Deployment

- Frontend (Primary): [pos.udoychowdhury.dev](https://pos.udoychowdhury.dev/)
- Backend (Primary): [api.udoychowdhury.dev](https://api.udoychowdhury.dev/)
- Readiness (Primary): [api.udoychowdhury.dev/api/health/ready](https://api.udoychowdhury.dev/api/health/ready)
- Frontend (Fallback): [point-of-sale-system-hazel.vercel.app](https://point-of-sale-system-hazel.vercel.app/)
- Backend (Fallback): [point-of-sale-system-edrw.onrender.com](https://point-of-sale-system-edrw.onrender.com/)
- Readiness (Fallback): [point-of-sale-system-edrw.onrender.com/api/health/ready](https://point-of-sale-system-edrw.onrender.com/api/health/ready)

Production API documentation is disabled by default. Run the backend locally to use Swagger at http://localhost:5000/api/docs.

## Architecture

~~~text
React/Vite frontend
        |
        | HTTPS + credentialed CORS
        v
Express REST API
        |
        +-- Prisma ORM --> PostgreSQL
        |
        +-- Cloudinary --> images and authenticated backups
~~~

The frontend and backend are stored in the same repository but are deployed from separate branches:

- **main**: frontend deployment through Vercel
- **zensoft-pos-backend**: backend deployment through Render

Automatic deployment requires the corresponding Vercel and Render Git integrations to be enabled.

## Main Features

### Sales and POS

- Multiple POS layouts with product search, category filtering, barcode/QR scanning, cart management, payments, and receipts
- Checkout promotion panel for coupon codes, company-configured discounts, category/product discounts, and gift-card payments
- Server-authoritative prices, tax, totals, promotion eligibility, coupon usage limits, and gift-card balances
- Atomic coupon usage, gift-card balance, stock, sale, and payment updates in one database transaction
- Online orders, POS orders, invoices, quotations, returns, and status management
- Offline POS cart draft and order queue with automatic retry after connectivity returns
- Client order IDs to prevent duplicate offline order submission
- Atomic stock guards that stop concurrent cashiers from overselling the final quantity
- FIFO product-batch allocation and stock movement tracking

### Inventory and Purchases

- Products, categories, sub-categories, brands, units, warranties, stores, and warehouses
- Product import, barcode/QR generation, expiry reporting, and low-stock reporting
- Stock management, adjustment, transfer, valuation, and alert settings
- Purchases, purchase orders, purchase returns, supplier records, and company-isolated queries

### Business Management

- Customers, suppliers, and billers
- Expenses, income, bank accounts, transfers, balance sheet, trial balance, cash flow, and account statements
- Employees, departments, designations, shifts, attendance, leave, holidays, and payroll
- Coupon, gift-card, and discount management with active dates, usage limits, purchase minimums, caps, and category/product targets
- Sales, purchase, inventory, invoice, customer, supplier, product, tax, and profit/loss reports
- Currency and localization settings

### Administration

- User, role, and permission management
- Frontend route, menu, and action-level permission checks
- Backend authentication and permission middleware
- Company-scoped data access for multi-tenant isolation
- Audit logs and topbar notifications
- Super Admin company, package, subscription, domain, transaction, and activity management
- System settings, Cloudinary usage monitoring, backup settings, and operational health details

### Media and Backups

- Company-scoped Cloudinary folders
- Managed images for products, customers, suppliers, billers, warehouses, brands, sub-categories, users, profiles, and employees
- Secure import of public remote image URLs
- Dry-run-first migration tools for legacy Base64 images and external image URLs
- Manual company backup export and restore compatibility preview
- Scheduled authenticated Cloudinary backups with retention and temporary download links

## Security and Reliability

- JWT is stored in a server-issued HttpOnly cookie instead of browser localStorage
- Secure and SameSite cookie controls for local and cross-site deployments
- Trusted-Origin validation for cookie-authenticated POST, PUT, PATCH, and DELETE requests
- Credentialed CORS restricted to the configured frontend origin(s)
- Bearer-token fallback remains available for trusted API clients
- Login and login-preview rate limiting
- Configurable account lockout after repeated failed logins
- Constant-work password comparison for unknown accounts
- Zod validation for authentication input
- Helmet security headers
- Role and permission enforcement on protected APIs
- Company-scoped database operations and backup isolation
- Audit logging for authentication and important business actions
- SSRF-resistant remote image import with protocol, address, redirect, timeout, size, MIME, and file-signature validation
- Production Swagger guard
- Removed development-only protected-test and permission-test routes
- Atomic product and batch stock decrements return conflict instead of allowing negative inventory
- Client-supplied POS price, tax, shipping, or discount values are ignored; checkout totals are calculated by the backend
- Operational ID fields use PostgreSQL foreign keys so tenant, creator, employee, account, promotion, and sale links are enforced and visible in schema tools
- Database pool and timeout controls
- Liveness, readiness, and protected detailed health endpoints

HttpOnly cookies reduce the risk of JavaScript stealing the JWT, but they do not make an application completely XSS-proof. Input handling, dependency updates, CSP/security headers, and permission checks remain important.

## Technology Stack

### Frontend

- React 19
- Vite 7
- React Router DOM 7
- Tailwind CSS 4
- Axios
- Radix UI and Material UI
- Recharts and MUI X Charts
- jsPDF and jsPDF AutoTable
- SheetJS and ExcelJS
- QR code, barcode, and camera scanning tools
- Service worker and web app manifest

### Backend

- Node.js and Express 5
- Prisma ORM 7
- PostgreSQL
- JSON Web Token and bcrypt
- Zod
- Cloudinary
- Multer
- Swagger/OpenAPI
- Helmet, CORS, Morgan, and cookie-parser
- PDFKit, ExcelJS, QR code, and barcode tools
- Node's built-in test runner

## Project Structure

~~~text
Point-of-Sale-System-main/
├── .github/
│   └── workflows/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   ├── docs/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── routes/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── critical/
│   │   └── helpers/
│   └── package.json
├── frontend/
│   ├── public/
│   │   ├── icons/
│   │   ├── manifest.webmanifest
│   │   └── sw.js
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── data/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── components.json
│   ├── index.html
│   └── jsconfig.json
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── migrations/
│   └── operations/
├── scripts/
├── tests/
│   └── e2e/
├── .env.example
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
~~~

The root package remains the frontend build/orchestration package, while all browser application files live under `frontend/`. Vite is configured with `frontend/` as its application root and still emits the production build to the repository-level `dist/` directory, so the existing Vercel output path remains unchanged.

## Prerequisites

- Node.js 22 recommended
- npm
- PostgreSQL database
- Cloudinary account for production media uploads and scheduled backups

## Installation

### 1. Clone the repository

~~~bash
git clone <repository-url>
cd Point-of-Sale-System-main
~~~

### 2. Install frontend dependencies

~~~bash
npm ci
~~~

### 3. Install backend dependencies

~~~bash
npm --prefix backend ci
~~~

Use npm install instead of npm ci only when intentionally changing dependencies or lockfiles.

## Environment Configuration

Never commit a real .env file. The repository ignores environment files while retaining .env.example.

### Frontend

Create a .env file in the project root:

~~~env
VITE_API_URL=http://localhost:5000/api
~~~

VITE_API_URL must include the /api suffix.

### Backend: local development

Create backend/.env:

~~~env
PORT=5000
NODE_ENV=development

DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
DATABASE_POOL_MAX=5
DATABASE_CONNECTION_TIMEOUT_MS=10000
DATABASE_QUERY_TIMEOUT_MS=20000
DATABASE_IDLE_TIMEOUT_MS=30000

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173

AUTH_LOGIN_RATE_WINDOW_MS=900000
AUTH_LOGIN_RATE_MAX=30
AUTH_PREVIEW_RATE_WINDOW_MS=300000
AUTH_PREVIEW_RATE_MAX=20

AUTH_COOKIE_NAME=zensoft_pos_token
AUTH_COOKIE_SAME_SITE=lax
AUTH_COOKIE_SECURE=false
AUTH_COOKIE_MAX_AGE_MS=604800000
AUTH_COOKIE_DOMAIN=

TRUST_PROXY_HOPS=0
ENABLE_API_DOCS=true

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_FOLDER_PREFIX=zensoft-pos
CLOUDINARY_REQUIRED=false
CLOUDINARY_MAX_IMAGE_BYTES=10485760
CLOUDINARY_UPLOAD_TIMEOUT_MS=60000
CLOUDINARY_ADMIN_TIMEOUT_MS=15000
CLOUDINARY_REMOTE_IMAGE_TIMEOUT_MS=15000
CLOUDINARY_REMOTE_IMAGE_MAX_REDIRECTS=3

SERVICE_NAME=zensoft-pos-api
APP_VERSION=
HEALTH_CHECK_TIMEOUT_MS=5000

BACKUP_MAX_FILE_BYTES=26214400
BACKUP_UPLOAD_TIMEOUT_MS=120000
BACKUP_DOWNLOAD_URL_TTL_SECONDS=300
BACKUP_SCHEDULER_MAX_COMPANIES=25
~~~

Cloudinary credentials may be left empty for development checks that do not upload media. Image upload endpoints require valid server-side Cloudinary configuration.

### Backend: Render production

The important production values are:

~~~env
NODE_ENV=production
DATABASE_URL=<production-postgresql-url>
JWT_SECRET=<long-random-production-secret>
JWT_EXPIRES_IN=7d

FRONTEND_URL=https://pos.udoychowdhury.dev,https://point-of-sale-system-hazel.vercel.app
TRUST_PROXY_HOPS=1

AUTH_COOKIE_NAME=zensoft_pos_token
AUTH_COOKIE_SAME_SITE=none
AUTH_COOKIE_SECURE=true
AUTH_COOKIE_MAX_AGE_MS=604800000
AUTH_COOKIE_DOMAIN=

ENABLE_API_DOCS=false

CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_API_SECRET=<api-secret>
CLOUDINARY_FOLDER_PREFIX=zensoft-pos
CLOUDINARY_REQUIRED=true
~~~

Do not add a trailing slash to FRONTEND_URL. Separate multiple allowed origins with commas and no spaces. Leave AUTH_COOKIE_DOMAIN empty so cross-domain cookies work on both the custom domain and the fallback vercel.app / onrender.com domains.

## Database Setup

Generate the Prisma client:

~~~bash
npm --prefix backend run prisma:generate
~~~

Apply migrations in local development:

~~~bash
npm --prefix backend run prisma:migrate
~~~

Apply committed migrations in production:

~~~bash
npm --prefix backend run migrate:deploy
~~~

The `20260721120000_connect_operational_relations_and_pos_promotions` migration adds the POS promotion fields, gift-card payment type, discount targets, and missing operational foreign keys. Its legacy-row constraints use PostgreSQL `NOT VALID`: new and updated rows are enforced immediately without making deployment fail on an old orphan row. Audit legacy data before validating those constraints manually.

Optional seed:

~~~bash
npm --prefix backend run seed
~~~

Review seed credentials and change or remove them before exposing a production environment.

Open Prisma Studio:

~~~bash
npm --prefix backend run prisma:studio
~~~

## Running Locally

Start the backend in one terminal:

~~~bash
npm --prefix backend run dev
~~~

Start the frontend in another terminal:

~~~bash
npm run dev
~~~

Local services:

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Swagger: http://localhost:5000/api/docs
- OpenAPI JSON: http://localhost:5000/api/docs.json

## Authentication Flow

1. POST /api/auth/login validates the credentials.
2. The backend signs an HS256 JWT and sends it as an HttpOnly cookie.
3. The response contains the user profile and permissions, but not the JWT.
4. Axios sends the cookie with API requests through withCredentials.
5. GET /api/auth/me validates and refreshes the frontend user state.
6. POST /api/auth/logout clears the cookie and cached frontend user profile.

Main authentication routes:

~~~text
GET  /api/auth/login-preview
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
~~~

The frontend may cache the non-secret user profile in localStorage for offline-friendly UI behavior. It removes legacy JWT values from localStorage.

## API Documentation

Swagger is available automatically when NODE_ENV is not production. Production documentation is available only when ENABLE_API_DOCS=true.

~~~text
GET /api/docs
GET /api/docs.json
~~~

Keep ENABLE_API_DOCS=false on the public production server unless documentation access is intentionally enabled and protected.

The project integrity check compares every Express operation with the OpenAPI paths and fails when an endpoint is missing or stale.

POS promotion flow:

~~~text
POST /api/pos/promotions/preview
POST /api/pos/orders
~~~

The preview endpoint validates the current cart, coupon/configured discount, and gift card without consuming them. The order endpoint validates everything again and consumes coupon usage and gift-card balance only when the completed sale transaction succeeds.

## Main API Groups

~~~text
/api/health
/api/auth
/api/dashboard
/api/stores
/api/warehouses
/api/categories
/api/sub-categories
/api/brands
/api/units
/api/warranties
/api/products
/api/sales
/api/purchases
/api/pos
/api/stock
/api/stock-alert-settings
/api/reports
/api/customers
/api/suppliers
/api/billers
/api/promo
/api/finance
/api/hrm
/api/users
/api/roles
/api/delete-account-requests
/api/currency
/api/settings
/api/topbar
/api/audit-logs
/api/super-admin
/api/profile
/api/backup
~~~

See `docs/API_DOCUMENTATION.md` or local Swagger for request and response details.

## Health Monitoring

~~~text
GET /api/health
GET /api/health/live
GET /api/health/ready
GET /api/health/details
~~~

- /health/live confirms that the Node process is responding.
- /health/ready checks database availability and required Cloudinary configuration.
- /health/details requires authentication and the settings.view permission.
- Health responses disable caching and do not expose secrets.

Recommended Render health-check path:

~~~text
/api/health/ready
~~~

## Cloudinary Media

New media is stored in company-scoped Cloudinary folders. Only the resulting URL is saved in PostgreSQL.

Supported entities include:

- Product
- Customer
- Supplier
- Biller
- Warehouse
- Brand
- SubCategory
- User and profile avatar
- Employee photo

The remote URL importer accepts only verified public images and rejects local, private, link-local, reserved, oversized, invalid, or unsafe responses.

### Legacy Base64 migration

Always create and verify a backup before applying a data migration.

Dry run:

~~~bash
npm --prefix backend run cloudinary:migrate-images:dry-run
~~~

One-record canary:

~~~bash
npm --prefix backend run cloudinary:migrate-images -- --models=product --max-records=1
~~~

Apply selected models:

~~~bash
npm --prefix backend run cloudinary:migrate-images -- --models=product,brand,subcategory --company-id=<COMPANY_ID>
~~~

### External URL migration

Dry run:

~~~bash
npm --prefix backend run cloudinary:migrate-external-urls:dry-run -- --company-id=<COMPANY_ID>
~~~

Apply one Product canary:

~~~bash
npm --prefix backend run cloudinary:migrate-external-urls -- --company-id=<COMPANY_ID> --models=product --max-records=1
~~~

Migration logs are generated under backend/migration-logs and must not be committed.

## Backup and Recovery

Manual and scheduled backup operations require the settings.update permission.

Available behavior:

- Company-scoped JSON export
- Restore compatibility and integrity preview
- Scheduled Hourly, Daily, Weekly, or Monthly backups
- Authenticated Cloudinary raw storage
- Configurable retention
- Temporary permission-protected download URLs
- Success and failure audit records

Check due backups without writing:

~~~bash
npm --prefix backend run backup:scheduled:dry-run
~~~

Run due backups:

~~~bash
npm --prefix backend run backup:scheduled
~~~

Run one configured company:

~~~bash
npm --prefix backend run backup:scheduled -- --company-id=<COMPANY_ID>
~~~

The current restore endpoint performs a compatibility preview; it does not automatically overwrite the live database.

## Verification and Tests

Install both dependency sets before the full verification:

~~~bash
npm ci
npm --prefix backend ci
~~~

Frontend preflight:

~~~bash
npm run preflight
~~~

Backend preflight:

~~~bash
npm --prefix backend run preflight
~~~

Project structure, backend syntax, Prisma migration, and API documentation parity:

~~~bash
npm run check:project
~~~

Backend critical tests:

~~~bash
npm run test:backend
~~~

Frontend production build:

~~~bash
npm run build
~~~

Complete local verification:

~~~bash
npm run ci:verify
~~~

GitHub Actions additionally validates the Prisma schema and generates the Prisma client. The current workflow runs automatically for pushes to main or master, pull requests, and manual dispatch.

## Deployment

### Frontend on Vercel

~~~text
Branch: main
Root Directory: repository root
Build Command: npm run build
Output Directory: dist
~~~

Vercel environment:

~~~env
VITE_API_URL=https://api.udoychowdhury.dev/api
~~~

*(If the custom domain expires, switch `VITE_API_URL` back to `https://point-of-sale-system-edrw.onrender.com/api` and redeploy Vercel.)*

Push and deployment flow:

~~~bash
git switch main
git pull --ff-only origin main
npm ci
npm --prefix backend ci
npm run ci:verify
git push origin main
~~~

### Backend on Render

~~~text
Branch: zensoft-pos-backend
Root Directory: backend
Build Command: npm ci && npm run safe:deploy
Start Command: npm start
Health Check Path: /api/health/ready
~~~

Push and deployment flow:

~~~bash
git switch zensoft-pos-backend
git pull --ff-only origin zensoft-pos-backend
npm --prefix backend ci
npm run check:project
npm run test:backend
git push origin zensoft-pos-backend
~~~

Do not copy uncommitted backend changes onto main before switching branches. Stash or commit the intended files, switch to zensoft-pos-backend, then apply and verify them there.

### Production scheduled jobs with GitHub Actions

Free Render web services do not need to provide shell or cron access for the covered production jobs. Keep the workflows on the repository default branch and configure their dedicated GitHub environments.

Production backup automation:

~~~text
Workflow: POS Production Backup Automation
Environment: production-backup
Required secrets: DATABASE_URL, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
~~~

Subscription lifecycle reconciliation:

~~~text
Workflow: POS Production Subscription Reconciliation
Environment: production-subscriptions
Required secret: DATABASE_URL
~~~

Free-plan mode runs the backup workflow once daily at 02:07 UTC and subscription reconciliation once daily at 02:27 UTC. The backup runner still skips companies that are not due. True hourly backup infrastructure is intentionally not attempted on GitHub-hosted free-plan mode. Do not configure duplicate external schedulers for either command.

Production overdue-payment reminders are scheduled by GitHub Actions as well:

```text
Workflow: POS Production Payment Reminders
Environment: production-payment-reminders
Secret: DATABASE_URL
Schedule: daily at 02:47 UTC
```

The reminder workflow invokes the existing `npm run payments:remind -- --max-companies=100` runner. It preserves the existing 24-hour in-app deduplication and runs daily so optional tenant-admin email reminders are not repeated hourly. Do not configure a second automatic payment-reminder scheduler. See `docs/operations/PRODUCTION_OPERATIONS.md`.

GitHub Actions free-plan optimization is documented in `docs/operations/PRODUCTION_OPERATIONS.md`: endpoint health runs every 6 hours, dependency installation is removed from that health job, existing CI cancellation remains enabled, and manual Playwright artifacts are retained for 3 days.

## Production Smoke Test

After deployment:

1. Confirm Render reports the intended branch and commit as Live.
2. Open /api/health/ready and confirm HTTP 200 with status ready.
3. Confirm /api/docs, /api/docs.json, /api/protected-test, and /api/permission-test are unavailable in production.
4. Login from the Vercel frontend without a CORS error.
5. Confirm the login response does not contain a token.
6. Confirm the auth cookie is HttpOnly, Secure, and SameSite=None.
7. Confirm localStorage contains no JWT.
8. Refresh the page and confirm the authenticated session remains active.
9. Logout and confirm the cookie is cleared and protected pages return to login.
10. Test a low-permission account and confirm unauthorized actions return 403.
11. Use a disposable product to verify that two simultaneous sales cannot make stock negative.
12. Verify image upload, purchase, report, backup preview, and primary business workflows.

Do not use real inventory for concurrency testing.

## Troubleshooting

### Login succeeds but refresh logs out

- Confirm the frontend request uses credentials.
- Confirm AUTH_COOKIE_SAME_SITE=none and AUTH_COOKIE_SECURE=true on Render.
- Confirm FRONTEND_URL exactly matches the Vercel origin.
- Confirm VITE_API_URL ends with /api.
- Check whether the browser is blocking cross-site cookies.
- For the most reliable production setup, use same-site custom subdomains such as app.example.com and api.example.com.

### CORS or Forbidden request origin

- Remove any path and trailing slash from FRONTEND_URL.
- Redeploy Render after changing environment variables.
- Redeploy Vercel after changing VITE_API_URL.
- Verify the request Origin matches the configured frontend exactly.

### Cannot GET /api/docs in production

This is expected when ENABLE_API_DOCS=false. Use local Swagger or temporarily enable the production flag only when access is intentionally required.

### Readiness returns 503

- Check DATABASE_URL and database availability.
- Check the configured database timeouts.
- If CLOUDINARY_REQUIRED=true, confirm all three Cloudinary credentials.
- Review the Render deployment logs.

### Image upload fails

- Confirm Cloudinary server credentials are present only on the backend.
- Confirm CLOUDINARY_REQUIRED and upload limits are correct.
- Confirm the request uses multipart/form-data with the correct field name.
- Never put CLOUDINARY_API_SECRET in a VITE variable.

## Additional Documentation

- [API documentation](docs/API_DOCUMENTATION.md) — API groups and request guidance
- [Production operations](docs/operations/PRODUCTION_OPERATIONS.md) — release gates, post-deploy verification, monitoring, GitHub automation, scheduler ownership, and runtime guidance
- [Go-live checklist](docs/operations/GO_LIVE_CHECKLIST.md) — production readiness checklist
- [Disaster recovery runbook](docs/operations/DISASTER_RECOVERY_RUNBOOK.md) — recovery readiness and restore-safety procedures
- [Backup scheduling](docs/operations/BACKUP_SCHEDULING.md) — scheduled backup configuration
- [Cloudinary image migration](docs/migrations/CLOUDINARY_IMAGE_MIGRATION.md) — Base64, external URL, avatar, and employee-photo migration guidance

## Security Reporting

Do not publish passwords, cookies, JWTs, database URLs, Cloudinary secrets, or production backup files in issues or screenshots. When reporting a problem, include the affected route, HTTP status, sanitized response, and relevant log message.

## License and Credit

No root license file is included in this repository. Confirm usage and redistribution terms with the project owner.

Designed and developed by **Zensoft Lab**.

### GitHub Actions runtime baseline

GitHub Actions use Node 24-capable GitHub-maintained action majors (`actions/checkout@v6`, `actions/setup-node@v6`, and `actions/upload-artifact@v6`) while continuing to execute this project on Node.js 22. See `docs/operations/PRODUCTION_OPERATIONS.md`.