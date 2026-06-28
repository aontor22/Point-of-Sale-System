# Point of Sale System

A full-featured Point of Sale (POS) web application with inventory, sales, purchases, stock management, finance, HRM, promo management, reporting, and role-based access control.

## Live Preview

**Frontend:**  
https://point-of-sale-system-hazel.vercel.app/

**Backend API Docs:**  
https://point-of-sale-system-edrw.onrender.com/api/docs

## Try Now

### Super Admin Login

| Field | Value |
|---|---|
| Email | `superadmin@zensoftlab.com` |
| Password | `SuperAdmin@12345` |
| Role | Super Admin |

### Demo Read-Only Tester Login

| Field | Value |
|---|---|
| Email | `role-test@zensoftlab.com` |
| Password | `Test@123456` |
| Role | Demo Read Only Tester |

Use the read-only tester account to check permission restrictions. It can view allowed modules but cannot create, update, or delete data.

## Main Modules

- Dashboard
- Products and Inventory
- Stock Management
- Sales and POS
- Purchases
- People Management
- Promo Management
- Finance and Accounts
- HRM
- Reports
- Users
- Roles and Permissions

## Role-Based Access Control

The system includes role-based access control to protect both frontend pages and backend APIs. Menu items, routes, buttons, and API actions are controlled by assigned permissions.

### Permission Matrix

| Module | Super Admin | Admin | Manager | Cashier | Stock | Purchase | Accountant | HR | Viewer | Tester |
|---|---|---|---|---|---|---|---|---|---|---|
| Dashboard | Full | View | View | View | View | View | View | View | View | View |
| Products | Full | Full | Create/Update | View only | Full | View | No | No | View | View |
| Stock | Full | Full | Update | No | Full | View | No | No | View | View only |
| Sales/POS | Full | Full | Full | Create/View | View | No | View | No | View | View only |
| Purchase | Full | Full | Create/Update | No | View | Full | View | No | View | View only |
| People | Full | Full | Create/Update | Customer only | Supplier only | Supplier only | Customer view | No | View | View |
| Promo | Full | Full | Update | No | No | No | No | No | View | View only |
| Finance | Full | Full | View only | No | No | No | Full | No | View | No |
| HRM | Full | Full | View only | No | No | No | Payroll view maybe | Full | View | No |
| Reports | Full | Full | View/Export | Own sales | Inventory reports | Purchase reports | Finance reports | HR reports | View/Export | View only |
| User Roles | Full | User manage | No | No | No | No | No | No | No | No |

## Role Summary

### Super Admin
Has full access to all modules, settings, users, roles, permissions, and system-level actions.

### Admin
Has company-level management access. Can manage most business modules and users but does not control system-level Super Admin settings.

### Manager
Can view dashboard, manage general operations, update sales/purchase/inventory-related data, and view reports. Delete and user-role permissions are limited.

### Cashier
Can access POS, create sales, view own sales/invoices, and manage basic customer data.

### Stock / Inventory Manager
Can manage products, stock, stock adjustments, stock transfers, low stock, warehouses, suppliers, and inventory reports.

### Purchase Manager
Can manage purchases, purchase orders, purchase returns, suppliers, product view, warehouse view, and purchase reports.

### Accountant
Can manage finance and accounts including expenses, income, bank accounts, money transfers, balance sheet, trial balance, cash flow, account statement, and financial reports.

### HR Manager
Can manage employees, departments, designations, shifts, attendance, leaves, holidays, payroll, and HR-related reports.

### Report Viewer
Can view dashboards and reports, with export access where allowed. Cannot create, update, or delete operational data.

### Tester / Read Only
Can only view selected modules for testing. It cannot create, update, delete, adjust stock, manage finance, manage HRM, manage promo, or manage users and roles.

## Security Notes

- Frontend routes are protected by permission checks.
- Sidebar menu items are hidden based on user permissions.
- Action buttons such as Add, Edit, Delete, Import, Upload, and Export are controlled by permissions.
- Backend APIs are protected with route-level permission middleware.
- Unauthorized API requests return `403 Forbidden`.
- Direct links cannot bypass backend permission protection.

## Backend API Documentation

Swagger API documentation is available at:

https://point-of-sale-system-edrw.onrender.com/api/docs

The API docs include authentication, dashboard, inventory, stock, sales, purchases, finance, HRM, promo, reports, users, roles, and permissions endpoints.

## Deployment

- Frontend deployed on Vercel
- Backend deployed on Render
- Database hosted on Supabase PostgreSQL

