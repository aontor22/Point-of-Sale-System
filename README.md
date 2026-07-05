# Point of Sale System

A full-featured **Point of Sale (POS) web application** built with a React/Vite frontend and an Express/Prisma/PostgreSQL backend. The system includes inventory, products, stock, sales, POS checkout, purchases, people management, finance, HRM, promo management, reporting, settings, role-based access control, notifications, and Super Admin SaaS management.


---

## Live Preview

**Frontend**  
https://point-of-sale-system-hazel.vercel.app/

**Backend API Docs**  
https://point-of-sale-system-edrw.onrender.com/api/docs

---

## Tech Stack

### Frontend

- React 19
- Vite
- React Router DOM
- Tailwind CSS
- Radix UI
- Recharts / MUI X Charts
- Axios
- Sonner toast
- jsPDF / jsPDF AutoTable
- XLSX / ExcelJS
- QR code and barcode tools

### Backend

- Node.js
- Express.js
- Prisma ORM
- PostgreSQL
- JWT authentication
- Role and permission middleware
- Multer file upload
- Swagger API docs
- Helmet, CORS, Morgan

---

## Main Features

- Authentication and protected routes
- Role-based access control for frontend pages, sidebar menus, buttons, and backend APIs
- Admin dashboard with live sales, category, order, recent transaction, customer, and stock data
- Super Admin dashboard for SaaS/company-level management
- Product management with image upload and display support
- Category, sub-category, brand, unit, warranty, warehouse, and store management
- Stock management, stock adjustments, stock transfers, stock valuation, and low-stock alerts
- POS checkout screens and POS order creation
- Sales, invoices, sales returns, quotations, and online/POS orders
- Purchase, purchase orders, and purchase returns
- Customer, supplier, and biller management
- Promo module for coupons, gift cards, and discounts
- Finance module for expenses, income, bank accounts, money transfer, balance sheet, trial balance, cash flow, and account statement
- HRM module for employees, departments, designations, shifts, attendance, leaves, holidays, and payroll
- Reports for sales, purchase, inventory, invoice, supplier, customer, product, expense, income, tax, profit/loss, and annual summary
- Settings pages for general, company, localization, business hours, invoice/receipt, notification, website, SEO, theme, homepage, social links, footer, app basic, appearance, and push notification settings
- Topbar notifications and messages
- Centralized toast color system
- Cross-origin upload image display support
- Swagger API documentation

---

## Latest Fixes Included

- Product image upload and edit now support `multipart/form-data`.
- Uploaded images are served from `/uploads` with cross-origin headers.
- Product, POS, dashboard, stock, report, user/profile, and HRM image displays use safe image URL resolving and fallback handling.
- POS 3 product card layout fixed for product images and card spacing.
- Admin dashboard category chart, order statistics, and sales statistics calculations corrected.
- Order statistics now use actual order time slots with `Asia/Dhaka` time handling.
- Super Admin API and UI pages connected for dashboard, companies, subscriptions, packages, domains, purchase transactions, system overview, and activity log.
- Super Admin action buttons work for view, edit, delete, filters, export, and add flows.
- Settings footer visibility issue fixed.
- Important notification auto-trigger added for system alerts only, not every toast/action.
- Global toast colors standardized by action type.
- Report pagination styling updated to match the project structure.

---

## Demo Login

### Super Admin

| Field | Value |
|---|---|
| Email | `superadmin@zensoftlab.com` |
| Password | `SuperAdmin@12345` |
| Role | Super Admin |

### Demo Read-Only Tester

| Field | Value |
|---|---|
| Email | `role-test@zensoftlab.com` |
| Password | `Test@123456` |
| Role | Demo Read Only Tester |

Use the read-only tester account to verify permission restrictions. It can view allowed modules but cannot create, update, or delete protected data.

> Change demo credentials before using the project in production.

---

## Project Structure

```txt
Point-of-Sale-System-main/
├── backend/
│   ├── prisma/
│   ├── src/
│   │   ├── config/
│   │   ├── docs/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── package.json
│   └── package-lock.json
├── src/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── hooks/
│   ├── lib/
│   ├── pages/
│   ├── services/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
├── package.json
└── README.md
```

---

## Installation

### 1. Clone the project

```bash
git clone <your-repository-url>
cd Point-of-Sale-System-main
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install backend dependencies

```bash
cd backend
npm install
```

---

## Environment Variables

Create a `.env` file in the project root for frontend variables:

```env
VITE_API_URL=http://localhost:5000/api
```

Create a `.env` file inside the `backend` folder for backend variables:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173
```

For production, set these values in your hosting provider dashboard instead of committing them to GitHub.

---

## Running Locally

### Start backend

```bash
cd backend
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run dev
```

Backend will run at:

```txt
http://localhost:5000
```

### Start frontend

```bash
npm run dev
```

Frontend will run at:

```txt
http://localhost:5173
```

---

## Build Commands

### Frontend build

```bash
npm run build
```

### Frontend preview

```bash
npm run preview
```

### Backend production start

```bash
cd backend
npm start
```

---

## Database Commands

Run from the `backend` folder:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:studio
npm run seed
```

---

## API Documentation

Swagger API documentation is available at:

```txt
/api/docs
```

Local example:

```txt
http://localhost:5000/api/docs
```

Production example:

```txt
https://point-of-sale-system-edrw.onrender.com/api/docs
```

---

## Main API Groups

All protected APIs require a valid JWT token unless the route is public.

### Auth

```txt
POST /api/auth/login
GET  /api/auth/me
```

### Dashboard

```txt
GET  /api/dashboard/admin
GET  /api/dashboard/admin2
```

### Super Admin

```txt
GET    /api/super-admin/dashboard
GET    /api/super-admin/companies
GET    /api/super-admin/companies/:id
POST   /api/super-admin/companies
PUT    /api/super-admin/companies/:id
DELETE /api/super-admin/companies/:id
GET    /api/super-admin/subscriptions
GET    /api/super-admin/packages
GET    /api/super-admin/packages/:id
POST   /api/super-admin/packages
PUT    /api/super-admin/packages/:id
DELETE /api/super-admin/packages/:id
GET    /api/super-admin/domains
GET    /api/super-admin/domains/:id
POST   /api/super-admin/domains
PUT    /api/super-admin/domains/:id
DELETE /api/super-admin/domains/:id
GET    /api/super-admin/transactions
GET    /api/super-admin/transactions/:id
POST   /api/super-admin/transactions
PUT    /api/super-admin/transactions/:id
DELETE /api/super-admin/transactions/:id
GET    /api/super-admin/overview
GET    /api/super-admin/activity-log
DELETE /api/super-admin/activity-log/:id
```

### Inventory Setup

```txt
/api/stores
/api/warehouses
/api/categories
/api/sub-categories
/api/brands
/api/units
/api/warranties
```

These modules support standard list, single view, create, update, and delete endpoints.

### Products

```txt
GET    /api/products
GET    /api/products/:id
POST   /api/products
PUT    /api/products/:id
DELETE /api/products/:id
GET    /api/products/generate/sku
GET    /api/products/generate/item-code
GET    /api/products/barcode-qr/options
GET    /api/products/barcode-qr/products
GET    /api/products/reports/expired
GET    /api/products/reports/low-stock
POST   /api/products/import
```

Product create/update supports image upload using `multipart/form-data` with the image field name:

```txt
image
```

Product import uses the file field name:

```txt
file
```

### POS

```txt
GET  /api/pos/options
GET  /api/pos/products
POST /api/pos/orders
```

### Sales

```txt
GET   /api/sales/dashboard
GET   /api/sales/online-orders
GET   /api/sales/pos-orders
GET   /api/sales/invoices
GET   /api/sales/returns
GET   /api/sales/quotations
GET   /api/sales/:id
PATCH /api/sales/:id/status
```

### Purchases

```txt
GET    /api/purchases/options
GET    /api/purchases
POST   /api/purchases
PUT    /api/purchases/:id
DELETE /api/purchases/:id
GET    /api/purchases/orders
POST   /api/purchases/orders
PUT    /api/purchases/orders/:id
DELETE /api/purchases/orders/:id
GET    /api/purchases/returns
POST   /api/purchases/returns
PUT    /api/purchases/returns/:id
DELETE /api/purchases/returns/:id
```

### Stock

```txt
GET    /api/stock/manage
GET    /api/stock/adjustments
POST   /api/stock/adjustments
PUT    /api/stock/adjustments/:id
DELETE /api/stock/adjustments/:id
GET    /api/stock/transfers
POST   /api/stock/transfers
PUT    /api/stock/transfers/:id
DELETE /api/stock/transfers/:id
GET    /api/stock/valuation
GET    /api/stock-alert-settings
PUT    /api/stock-alert-settings/:id
```

### People

```txt
/api/customers
/api/suppliers
/api/billers
```

These modules support standard list, single view, create, update, and delete endpoints.

### Promo

```txt
/api/promo/coupons
/api/promo/gift-cards
/api/promo/discounts
```

These modules support standard list, create, update, and delete endpoints.

### Finance

```txt
GET    /api/finance/options
GET    /api/finance/expenses
POST   /api/finance/expenses
PUT    /api/finance/expenses/:id
DELETE /api/finance/expenses/:id
GET    /api/finance/income
POST   /api/finance/income
PUT    /api/finance/income/:id
DELETE /api/finance/income/:id
GET    /api/finance/bank-accounts
GET    /api/finance/money-transfer
GET    /api/finance/balance-sheet
GET    /api/finance/trial-balance
GET    /api/finance/cash-flow
GET    /api/finance/account-statement
```

### HRM

```txt
GET    /api/hrm/options
/api/hrm/employees
/api/hrm/attendance
/api/hrm/departments
/api/hrm/designations
/api/hrm/shifts
/api/hrm/leaves
/api/hrm/holidays
/api/hrm/payroll
```

HRM modules support view and relevant create/update/delete endpoints based on permissions.

### Reports

```txt
GET /api/reports/options
GET /api/reports/sales
GET /api/reports/purchases
GET /api/reports/inventory
GET /api/reports/invoices
GET /api/reports/suppliers
GET /api/reports/customers
GET /api/reports/products
GET /api/reports/expenses
GET /api/reports/incomes
GET /api/reports/taxes
GET /api/reports/profit-loss
GET /api/reports/annual
```

### Users, Roles, Profile, Settings, Topbar

```txt
/api/users
/api/roles
/api/profile
/api/settings
/api/topbar/notifications
/api/topbar/messages
/api/delete-account-requests
```

---

## Role-Based Access Control

The project uses permission-based access at both frontend and backend levels.

- Frontend routes are protected.
- Sidebar menus are hidden based on permission.
- Add, edit, delete, import, export, and update buttons are permission controlled.
- Backend APIs are protected with authentication and permission middleware.
- Unauthorized API requests return `403 Forbidden`.

### Common Role Types

- Super Admin
- Admin
- Manager
- Cashier
- Stock / Inventory Manager
- Purchase Manager
- Accountant
- HR Manager
- Report Viewer
- Tester / Read Only

---

## Toast Color Rules

The global toast system uses centralized color behavior:

| Action Type | Toast Color |
|---|---|
| Add / Create / Import / Upload / Send | Green |
| Update / Save / Reset / Marked / Approved | Blue |
| Delete / Remove | Red |
| Warning / Required / Already exists / Invalid | Amber |
| Failed / Error / Permission / Forbidden | Rose Red |
| Info / Export ready | Cyan |

---

## Image Upload and Display Notes

- Product images are uploaded through `multipart/form-data`.
- Uploaded files are served from `/uploads`.
- Backend static upload responses include cross-origin resource headers.
- Frontend image paths are normalized so both `/uploads/...` and `uploads/...` work.
- Broken or missing images fall back to initials or placeholder display.

---

## Notifications

Important system notifications are generated only for meaningful system alerts, such as:

- Low stock
- Stock out
- Expiring products
- Product import failure
- Due, cancelled, returned, or void sales/payment statuses
- Purchase attention or priority cases
- User access/security related alerts
- Role/permission related alerts

Normal add/update/delete toast messages are not duplicated as notification alerts.

---

## Deployment

### Frontend

The frontend can be deployed on Vercel, Netlify, or any static hosting platform.

Recommended Vercel build settings:

```txt
Build Command: npm run build
Output Directory: dist
```

### Backend

The backend can be deployed on Render, Railway, VPS, or any Node.js hosting provider.

Recommended backend start command:

```bash
npm start
```

For deployment, make sure the backend environment variables are set correctly, especially:

```env
DATABASE_URL=
JWT_SECRET=
FRONTEND_URL=
```

---

## Security Notes

- Do not commit `.env` files.
- Do not expose database URLs, JWT secrets, SMTP passwords, or payment gateway credentials in GitHub.
- Use strong JWT secrets in production.
- Change demo passwords before production use.
- Keep CORS `FRONTEND_URL` limited to the actual frontend domain.
- Keep Swagger docs protected or disabled in production if required.

---

## Useful Commands

### Frontend

```bash
npm run dev
npm run build
npm run preview
npm run lint
```

### Backend

```bash
npm run dev
npm start
npm run prisma:generate
npm run prisma:migrate
npm run prisma:studio
npm run seed
```

---

## License

This project is prepared for POS business management and SaaS-style company administration. Update the license section according to your business/client agreement.

---

## Author / Credit

Designed and developed by **Zensoft Lab**.
