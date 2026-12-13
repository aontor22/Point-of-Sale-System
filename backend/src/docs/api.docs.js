const apiDocs = {
  "tags": [
    {
      "name": "Audit Logs",
      "description": "Company-scoped audit trail search, deletion and retention APIs"
    },
    {
      "name": "Auth",
      "description": "Authentication APIs"
    },
    {
      "name": "Backup & Restore",
      "description": "Company-scoped manual and scheduled backups, authenticated storage downloads, history, integrity verification and safe restore preview APIs"
    },
    {
      "name": "Billers",
      "description": "Biller management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports."
    },
    {
      "name": "Brands",
      "description": "Brand management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports."
    },
    {
      "name": "Categories",
      "description": "Category management APIs"
    },
    {
      "name": "Currency",
      "description": "Country-based currency preference and conversion APIs"
    },
    {
      "name": "Customers",
      "description": "Customer management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports."
    },
    {
      "name": "Dashboard",
      "description": "Dashboard analytics APIs"
    },
    {
      "name": "Delete Account Requests",
      "description": "Delete account request workflow APIs"
    },
    {
      "name": "Finance & Accounts",
      "description": "Finance and accounts APIs"
    },
    {
      "name": "Health",
      "description": "Production liveness, readiness and protected operational health APIs"
    },
    {
      "name": "Party Ledgers",
      "description": "Customer and supplier balances, statements, aging and atomic settlement APIs"
    },
    {
      "name": "HRM",
      "description": "Human resource management APIs"
    },
    {
      "name": "POS",
      "description": "Point of sale APIs"
    },
    {
      "name": "POS Scanner",
      "description": "Remote phone barcode and QR scanner APIs for POS cart"
    },
    {
      "name": "Products",
      "description": "Product management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports."
    },
    {
      "name": "Profile",
      "description": "Logged-in user profile APIs"
    },
    {
      "name": "Promo",
      "description": "Coupon, gift card and discount APIs"
    },
    {
      "name": "Purchases",
      "description": "Purchase management APIs"
    },
    {
      "name": "Reports",
      "description": "Reporting APIs"
    },
    {
      "name": "Roles & Permissions",
      "description": "Role and permission management APIs"
    },
    {
      "name": "Sales",
      "description": "Sales management APIs"
    },
    {
      "name": "Settings",
      "description": "Application settings APIs"
    },
    {
      "name": "Stock",
      "description": "Stock management APIs"
    },
    {
      "name": "Stock Alert Settings",
      "description": "Stock alert settings APIs"
    },
    {
      "name": "Stores",
      "description": "Store management APIs"
    },
    {
      "name": "Sub Categories",
      "description": "Sub category management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports."
    },
    {
      "name": "Super Admin",
      "description": "Super admin SaaS, company, package, domain, transaction, system overview and activity log APIs"
    },
    {
      "name": "Suppliers",
      "description": "Supplier management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports."
    },
    {
      "name": "Topbar Messages",
      "description": "Header message APIs"
    },
    {
      "name": "Topbar Notifications",
      "description": "Header notification APIs"
    },
    {
      "name": "Units",
      "description": "Unit management APIs"
    },
    {
      "name": "Users",
      "description": "User management and role assignment APIs"
    },
    {
      "name": "Warehouses",
      "description": "Warehouse management APIs. Create/update endpoints support managed Cloudinary file uploads and secure external URL imports."
    },
    {
      "name": "Warranties",
      "description": "Warranty management APIs"
    }
  ],
  "components": {
    "schemas": {
      "ApiErrorResponse": {
        "type": "object",
        "properties": {
          "success": {
            "type": "boolean",
            "example": false
          },
          "message": {
            "type": "string",
            "example": "Something went wrong"
          }
        }
      },
      "ApiSuccessResponse": {
        "type": "object",
        "properties": {
          "success": {
            "type": "boolean",
            "example": true
          },
          "message": {
            "type": "string",
            "example": "Request successful"
          },
          "data": {
            "type": "object",
            "additionalProperties": true
          }
        }
      },
      "AuditLogPrunePayload": {
        "type": "object",
        "properties": {
          "olderThanDays": {
            "type": "integer",
            "minimum": 1,
            "default": 90,
            "example": 90,
            "description": "Delete audit records older than this number of days."
          }
        }
      },
      "AuthUserWithPermissions": {
        "type": "object",
        "properties": {
          "user": {
            "$ref": "#/components/schemas/UserItem"
          },
          "permissions": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "example": [
              "dashboard.view",
              "products.view",
              "users.view"
            ]
          }
        }
      },
      "BackupCompanyItem": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "example": "company-uuid"
          },
          "name": {
            "type": "string",
            "example": "Demo Retail Ltd."
          },
          "email": {
            "type": "string",
            "format": "email",
            "nullable": true
          },
          "phone": {
            "type": "string",
            "nullable": true
          },
          "domain": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          }
        }
      },
      "BackupRestorePreviewData": {
        "type": "object",
        "properties": {
          "canRestore": {
            "type": "boolean",
            "example": true
          },
          "file": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string",
                "example": "demo-retail-pos-backup-2026-07-14.json"
              },
              "sizeBytes": {
                "type": "integer",
                "example": 524288
              }
            }
          },
          "format": {
            "type": "string",
            "example": "zensoft-pos-company-backup"
          },
          "version": {
            "type": "integer",
            "example": 2,
            "description": "Backup format version. Restore preview supports versions 1 and 2."
          },
          "exportedAt": {
            "type": "string",
            "format": "date-time",
            "nullable": true
          },
          "exportedBy": {
            "type": "object",
            "nullable": true,
            "additionalProperties": true
          },
          "targetCompany": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              }
            }
          },
          "integrity": {
            "type": "object",
            "properties": {
              "algorithm": {
                "type": "string",
                "example": "SHA-256"
              },
              "status": {
                "type": "string",
                "enum": [
                  "valid",
                  "invalid",
                  "missing"
                ]
              },
              "expectedChecksum": {
                "type": "string"
              },
              "actualChecksum": {
                "type": "string"
              }
            }
          },
          "security": {
            "type": "object",
            "additionalProperties": true
          },
          "recordCounts": {
            "type": "object",
            "additionalProperties": true
          },
          "warnings": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        }
      },
      "BackupRestorePreviewRequest": {
        "type": "object",
        "required": [
          "backup"
        ],
        "properties": {
          "backup": {
            "type": "string",
            "format": "binary",
            "description": "Zensoft POS JSON backup file. Maximum size: 25 MB."
          }
        }
      },
      "BankAccountPayload": {
        "type": "object",
        "required": [
          "accountName",
          "bankName",
          "accountNo"
        ],
        "properties": {
          "accountName": {
            "type": "string",
            "example": "Main Business Account"
          },
          "bankName": {
            "type": "string",
            "example": "Dutch-Bangla Bank"
          },
          "accountNo": {
            "type": "string",
            "example": "1234567890"
          },
          "branch": {
            "type": "string",
            "example": "Uttara"
          },
          "accountType": {
            "type": "string",
            "example": "CURRENT"
          },
          "openingBalance": {
            "type": "number",
            "example": 100000
          },
          "currentBalance": {
            "type": "number",
            "example": 125000
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "BillerPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Main Biller"
          },
          "companyName": {
            "type": "string",
            "example": "Zensoft"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "biller@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "country": {
            "type": "string",
            "example": "Bangladesh"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageUrlInput"
          },
          "address": {
            "type": "string",
            "example": "Dhaka"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Alias of the image field."
          }
        }
      },
      "BrandPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Apple"
          },
          "slug": {
            "type": "string",
            "example": "apple"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageUrlInput"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Alias of the image field."
          }
        }
      },
      "CategoryPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Computers"
          },
          "slug": {
            "type": "string",
            "example": "computers"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "CouponPayload": {
        "type": "object",
        "properties": {
          "code": {
            "type": "string",
            "example": "EID30"
          },
          "couponName": {
            "type": "string",
            "example": "Eid Festival Discount"
          },
          "discountType": {
            "type": "string",
            "example": "PERCENTAGE"
          },
          "discountValue": {
            "type": "number",
            "example": 30
          },
          "minimumPurchase": {
            "type": "number",
            "example": 5000
          },
          "maximumDiscount": {
            "type": "number",
            "example": 1500
          },
          "startDate": {
            "type": "string",
            "format": "date",
            "example": "2026-06-01"
          },
          "expiryDate": {
            "type": "string",
            "format": "date",
            "example": "2026-08-01"
          },
          "usageLimit": {
            "type": "number",
            "example": 200
          },
          "usedCount": {
            "type": "number",
            "example": 92
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          }
        }
      },
      "CreateUserPayload": {
        "type": "object",
        "required": [
          "fullName",
          "email",
          "password"
        ],
        "properties": {
          "employeeId": {
            "type": "string",
            "nullable": true,
            "description": "Explicit same-company active employee link; changes require hrm.employees.update in addition to the user route permission. An existing credential history requires reviewed reassignment."
          },
          "fullName": {
            "type": "string",
            "example": "Role Test User"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "role-test@zensoftlab.com"
          },
          "password": {
            "type": "string",
            "example": "Test@123456"
          },
          "phone": {
            "type": "string",
            "example": "+8801700000000"
          },
          "roleId": {
            "type": "string",
            "example": "role-tester"
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          }
        }
      },
      "CurrencyConvertData": {
        "type": "object",
        "properties": {
          "baseCurrencyCode": {
            "type": "string",
            "example": "BDT"
          },
          "amount": {
            "type": "number",
            "example": 7900
          },
          "currencyCode": {
            "type": "string",
            "example": "USD"
          },
          "rateFromBase": {
            "type": "number",
            "example": 0.0082
          },
          "convertedAmount": {
            "type": "number",
            "example": 64.78
          }
        }
      },
      "CurrencyConvertPayload": {
        "type": "object",
        "required": [
          "amount"
        ],
        "properties": {
          "amount": {
            "type": "number",
            "description": "Amount stored in the base currency BDT.",
            "example": 7900
          },
          "currencyCode": {
            "type": "string",
            "description": "Target currency code. If omitted, backend uses the saved selected currency.",
            "enum": [
              "BDT",
              "USD",
              "GBP",
              "EUR",
              "INR",
              "AED"
            ],
            "example": "USD"
          }
        }
      },
      "CurrencyOption": {
        "type": "object",
        "properties": {
          "countryCode": {
            "type": "string",
            "example": "BD"
          },
          "countryName": {
            "type": "string",
            "example": "Bangladesh"
          },
          "currencyCode": {
            "type": "string",
            "example": "BDT"
          },
          "currencyName": {
            "type": "string",
            "example": "Bangladeshi Taka"
          },
          "symbol": {
            "type": "string",
            "example": "৳"
          },
          "locale": {
            "type": "string",
            "example": "en-BD"
          },
          "rateFromBase": {
            "type": "number",
            "example": 1
          },
          "decimalPlaces": {
            "type": "integer",
            "example": 0
          }
        }
      },
      "CurrencyPreferencePayload": {
        "type": "object",
        "required": [
          "currencyCode"
        ],
        "properties": {
          "currencyCode": {
            "type": "string",
            "description": "Selected currency code. selectedCurrencyCode is also accepted by the backend for compatibility.",
            "enum": [
              "BDT",
              "USD",
              "GBP",
              "EUR",
              "INR",
              "AED"
            ],
            "example": "USD"
          }
        }
      },
      "CurrencyRatesPayload": {
        "type": "object",
        "description": "Manual exchange rates relative to the BDT base currency. The API accepts either this object directly or under a rates property.",
        "required": [
          "USD",
          "GBP",
          "EUR",
          "INR",
          "AED"
        ],
        "properties": {
          "BDT": {
            "type": "number",
            "example": 1,
            "readOnly": true
          },
          "USD": {
            "type": "number",
            "exclusiveMinimum": 0,
            "example": 0.0082
          },
          "GBP": {
            "type": "number",
            "exclusiveMinimum": 0,
            "example": 0.0064
          },
          "EUR": {
            "type": "number",
            "exclusiveMinimum": 0,
            "example": 0.0075
          },
          "INR": {
            "type": "number",
            "exclusiveMinimum": 0,
            "example": 0.7
          },
          "AED": {
            "type": "number",
            "exclusiveMinimum": 0,
            "example": 0.0301
          }
        },
        "additionalProperties": false
      },
      "CurrencyStateData": {
        "type": "object",
        "properties": {
          "baseCurrencyCode": {
            "type": "string",
            "example": "BDT"
          },
          "selectedCurrencyCode": {
            "type": "string",
            "example": "USD"
          },
          "selectedCurrency": {
            "$ref": "#/components/schemas/CurrencyOption"
          },
          "currencies": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/CurrencyOption"
            }
          }
        }
      },
      "CustomerPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "code": {
            "type": "string",
            "example": "CUS-001"
          },
          "name": {
            "type": "string",
            "example": "John Customer"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "customer@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "country": {
            "type": "string",
            "example": "Bangladesh"
          },
          "address": {
            "type": "string",
            "example": "Dhaka"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageUrlInput"
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Alias of the image field."
          }
        }
      },
      "DeleteAccountRequestPayload": {
        "type": "object",
        "properties": {
          "userId": {
            "type": "string",
            "example": "user_123"
          },
          "reason": {
            "type": "string",
            "example": "Duplicate account created by mistake"
          },
          "notes": {
            "type": "string",
            "example": "Please verify before completing the request"
          },
          "status": {
            "type": "string",
            "enum": [
              "PENDING",
              "APPROVED",
              "REJECTED",
              "CANCELLED",
              "COMPLETED"
            ],
            "example": "PENDING"
          }
        }
      },
      "DeleteAccountRequestStatusPayload": {
        "type": "object",
        "required": [
          "status"
        ],
        "properties": {
          "status": {
            "type": "string",
            "enum": [
              "PENDING",
              "APPROVED",
              "REJECTED",
              "CANCELLED",
              "COMPLETED"
            ],
            "example": "APPROVED"
          },
          "adminNote": {
            "type": "string",
            "example": "Approved after review"
          }
        }
      },
      "DiscountPayload": {
        "type": "object",
        "properties": {
          "discountName": {
            "type": "string",
            "example": "Electronics 15% Discount"
          },
          "code": {
            "type": "string",
            "example": "DISC-ELECTRO15"
          },
          "discountType": {
            "type": "string",
            "example": "PERCENTAGE"
          },
          "discountValue": {
            "type": "number",
            "example": 15
          },
          "appliesTo": {
            "type": "string",
            "example": "CATEGORY"
          },
          "startDate": {
            "type": "string",
            "format": "date",
            "example": "2026-06-01"
          },
          "expiryDate": {
            "type": "string",
            "format": "date",
            "example": "2027-01-01"
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          }
        }
      },
      "FinanceExpensePayload": {
        "type": "object",
        "properties": {
          "categoryId": {
            "type": "string",
            "example": "expense-category-id"
          },
          "categoryName": {
            "type": "string",
            "example": "Office Supplies"
          },
          "description": {
            "type": "string",
            "example": "Printer paper purchase"
          },
          "vendor": {
            "type": "string",
            "example": "Stationery World"
          },
          "amount": {
            "type": "number",
            "example": 2500
          },
          "expenseDate": {
            "type": "string",
            "format": "date",
            "example": "2026-06-23"
          },
          "paymentMethod": {
            "type": "string",
            "example": "CASH",
            "description": "Regular payment method. Gift cards are applied with giftCardNo."
          },
          "status": {
            "type": "string",
            "example": "PAID"
          },
          "note": {
            "type": "string",
            "example": "Monthly office expense"
          }
        }
      },
      "FinanceIncomePayload": {
        "type": "object",
        "properties": {
          "categoryId": {
            "type": "string",
            "example": "income-category-id"
          },
          "categoryName": {
            "type": "string",
            "example": "Product Sales"
          },
          "description": {
            "type": "string",
            "example": "Cash sale income"
          },
          "source": {
            "type": "string",
            "example": "POS Counter"
          },
          "amount": {
            "type": "number",
            "example": 5000
          },
          "incomeDate": {
            "type": "string",
            "format": "date",
            "example": "2026-06-23"
          },
          "paymentMethod": {
            "type": "string",
            "example": "CASH"
          },
          "status": {
            "type": "string",
            "example": "RECEIVED"
          },
          "note": {
            "type": "string",
            "example": "Daily collection"
          }
        }
      },
      "GenericPayload": {
        "type": "object",
        "additionalProperties": true
      },
      "GiftCardPayload": {
        "type": "object",
        "properties": {
          "cardNo": {
            "type": "string",
            "example": "GC-2026-1001"
          },
          "holderName": {
            "type": "string",
            "example": "Carl Evans"
          },
          "initialBalance": {
            "type": "number",
            "example": 5000
          },
          "currentBalance": {
            "type": "number",
            "example": 4200
          },
          "issueDate": {
            "type": "string",
            "format": "date",
            "example": "2026-01-01"
          },
          "expiryDate": {
            "type": "string",
            "format": "date",
            "example": "2027-01-01"
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          }
        }
      },
      "HrmAttendancePayload": {
        "type": "object",
        "description": "Existing manual mode is the default. SHIFT is an authorized admin-recording mode, not employee self-attendance. New SHIFT records use the currently assigned shift and company timezone, require a work date and offset-bearing check-in, and do not overwrite existing records. On SHIFT update omit checkIn, employeeId and date; supply checkOut once. Client status and workMinutes are ignored in SHIFT mode.",
        "properties": {
          "calculationMode": {
            "type": "string",
            "enum": ["MANUAL", "SHIFT"],
            "default": "MANUAL"
          },
          "employeeId": {
            "type": "string",
            "example": "employee-id"
          },
          "date": {
            "type": "string",
            "example": "2026-06-24"
          },
          "checkIn": {
            "type": "string",
            "example": "2026-06-24T08:18:00.000Z"
          },
          "checkOut": {
            "type": "string",
            "example": "2026-06-24T18:20:00.000Z"
          },
          "workMinutes": {
            "type": "number",
            "example": 602
          },
          "location": {
            "type": "string",
            "example": "23.8103,90.4125"
          },
          "status": {
            "type": "string",
            "example": "PRESENT"
          }
        }
      },
      "HrmDepartmentPayload": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "example": "R&D Innovation"
          },
          "code": {
            "type": "string",
            "example": "RND"
          },
          "description": {
            "type": "string",
            "example": "Research and development team"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "HrmDesignationPayload": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "example": "HR Head"
          },
          "code": {
            "type": "string",
            "example": "HRH"
          },
          "departmentId": {
            "type": "string",
            "example": "department-id"
          },
          "description": {
            "type": "string",
            "example": "Human resource head"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "HrmEmployeePayload": {
        "type": "object",
        "properties": {
          "fullName": {
            "type": "string",
            "example": "Udoy Chowdhury"
          },
          "employeeId": {
            "type": "string",
            "example": "EMP-314837"
          },
          "email": {
            "type": "string",
            "example": "employee@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801700978285"
          },
          "departmentId": {
            "type": "string",
            "example": "department-id"
          },
          "positionId": {
            "type": "string",
            "example": "position-id"
          },
          "shiftId": {
            "type": "string",
            "nullable": true,
            "description": "Active shift in the authenticated company. Omit to preserve the assignment on update; null or empty string removes it. Invalid, inactive or foreign shifts are rejected.",
            "example": "shift-id"
          },
          "designationId": {
            "type": "string",
            "example": "designation-id"
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          },
          "joiningDate": {
            "type": "string",
            "example": "2026-06-24"
          },
          "address": {
            "type": "string",
            "example": "Netrokona, Bangladesh"
          },
          "emergencyContactName": {
            "type": "string",
            "example": "Emergency Contact"
          },
          "emergencyContactPhone": {
            "type": "string",
            "example": "+8801700000000"
          },
          "notes": {
            "type": "string",
            "example": "Employee notes"
          },
          "photo": {
            "type": "string",
            "example": "data:image/jpeg;base64,..."
          }
        }
      },
      "HrmHolidayPayload": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "example": "Eid Holiday"
          },
          "date": {
            "type": "string",
            "example": "2026-06-17"
          },
          "type": {
            "type": "string",
            "example": "PUBLIC"
          },
          "description": {
            "type": "string",
            "example": "Public holiday"
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          }
        }
      },
      "HrmLeavePayload": {
        "type": "object",
        "properties": {
          "employeeId": {
            "type": "string",
            "example": "employee-id"
          },
          "leaveType": {
            "type": "string",
            "example": "CASUAL"
          },
          "startDate": {
            "type": "string",
            "example": "2026-06-25"
          },
          "endDate": {
            "type": "string",
            "example": "2026-06-26"
          },
          "days": {
            "type": "number",
            "example": 2
          },
          "reason": {
            "type": "string",
            "example": "Personal work"
          },
          "status": {
            "type": "string",
            "enum": [
              "PENDING",
              "APPROVED",
              "PROCESSING",
              "COMPLETED",
              "REJECTED"
            ],
            "example": "PENDING"
          }
        }
      },
      "HrmPayrollPayload": {
        "type": "object",
        "properties": {
          "employeeId": {
            "type": "string",
            "example": "employee-id"
          },
          "month": {
            "type": "string",
            "example": "2026-06"
          },
          "basicSalary": {
            "type": "number",
            "example": 50000
          },
          "allowances": {
            "type": "number",
            "example": 5000
          },
          "deductions": {
            "type": "number",
            "example": 1000
          },
          "netSalary": {
            "type": "number",
            "example": 54000
          },
          "paymentStatus": {
            "type": "string",
            "example": "PAID"
          }
        }
      },
      "HrmShiftPayload": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "example": "Morning Shift"
          },
          "startTime": {
            "type": "string",
            "example": "09:00"
          },
          "endTime": {
            "type": "string",
            "example": "18:00"
          },
          "breakMinutes": {
            "type": "number",
            "example": 60
          },
          "lateGraceMinutes": {
            "type": "integer",
            "minimum": 0,
            "maximum": 120,
            "default": 30,
            "example": 30,
            "description": "Late entry grace in minutes. Omit on update to preserve the existing value."
          },
          "earlyCheckInMinutes": {
            "type": "integer",
            "minimum": 0,
            "maximum": 120,
            "default": 30,
            "example": 30,
            "description": "Early check-in allowance in minutes. Omit on update to preserve the existing value."
          },
          "maxLateCheckInMinutes": {
            "type": "integer",
            "minimum": 0,
            "maximum": 720,
            "default": 120,
            "example": 120,
            "description": "Maximum late check-in in minutes. Omit on update to preserve the existing value. Must be at least lateGraceMinutes."
          },
          "earlyExitGraceMinutes": {
            "type": "integer",
            "minimum": 0,
            "maximum": 120,
            "default": 0,
            "example": 0,
            "description": "Early exit grace period in minutes. Omit on update to preserve the existing value."
          },
          "maxLateCheckOutMinutes": {
            "type": "integer",
            "minimum": 0,
            "maximum": 720,
            "default": 120,
            "example": 120,
            "description": "Maximum late check-out in minutes. Omit on update to preserve the existing value."
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          }
        }
      },
      "LoginRequest": {
        "type": "object",
        "required": [
          "email",
          "password"
        ],
        "properties": {
          "email": {
            "type": "string",
            "format": "email",
            "example": "admin@zensoftlab.com"
          },
          "password": {
            "type": "string",
            "example": "Admin@12345"
          }
        }
      },
      "MessagePayload": {
        "type": "object",
        "required": [
          "subject",
          "message"
        ],
        "properties": {
          "subject": {
            "type": "string",
            "example": "New support message"
          },
          "message": {
            "type": "string",
            "example": "A new message has been received."
          },
          "senderName": {
            "type": "string",
            "example": "Admin"
          },
          "senderEmail": {
            "type": "string",
            "example": "admin@zensoftlab.com"
          },
          "targetUserId": {
            "type": "string",
            "example": "user_123"
          },
          "link": {
            "type": "string",
            "example": "/messages"
          }
        }
      },
      "MoneyTransferPayload": {
        "type": "object",
        "properties": {
          "transferNo": {
            "type": "string",
            "example": "MT-2026-001"
          },
          "fromAccountId": {
            "type": "string",
            "example": "from-bank-account-id"
          },
          "toAccountId": {
            "type": "string",
            "example": "to-bank-account-id"
          },
          "fromAccount": {
            "type": "string",
            "example": "Cash Counter"
          },
          "toAccount": {
            "type": "string",
            "example": "Main Bank Account"
          },
          "amount": {
            "type": "number",
            "example": 10000
          },
          "transferDate": {
            "type": "string",
            "format": "date",
            "example": "2026-06-23"
          },
          "status": {
            "type": "string",
            "example": "COMPLETED"
          },
          "note": {
            "type": "string",
            "example": "Daily cash deposit"
          }
        }
      },
      "NotificationPayload": {
        "type": "object",
        "required": [
          "title",
          "message"
        ],
        "properties": {
          "title": {
            "type": "string",
            "example": "Low Stock Alert"
          },
          "message": {
            "type": "string",
            "example": "Product stock is below alert quantity."
          },
          "type": {
            "type": "string",
            "example": "stock"
          },
          "link": {
            "type": "string",
            "example": "/stock/manage"
          },
          "targetUserId": {
            "type": "string",
            "example": "user_123"
          },
          "metadata": {
            "type": "object",
            "additionalProperties": true
          }
        }
      },
      "PermissionItem": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "example": "perm-products-view"
          },
          "module": {
            "type": "string",
            "example": "products"
          },
          "action": {
            "type": "string",
            "example": "view"
          },
          "key": {
            "type": "string",
            "example": "products.view"
          },
          "description": {
            "type": "string",
            "example": "View products"
          }
        }
      },
      "PosOrderPayload": {
        "type": "object",
        "required": [
          "items"
        ],
        "properties": {
          "customerId": {
            "type": "string",
            "example": "customer-id"
          },
          "storeId": {
            "type": "string",
            "example": "store-id"
          },
          "warehouseId": {
            "type": "string",
            "example": "warehouse-id"
          },
          "status": {
            "type": "string",
            "example": "COMPLETED"
          },
          "paymentMethod": {
            "type": "string",
            "example": "CASH"
          },
          "paidAmount": {
            "type": "number",
            "example": 500
          },
          "clientOrderId": {
            "type": "string",
            "example": "offline-order-unique-id"
          },
          "expectedOwner": {
            "type": "object",
            "description": "Upgraded POS clients bind queued orders to the original authenticated account. The server compares these values with the authenticated user; they never authorize a request. Omitted only for older clients.",
            "required": ["companyId", "userId"],
            "additionalProperties": false,
            "properties": { "companyId": { "type": "string" }, "userId": { "type": "string" } }
          },
          "couponCode": {
            "type": "string",
            "example": "SUMMER25"
          },
          "discountId": {
            "type": "string",
            "example": "discount-id",
            "description": "Configured discount ID. Cannot be combined with couponCode."
          },
          "giftCardNo": {
            "type": "string",
            "example": "GC-10001"
          },
          "giftCardAmount": {
            "type": "number",
            "example": 250,
            "description": "Optional. Omit or send zero to use the maximum available amount."
          },
          "splitPayments": {
            "type": "array",
            "items": {
              "type": "object",
              "required": ["paymentMethod", "amount"],
              "properties": {
                "paymentMethod": { "type": "string", "example": "CASH" },
                "amount": { "type": "number", "example": 100 },
                "referenceNo": { "type": "string", "example": "REF-001" }
              }
            }
          },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "productId": {
                  "type": "string",
                  "example": "product-id"
                },
                "quantity": {
                  "type": "number",
                  "example": 1
                },
                "batchNo": {
                  "type": "string",
                  "example": "BATCH-001"
                }
              }
            }
          }
        }
      },
      "PosPromotionPreviewPayload": {
        "type": "object",
        "required": ["items"],
        "properties": {
          "couponCode": { "type": "string", "example": "SUMMER25" },
          "discountId": { "type": "string", "example": "discount-id" },
          "giftCardNo": { "type": "string", "example": "GC-10001" },
          "giftCardAmount": { "type": "number", "example": 250 },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "required": ["productId", "quantity"],
              "properties": {
                "productId": { "type": "string", "example": "product-id" },
                "quantity": { "type": "integer", "minimum": 1, "example": 1 }
              }
            }
          }
        }
      },
      "PosRemoteScanPayload": {
        "type": "object",
        "required": [
          "token",
          "code"
        ],
        "properties": {
          "token": {
            "type": "string",
            "example": "5e77f7a9a99deedbb4c745f62f5c0ba769d0389d3cd1c7dd"
          },
          "code": {
            "type": "string",
            "example": "ITM-50020",
            "description": "Scanned SKU, item code, barcode value, QR value, or JSON QR payload value."
          }
        }
      },
      "PosRemoteScanResult": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "example": "8f4a7d9c012abc345def6789"
          },
          "code": {
            "type": "string",
            "example": "ITM-50020"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time",
            "example": "2026-07-07T09:12:30.000Z"
          }
        }
      },
      "PosScanSession": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "example": "150ca7b8f874b8a3e336ff1b"
          },
          "token": {
            "type": "string",
            "example": "5e77f7a9a99deedbb4c745f62f5c0ba769d0389d3cd1c7dd"
          },
          "expiresAt": {
            "type": "string",
            "format": "date-time",
            "example": "2026-07-07T09:30:00.000Z"
          },
          "scanCount": {
            "type": "integer",
            "example": 0
          },
          "lastScan": {
            "nullable": true,
            "oneOf": [
              {
                "type": "null"
              },
              {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string",
                    "example": "8f4a7d9c012abc345def6789"
                  },
                  "code": {
                    "type": "string",
                    "example": "ITM-50020"
                  },
                  "createdAt": {
                    "type": "string",
                    "format": "date-time",
                    "example": "2026-07-07T09:12:30.000Z"
                  }
                }
              }
            ]
          }
        }
      },
      "ProductImportErrorReportPayload": {
        "type": "object",
        "properties": {
          "rows": {
            "type": "array",
            "description": "Validated preview rows containing errors or warnings.",
            "items": {
              "type": "object",
              "additionalProperties": true
            }
          },
          "failedRows": {
            "type": "array",
            "description": "Failed import rows returned by the import endpoint.",
            "items": {
              "type": "object",
              "additionalProperties": true
            }
          }
        }
      },
      "ProductImportPreviewRequest": {
        "type": "object",
        "required": [
          "file"
        ],
        "properties": {
          "file": {
            "type": "string",
            "format": "binary",
            "description": "Excel or CSV file. Supported columns are listed in the downloadable template."
          }
        }
      },
      "ProductImportRequest": {
        "type": "object",
        "required": [
          "file"
        ],
        "properties": {
          "file": {
            "type": "string",
            "format": "binary",
            "description": "Excel or CSV file"
          }
        }
      },
      "ProductMultipartPayload": {
        "type": "object",
        "required": [
          "name",
          "sku",
          "categoryId",
          "price"
        ],
        "properties": {
          "storeId": {
            "type": "string",
            "example": "store-id"
          },
          "warehouseId": {
            "type": "string",
            "example": "warehouse-id"
          },
          "name": {
            "type": "string",
            "example": "Dell PC"
          },
          "productName": {
            "type": "string",
            "example": "Dell PC"
          },
          "slug": {
            "type": "string",
            "example": "dell-pc"
          },
          "sku": {
            "type": "string",
            "example": "PT0011"
          },
          "sellingType": {
            "type": "string",
            "example": "Variant"
          },
          "categoryId": {
            "type": "string",
            "example": "category-id"
          },
          "subCategoryId": {
            "type": "string",
            "example": "subcategory-id"
          },
          "brandId": {
            "type": "string",
            "example": "brand-id"
          },
          "unitId": {
            "type": "string",
            "example": "unit-id"
          },
          "itemCode": {
            "type": "string",
            "example": "ITM-3689421-995"
          },
          "barcodeSymbology": {
            "type": "string",
            "example": "EAN-13"
          },
          "description": {
            "type": "string",
            "example": "Product description"
          },
          "productType": {
            "type": "string",
            "enum": [
              "SIMPLE",
              "VARIABLE"
            ],
            "example": "SIMPLE"
          },
          "quantity": {
            "type": "number",
            "example": 50
          },
          "quantityAlert": {
            "type": "number",
            "example": 10
          },
          "costPrice": {
            "type": "number",
            "example": 700
          },
          "price": {
            "type": "number",
            "example": 1259
          },
          "taxType": {
            "type": "string",
            "example": "Exclusive"
          },
          "discountType": {
            "type": "string",
            "example": "Fixed"
          },
          "discountValue": {
            "type": "number",
            "example": 0
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageFile"
          },
          "warrantyId": {
            "type": "string",
            "example": "warranty-id"
          },
          "manufacturer": {
            "type": "string",
            "example": "Dell"
          },
          "manufacturedDate": {
            "type": "string",
            "format": "date",
            "example": "2026-01-01"
          },
          "expiryDate": {
            "type": "string",
            "format": "date",
            "example": "2027-01-01"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Used when no image file is supplied."
          }
        },
        "description": "Multipart product payload. If both image and imageUrl are supplied, the uploaded file takes precedence."
      },
      "ProductPayload": {
        "type": "object",
        "required": [
          "name",
          "sku",
          "categoryId",
          "price"
        ],
        "properties": {
          "storeId": {
            "type": "string",
            "example": "store-id"
          },
          "warehouseId": {
            "type": "string",
            "example": "warehouse-id"
          },
          "name": {
            "type": "string",
            "example": "MacBook Pro"
          },
          "productName": {
            "type": "string",
            "example": "MacBook Pro"
          },
          "slug": {
            "type": "string",
            "example": "macbook-pro"
          },
          "sku": {
            "type": "string",
            "example": "SKU-001"
          },
          "sellingType": {
            "type": "string",
            "example": "retail"
          },
          "categoryId": {
            "type": "string",
            "example": "category-id"
          },
          "subCategoryId": {
            "type": "string",
            "example": "subcategory-id"
          },
          "brandId": {
            "type": "string",
            "example": "brand-id"
          },
          "unitId": {
            "type": "string",
            "example": "unit-id"
          },
          "itemCode": {
            "type": "string",
            "example": "ITM-001"
          },
          "barcodeSymbology": {
            "type": "string",
            "example": "CODE128"
          },
          "description": {
            "type": "string",
            "example": "Product description"
          },
          "productType": {
            "type": "string",
            "enum": [
              "SIMPLE",
              "VARIABLE"
            ],
            "example": "SIMPLE"
          },
          "quantity": {
            "type": "number",
            "example": 20
          },
          "quantityAlert": {
            "type": "number",
            "example": 5
          },
          "costPrice": {
            "type": "number",
            "example": 350
          },
          "price": {
            "type": "number",
            "example": 500
          },
          "taxType": {
            "type": "string",
            "example": "exclusive"
          },
          "discountType": {
            "type": "string",
            "example": "fixed"
          },
          "discountValue": {
            "type": "number",
            "example": 10
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageUrlInput"
          },
          "warrantyId": {
            "type": "string",
            "example": "warranty-id"
          },
          "manufacturer": {
            "type": "string",
            "example": "Apple"
          },
          "manufacturedDate": {
            "type": "string",
            "format": "date",
            "example": "2026-01-01"
          },
          "expiryDate": {
            "type": "string",
            "format": "date",
            "example": "2027-01-01"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Alias of the image field."
          }
        }
      },
      "ProfilePasswordPayload": {
        "type": "object",
        "required": [
          "currentPassword",
          "newPassword"
        ],
        "properties": {
          "currentPassword": {
            "type": "string",
            "format": "password",
            "example": "Admin@12345"
          },
          "newPassword": {
            "type": "string",
            "format": "password",
            "example": "NewAdmin@12345"
          }
        }
      },
      "ProfilePayload": {
        "type": "object",
        "properties": {
          "fullName": {
            "type": "string",
            "example": "Udoy Chowdhury"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "admin@zensoftlab.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801700000000"
          },
          "avatar": {
            "type": "string",
            "description": "Image URL or compressed base64 data URL"
          }
        }
      },
      "PurchaseOrderPayload": {
        "type": "object",
        "properties": {
          "orderNo": {
            "type": "string",
            "example": "PO-001"
          },
          "supplierId": {
            "type": "string",
            "example": "supplier-id"
          },
          "orderDate": {
            "type": "string",
            "format": "date",
            "example": "2026-01-01"
          },
          "expectedDelivery": {
            "type": "string",
            "format": "date",
            "example": "2026-01-10"
          },
          "totalItems": {
            "type": "number",
            "example": 5
          },
          "totalAmount": {
            "type": "number",
            "example": 1000
          },
          "priority": {
            "type": "string",
            "example": "MEDIUM"
          },
          "status": {
            "type": "string",
            "example": "DRAFT"
          }
        }
      },
      "PurchasePayload": {
        "type": "object",
        "properties": {
          "supplierId": {
            "type": "string",
            "example": "supplier-id"
          },
          "storeId": {
            "type": "string",
            "example": "store-id"
          },
          "warehouseId": {
            "type": "string",
            "example": "warehouse-id"
          },
          "referenceNo": {
            "type": "string",
            "example": "PO-001"
          },
          "productId": {
            "type": "string",
            "example": "product-id"
          },
          "quantity": {
            "type": "integer",
            "minimum": 1,
            "example": 1
          },
          "costPrice": {
            "type": "number",
            "example": 350
          },
          "totalAmount": {
            "type": "number",
            "example": 350
          },
          "paymentStatus": {
            "type": "string",
            "example": "PENDING"
          },
          "paymentMethod": {
            "type": "string",
            "example": "CASH"
          },
          "deliveryStatus": {
            "type": "string",
            "example": "PENDING"
          },
          "dueDate": {
            "type": "string",
            "format": "date",
            "example": "2026-01-31"
          }
        }
      },
      "PurchaseReturnPayload": {
        "type": "object",
        "required": [
          "purchaseId",
          "purchaseItemId",
          "returnDate",
          "quantity",
          "reason"
        ],
        "properties": {
          "returnNo": {
            "type": "string",
            "example": "PR-001"
          },
          "purchaseId": {
            "type": "string",
            "example": "purchase-id"
          },
          "purchaseItemId": {
            "type": "string",
            "example": "purchase-item-id"
          },
          "purchaseOrderNo": {
            "type": "string",
            "example": "PUR-001",
            "description": "Legacy/display reference. The server resolves the selected purchase by purchaseId."
          },
          "supplierId": {
            "type": "string",
            "example": "supplier-id"
          },
          "productId": {
            "type": "string",
            "example": "product-id"
          },
          "returnDate": {
            "type": "string",
            "format": "date",
            "example": "2026-07-23"
          },
          "quantity": {
            "type": "integer",
            "minimum": 1,
            "example": 1
          },
          "reason": {
            "type": "string",
            "minLength": 3,
            "example": "Damaged item"
          },
          "status": {
            "type": "string",
            "enum": ["PENDING", "APPROVED", "PROCESSING", "REJECTED"],
            "example": "PENDING"
          }
        },
        "description": "Creates or edits a pending purchase return. Unit cost and refund are always calculated by the server from the selected received purchase item."
      },
      "RoleClonePayload": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "example": "Branch Manager Copy"
          },
          "slug": {
            "type": "string",
            "example": "branch-manager-copy"
          },
          "description": {
            "type": "string",
            "example": "Cloned role for the new branch"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "RoleItem": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "example": "role-admin"
          },
          "name": {
            "type": "string",
            "example": "Admin"
          },
          "description": {
            "type": "string",
            "example": "Company admin role"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "permissions": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/PermissionItem"
            }
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          }
        }
      },
      "RolePayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Store Manager"
          },
          "description": {
            "type": "string",
            "example": "Can manage store operations"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "permissionIds": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "example": [
              "perm-dashboard-view",
              "perm-products-view"
            ]
          },
          "permissions": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "example": [
              "dashboard.view",
              "products.view",
              "sales.view"
            ]
          }
        }
      },
      "SaleStatusPayload": {
        "type": "object",
        "required": [
          "status"
        ],
        "properties": {
          "status": {
            "type": "string",
            "example": "COMPLETED"
          }
        }
      },
      "SaleReturnPayload": {
        "type": "object",
        "required": [
          "reason"
        ],
        "properties": {
          "reason": {
            "type": "string",
            "minLength": 3,
            "maxLength": 500,
            "example": "Customer returned the complete order"
          }
        }
      },
      "SettingsPagePayload": {
        "type": "object",
        "properties": {
          "data": {
            "type": "object",
            "description": "Settings key/value object for the selected settings page.",
            "additionalProperties": true,
            "example": {
              "companyName": "Zensoft POS",
              "timezone": "Asia/Dhaka",
              "currency": "BDT"
            }
          }
        }
      },
      "StockAdjustmentPayload": {
        "type": "object",
        "required": [
          "productId",
          "quantity",
          "type",
          "date"
        ],
        "properties": {
          "productId": {
            "type": "string",
            "example": "product-id"
          },
          "productBatchId": {
            "type": "string",
            "nullable": true,
            "example": "batch-id",
            "description": "Required when the selected product has active stock batches."
          },
          "warehouseId": {
            "type": "string",
            "nullable": true,
            "example": "warehouse-id"
          },
          "storeId": {
            "type": "string",
            "nullable": true,
            "example": "store-id"
          },
          "quantity": {
            "type": "integer",
            "minimum": 1,
            "example": 10
          },
          "type": {
            "type": "string",
            "enum": [
              "INCREASE",
              "DECREASE",
              "DAMAGE",
              "EXPIRED"
            ],
            "example": "INCREASE"
          },
          "reason": {
            "type": "string",
            "nullable": true,
            "example": "Manual stock correction"
          },
          "date": {
            "type": "string",
            "format": "date",
            "example": "2026-07-16"
          }
        }
      },
      "StockAlertSettingPayload": {
        "type": "object",
        "required": [
          "quantityAlert"
        ],
        "properties": {
          "quantityAlert": {
            "type": "number",
            "example": 5
          }
        }
      },
      "StockBatchPayload": {
        "type": "object",
        "required": [
          "productId"
        ],
        "properties": {
          "productId": {
            "type": "string",
            "example": "product-uuid"
          },
          "warehouseId": {
            "type": "string",
            "nullable": true,
            "example": "warehouse-uuid"
          },
          "storeId": {
            "type": "string",
            "nullable": true,
            "example": "store-uuid"
          },
          "batchNo": {
            "type": "string",
            "example": "BATCH-2026-001",
            "description": "Generated automatically when omitted."
          },
          "quantity": {
            "type": "integer",
            "minimum": 0,
            "example": 50
          },
          "costPrice": {
            "type": "number",
            "minimum": 0,
            "example": 75
          },
          "sellingPrice": {
            "type": "number",
            "nullable": true,
            "minimum": 0,
            "example": 100
          },
          "manufacturedDate": {
            "type": "string",
            "format": "date",
            "nullable": true,
            "example": "2026-07-01"
          },
          "expiryDate": {
            "type": "string",
            "format": "date",
            "nullable": true,
            "example": "2027-07-01"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "StockNotificationGenerationData": {
        "type": "object",
        "properties": {
          "created": {
            "type": "integer",
            "example": 4
          },
          "skipped": {
            "type": "integer",
            "example": 2
          },
          "lowStockProducts": {
            "type": "integer",
            "example": 3
          },
          "expiredBatches": {
            "type": "integer",
            "example": 1
          },
          "expiringSoonBatches": {
            "type": "integer",
            "example": 2
          }
        }
      },
      "StockTransferPayload": {
        "type": "object",
        "required": [
          "productId",
          "productBatchId",
          "toWarehouseId",
          "quantity"
        ],
        "properties": {
          "productId": {
            "type": "string",
            "example": "product-id"
          },
          "productBatchId": {
            "type": "string",
            "description": "Exact source batch to decrement",
            "example": "source-batch-id"
          },
          "fromWarehouseId": {
            "type": "string",
            "description": "Optional consistency check; the source batch remains authoritative",
            "example": "source-warehouse-id"
          },
          "toWarehouseId": {
            "type": "string",
            "example": "target-warehouse-id"
          },
          "quantity": {
            "type": "integer",
            "minimum": 1,
            "example": 5
          },
          "referenceNo": {
            "type": "string",
            "maxLength": 100,
            "description": "Optional unique reference; generated by the server when omitted"
          },
          "date": {
            "type": "string",
            "format": "date",
            "description": "Defaults to the current date"
          }
        }
      },
      "StorePayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Main Store"
          },
          "userName": {
            "type": "string",
            "example": "mainstore"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "store@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "address": {
            "type": "string",
            "example": "Dhaka"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "SubCategoryPayload": {
        "type": "object",
        "required": [
          "name",
          "categoryId"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Laptop"
          },
          "categoryId": {
            "type": "string",
            "example": "category-id"
          },
          "code": {
            "type": "string",
            "example": "SUB-001"
          },
          "description": {
            "type": "string",
            "example": "Laptop items"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageUrlInput"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Alias of the image field."
          }
        }
      },
      "SuperAdminCompanyPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Zensoft Lab"
          },
          "company": {
            "type": "string",
            "example": "Zensoft Lab"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "admin@zensoftlab.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801000000000"
          },
          "domain": {
            "type": "string",
            "example": "zensoftlab.com"
          },
          "address": {
            "type": "string",
            "example": "Dhaka, Bangladesh"
          },
          "status": {
            "oneOf": [
              {
                "type": "boolean"
              },
              {
                "type": "string"
              }
            ],
            "example": "Active"
          },
          "ownerName": {
            "type": "string",
            "description": "Required when creating a company or provisioning a missing tenant admin.",
            "example": "Tenant Owner"
          },
          "ownerEmail": {
            "type": "string",
            "format": "email",
            "description": "Globally unique login email for the tenant Admin account.",
            "example": "owner@example.com"
          },
          "ownerPhone": {
            "type": "string",
            "nullable": true,
            "example": "+8801712345678"
          },
          "ownerPassword": {
            "type": "string",
            "format": "password",
            "writeOnly": true,
            "description": "Optional temporary password. If omitted while creating a company or provisioning a missing owner, a strong password is generated and returned once in data.provisioning."
          }
        }
      },
      "SuperAdminCompanyLifecyclePayload": {
        "type": "object",
        "required": [
          "action"
        ],
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "suspend",
              "reactivate"
            ],
            "description": "Changes tenant access state and revokes all existing tenant sessions."
          }
        }
      },
      "SuperAdminOwnerPasswordResetPayload": {
        "type": "object",
        "properties": {
          "ownerPassword": {
            "type": "string",
            "format": "password",
            "writeOnly": true,
            "description": "Optional policy-compliant password. A secure temporary password is generated when omitted."
          }
        }
      },
      "SuperAdminOwnershipTransferPayload": {
        "type": "object",
        "required": [
          "newOwnerEmail"
        ],
        "properties": {
          "targetUserId": {
            "type": "string",
            "description": "Optional existing user ID from the same company."
          },
          "newOwnerEmail": {
            "type": "string",
            "format": "email",
            "description": "Existing active company-user email or a new globally unique login email."
          },
          "newOwnerName": {
            "type": "string",
            "description": "Required when the email does not belong to an existing company user."
          },
          "newOwnerPhone": {
            "type": "string",
            "nullable": true
          },
          "newOwnerPassword": {
            "type": "string",
            "format": "password",
            "writeOnly": true,
            "description": "Optional for an existing user. Generated securely for a new user when omitted."
          }
        }
      },
      "SuperAdminDomainPayload": {
        "type": "object",
        "required": [
          "companyName",
          "domain"
        ],
        "properties": {
          "companyName": {
            "type": "string",
            "example": "Zensoft Lab"
          },
          "domain": {
            "type": "string",
            "description": "Canonical hostname. Protocol, www prefix, path, query, fragment, port and trailing dot are removed before uniqueness validation.",
            "example": "zensoftlab.com"
          },
          "provider": {
            "type": "string",
            "example": "Cloudflare"
          },
          "plan": {
            "type": "string",
            "example": "Business"
          },
          "sslStatus": {
            "type": "string",
            "example": "Active"
          },
          "renewalDate": {
            "type": "string",
            "format": "date",
            "example": "2027-05-23"
          },
          "status": {
            "type": "string",
            "example": "Connected"
          },
          "note": {
            "type": "string",
            "example": "Primary client domain"
          }
        }
      },
      "SuperAdminPackagePayload": {
        "type": "object",
        "required": [
          "packageName"
        ],
        "properties": {
          "packageName": {
            "type": "string",
            "example": "Business"
          },
          "packageCode": {
            "type": "string",
            "description": "Unique normalized package code. Derived from packageName when omitted.",
            "example": "BUSINESS"
          },
          "price": {
            "type": "number",
            "example": 79
          },
          "billingCycle": {
            "type": "string",
            "example": "Monthly"
          },
          "maxUsers": {
            "type": "integer",
            "example": 25
          },
          "maxStores": {
            "type": "integer",
            "example": 5
          },
          "features": {
            "type": "string",
            "example": "POS, Inventory, Reports, HRM"
          },
          "description": {
            "type": "string",
            "example": "Growing business package"
          },
          "status": {
            "type": "string",
            "example": "Active"
          },
          "gracePeriodDays": {
            "type": "integer",
            "minimum": 0,
            "maximum": 90,
            "default": 7,
            "description": "Number of days a tenant retains access after a paid period expires."
          }
        }
      },
      "SuperAdminSubscriptionActivationPayload": {
        "type": "object",
        "properties": {
          "periodStart": {
            "type": "string",
            "format": "date-time",
            "description": "Optional activation instant. Defaults to the current time."
          },
          "expiryDate": {
            "type": "string",
            "format": "date-time",
            "nullable": true,
            "description": "Optional explicit expiry. Monthly and yearly periods are calculated when omitted; lifetime subscriptions have no expiry."
          }
        }
      },
      "SuperAdminSubscriptionRenewalPayload": {
        "type": "object",
        "properties": {
          "transactionNo": { "type": "string", "description": "Unique renewal transaction number; generated when omitted." },
          "paymentMethod": { "type": "string", "example": "Card" },
          "amount": { "type": "number", "minimum": 0, "example": 79 },
          "currency": { "type": "string", "example": "USD" },
          "status": { "type": "string", "enum": ["Paid", "Active"], "default": "Paid" },
          "billingCycle": { "type": "string", "enum": ["Monthly", "Yearly", "Lifetime"] },
          "autoRenew": { "type": "boolean" },
          "expiryDate": { "type": "string", "format": "date-time", "nullable": true },
          "note": { "type": "string" }
        }
      },
      "SuperAdminSubscriptionCancellationPayload": {
        "type": "object",
        "properties": {
          "immediate": {
            "type": "boolean",
            "default": false,
            "description": "When false, access continues until the current period ends. Lifetime plans must be cancelled immediately."
          }
        }
      },
      "SuperAdminResourceListResponse": {
        "type": "object",
        "properties": {
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "additionalProperties": true
            }
          },
          "summary": {
            "type": "object",
            "additionalProperties": true
          },
          "referenceOptions": {
            "type": "object",
            "description": "Reference data used by relation-aware transaction and subscription forms.",
            "additionalProperties": true
          },
          "pagination": {
            "type": "object",
            "properties": {
              "total": {
                "type": "integer",
                "example": 25
              },
              "page": {
                "type": "integer",
                "example": 1
              },
              "limit": {
                "type": "integer",
                "example": 10
              },
              "totalPages": {
                "type": "integer",
                "example": 3
              }
            }
          }
        }
      },
      "SuperAdminTransactionPayload": {
        "type": "object",
        "required": [
          "companyId",
          "packageId",
          "amount"
        ],
        "properties": {
          "transactionNo": {
            "type": "string",
            "description": "Unique transaction identifier. Generated when omitted during creation.",
            "example": "TXN-M2ABC123-A1B2C3D4"
          },
          "companyId": {
            "type": "string",
            "description": "Existing non-deleted company ID.",
            "example": "9d8a4c19-7c22-4f16-a765-90b9921c144f"
          },
          "packageId": {
            "type": "string",
            "description": "Existing Super Admin package ID.",
            "example": "ad83e11d-3f8b-4ad4-b451-a52f41b41fd2"
          },
          "companyName": {
            "type": "string",
            "description": "Backward-compatible lookup value; the server stores the selected company name snapshot.",
            "example": "Zensoft Lab"
          },
          "packageName": {
            "type": "string",
            "description": "Backward-compatible lookup value; the server stores the selected package name snapshot.",
            "example": "Business"
          },
          "billingCycle": {
            "type": "string",
            "enum": ["Monthly", "Yearly", "Lifetime"],
            "example": "Monthly"
          },
          "autoRenew": {
            "type": "boolean",
            "default": false,
            "example": true
          },
          "activateNow": {
            "type": "boolean",
            "default": true,
            "description": "When a new transaction is Paid, activate it as the company's current subscription in the same transaction."
          },
          "paymentMethod": {
            "type": "string",
            "example": "Card"
          },
          "amount": {
            "type": "number",
            "minimum": 0,
            "example": 79
          },
          "currency": {
            "type": "string",
            "example": "USD"
          },
          "status": {
            "type": "string",
            "example": "Paid"
          },
          "purchaseDate": {
            "type": "string",
            "format": "date",
            "example": "2026-06-29"
          },
          "expiryDate": {
            "type": "string",
            "format": "date",
            "example": "2027-06-29"
          },
          "note": {
            "type": "string",
            "example": "Subscription payment"
          }
        }
      },
      "SupplierPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "code": {
            "type": "string",
            "example": "SUP-001"
          },
          "name": {
            "type": "string",
            "example": "ABC Supplier"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "supplier@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "country": {
            "type": "string",
            "example": "Bangladesh"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageUrlInput"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Alias of the image field."
          }
        }
      },
      "UnitPayload": {
        "type": "object",
        "required": [
          "name",
          "shortName"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Kilogram"
          },
          "shortName": {
            "type": "string",
            "example": "kg"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "UpdateUserPayload": {
        "type": "object",
        "properties": {
          "employeeId": {
            "type": "string",
            "nullable": true,
            "description": "Explicit same-company active employee link; changes require hrm.employees.update in addition to the user route permission. An existing credential history requires reviewed reassignment."
          },
          "expectedEmployeeId": {
            "type": "string",
            "nullable": true,
            "description": "Optional expected current link (null for unlinked); a mismatch returns 409."
          },
          "fullName": {
            "type": "string",
            "example": "Updated User"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "updated@example.com"
          },
          "password": {
            "type": "string",
            "example": "NewPass@123456"
          },
          "phone": {
            "type": "string",
            "example": "+8801700000000"
          },
          "roleId": {
            "type": "string",
            "example": "role-manager"
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          }
        }
      },
      "UserItem": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "example": "user-001"
          },
          "fullName": {
            "type": "string",
            "example": "Udoy Chowdhury"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "admin@zensoftlab.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801700000000"
          },
          "avatar": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "string",
            "example": "ACTIVE"
          },
          "roleId": {
            "type": "string",
            "nullable": true,
            "example": "role-admin"
          },
          "role": {
            "$ref": "#/components/schemas/RoleItem"
          },
          "permissions": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "example": [
              "dashboard.view",
              "products.view"
            ]
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          }
        }
      },
      "WarehousePayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Main Warehouse"
          },
          "contactPerson": {
            "type": "string",
            "example": "John Doe"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "address": {
            "type": "string",
            "example": "Dhaka"
          },
          "totalProducts": {
            "type": "number",
            "example": 100
          },
          "stock": {
            "type": "number",
            "example": 500
          },
          "qty": {
            "type": "number",
            "example": 50
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageUrlInput"
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Alias of the image field."
          }
        }
      },
      "WarrantyPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "1 Year Warranty"
          },
          "description": {
            "type": "string",
            "example": "One year service warranty"
          },
          "duration": {
            "type": "string",
            "example": "12 Months"
          },
          "status": {
            "type": "boolean",
            "example": true
          }
        }
      },
      "ManagedImageUrlInput": {
        "type": "string",
        "format": "uri",
        "nullable": true,
        "example": "https://images.example.com/item.png",
        "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected."
      },
      "ManagedImageFile": {
        "type": "string",
        "format": "binary",
        "description": "Image file upload. Maximum 5 MB at the route layer; only image/* MIME types are accepted. The file is stored in the company-scoped Cloudinary folder."
      },
      "CustomerMultipartPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "code": {
            "type": "string",
            "example": "CUS-001"
          },
          "name": {
            "type": "string",
            "example": "John Customer"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "customer@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "country": {
            "type": "string",
            "example": "Bangladesh"
          },
          "address": {
            "type": "string",
            "example": "Dhaka"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageFile"
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Used when no image file is supplied."
          }
        },
        "description": "Multipart variant. If both a file and imageUrl are supplied, the uploaded file takes precedence."
      },
      "SupplierMultipartPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "code": {
            "type": "string",
            "example": "SUP-001"
          },
          "name": {
            "type": "string",
            "example": "ABC Supplier"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "supplier@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "country": {
            "type": "string",
            "example": "Bangladesh"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageFile"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Used when no image file is supplied."
          }
        },
        "description": "Multipart variant. If both a file and imageUrl are supplied, the uploaded file takes precedence."
      },
      "BillerMultipartPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Main Biller"
          },
          "companyName": {
            "type": "string",
            "example": "Zensoft"
          },
          "email": {
            "type": "string",
            "format": "email",
            "example": "biller@example.com"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "country": {
            "type": "string",
            "example": "Bangladesh"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageFile"
          },
          "address": {
            "type": "string",
            "example": "Dhaka"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Used when no image file is supplied."
          }
        },
        "description": "Multipart variant. If both a file and imageUrl are supplied, the uploaded file takes precedence."
      },
      "WarehouseMultipartPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Main Warehouse"
          },
          "contactPerson": {
            "type": "string",
            "example": "John Doe"
          },
          "phone": {
            "type": "string",
            "example": "+8801712345678"
          },
          "address": {
            "type": "string",
            "example": "Dhaka"
          },
          "totalProducts": {
            "type": "number",
            "example": 100
          },
          "stock": {
            "type": "number",
            "example": 500
          },
          "qty": {
            "type": "number",
            "example": 50
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageFile"
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Used when no image file is supplied."
          }
        },
        "description": "Multipart variant. If both a file and imageUrl are supplied, the uploaded file takes precedence."
      },
      "BrandMultipartPayload": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Apple"
          },
          "slug": {
            "type": "string",
            "example": "apple"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageFile"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Used when no image file is supplied."
          },
          "logoFile": {
            "type": "string",
            "format": "binary",
            "description": "Image file upload. Maximum 5 MB at the route layer; only image/* MIME types are accepted. The file is stored in the company-scoped Cloudinary folder. Accepted brand-logo alias; image is the preferred field name."
          },
          "brandLogo": {
            "type": "string",
            "format": "binary",
            "description": "Image file upload. Maximum 5 MB at the route layer; only image/* MIME types are accepted. The file is stored in the company-scoped Cloudinary folder. Accepted brand-logo alias; image is the preferred field name."
          },
          "imageUpload": {
            "type": "string",
            "format": "binary",
            "description": "Image file upload. Maximum 5 MB at the route layer; only image/* MIME types are accepted. The file is stored in the company-scoped Cloudinary folder. Accepted brand-logo alias; image is the preferred field name."
          },
          "imageFile": {
            "type": "string",
            "format": "binary",
            "description": "Image file upload. Maximum 5 MB at the route layer; only image/* MIME types are accepted. The file is stored in the company-scoped Cloudinary folder. Accepted brand-logo alias; image is the preferred field name."
          }
        },
        "description": "Multipart variant. If both a file and imageUrl are supplied, the uploaded file takes precedence."
      },
      "SubCategoryMultipartPayload": {
        "type": "object",
        "required": [
          "name",
          "categoryId"
        ],
        "properties": {
          "name": {
            "type": "string",
            "example": "Laptop"
          },
          "categoryId": {
            "type": "string",
            "example": "category-id"
          },
          "code": {
            "type": "string",
            "example": "SUB-001"
          },
          "description": {
            "type": "string",
            "example": "Laptop items"
          },
          "image": {
            "$ref": "#/components/schemas/ManagedImageFile"
          },
          "status": {
            "type": "boolean",
            "example": true
          },
          "imageUrl": {
            "type": "string",
            "format": "uri",
            "nullable": true,
            "example": "https://images.example.com/item.png",
            "description": "Public HTTP/HTTPS image URL. External URLs are downloaded server-side with SSRF protection, validated as image content, uploaded to the authenticated company's Cloudinary folder, and only the resulting managed Cloudinary URL is stored. Existing managed Cloudinary URLs are reused. Send null or an empty string to clear an existing image. Base64 data URLs are rejected. Used when no image file is supplied."
          }
        },
        "description": "Multipart variant. If both a file and imageUrl are supplied, the uploaded file takes precedence."
      }
    }
  },
  "paths": {
    "/audit-logs": {
      "get": {
        "tags": [
          "Audit Logs"
        ],
        "summary": "List and filter audit logs",
        "description": "Requires auditLogs.view. Normal users are automatically restricted to their own company; Super Admin may optionally filter by companyId.",
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "module",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "action",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string",
              "example": "SUCCESS"
            }
          },
          {
            "in": "query",
            "name": "from",
            "schema": {
              "type": "string",
              "format": "date-time"
            }
          },
          {
            "in": "query",
            "name": "to",
            "schema": {
              "type": "string",
              "format": "date-time"
            }
          },
          {
            "in": "query",
            "name": "userId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Super Admin only."
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 20
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Audit logs fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/audit-logs/{id}": {
      "delete": {
        "tags": [
          "Audit Logs"
        ],
        "summary": "Delete one audit log",
        "description": "Requires auditLogs.delete. Company scoping is enforced for non-Super Admin users.",
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Resource ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Audit log deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Audit log not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/audit-logs/prune": {
      "post": {
        "tags": [
          "Audit Logs"
        ],
        "summary": "Delete old audit logs by retention age",
        "description": "Requires auditLogs.prune. olderThanDays may be sent in the JSON body or query string. The minimum is one day and the default is 90 days.",
        "parameters": [
          {
            "in": "query",
            "name": "olderThanDays",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 90
            }
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/AuditLogPrunePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Old audit logs deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/auth/login": {
      "post": {
        "summary": "Login with validation, throttling and failed-attempt lockout",
        "tags": [
          "Auth"
        ],
        "description": "Public login endpoint protected by IP rate limiting, Zod validation and company-configured failed-attempt lockout. On success, the JWT is stored in an HttpOnly cookie and is not exposed in the JSON response. Account status is checked only after the password is verified.",
        "responses": {
          "200": {
            "description": "Login successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/AuthUserWithPermissions"
                }
              }
            }
          },
          "400": {
            "description": "Invalid email or password payload",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Invalid email or password"
          },
          "403": {
            "description": "Authenticated credentials belong to an inactive user or company"
          },
          "429": {
            "description": "Login rate limit or failed-attempt lockout reached",
            "headers": {
              "Retry-After": {
                "schema": {
                  "type": "integer"
                }
              }
            }
          }
        },
        "security": [],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/LoginRequest"
              }
            }
          }
        }
      }
    },
    "/auth/login-preview": {
      "get": {
        "tags": [
          "Auth"
        ],
        "summary": "Preview user identity before login",
        "description": "Rate-limited public endpoint used by the login screen. It returns only fullName and avatar for a valid match; user ID, email and account status are never exposed.",
        "security": [],
        "parameters": [
          {
            "in": "query",
            "name": "email",
            "schema": {
              "type": "string",
              "format": "email"
            },
            "description": "Email to preview. An empty email returns user: null."
          }
        ],
        "responses": {
          "200": {
            "description": "Login user preview fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "429": {
            "description": "Login preview rate limit reached",
            "headers": {
              "Retry-After": {
                "schema": {
                  "type": "integer"
                }
              }
            }
          }
        }
      }
    },
    "/auth/logout": {
      "post": {
        "summary": "Clear the HttpOnly authentication cookie",
        "tags": [
          "Auth"
        ],
        "description": "Clears the browser authentication cookie. Cookie-authenticated mutation requests are protected by trusted-Origin validation.",
        "security": [],
        "responses": {
          "200": {
            "description": "Logout successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "403": {
            "description": "Untrusted request origin"
          }
        }
      }
    },
    "/auth/me": {
      "get": {
        "summary": "Get current authenticated user with role and permissions",
        "tags": [
          "Auth"
        ],
        "responses": {
          "200": {
            "description": "Current user with permissions",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/AuthUserWithPermissions"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/backup/companies": {
      "get": {
        "tags": [
          "Backup & Restore"
        ],
        "summary": "List companies available for backup",
        "description": "Requires any of settings.backup.history, settings.backup.export, settings.backup.download, settings.backup.verify or settings.backup.preview. Super Admin receives all companies and may select one. A normal company user receives only their own company.",
        "responses": {
          "200": {
            "description": "Backup companies fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean"
                    },
                    "message": {
                      "type": "string"
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "companies": {
                          "type": "array",
                          "items": {
                            "$ref": "#/components/schemas/BackupCompanyItem"
                          }
                        },
                        "selectedCompanyId": {
                          "type": "string"
                        },
                        "canSelectCompany": {
                          "type": "boolean"
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "400": {
            "description": "A company-scoped account is required",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires any of settings.backup.history, settings.backup.export, settings.backup.download, settings.backup.verify or settings.backup.preview"
          }
        }
      }
    },
    "/backup/export": {
      "get": {
        "tags": [
          "Backup & Restore"
        ],
        "summary": "Download a company-scoped JSON backup",
        "description": "Requires settings.backup.export. Normal users can export only their own company. Super Admin may supply companyId. Version 2 includes inventory, sales, purchases, stock, bank accounts, money transfers, HRM shifts/leaves/holidays/payroll, promotions, notifications, scoped notification dismissal records, messages and delete-account requests. Passwords are excluded, sensitive settings are redacted, SHA-256 integrity metadata is included and a successful export is written to AuditLog.",
        "parameters": [
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Target company. Required for a company-less Super Admin; normal users may only use their own company ID."
          }
        ],
        "responses": {
          "200": {
            "description": "JSON backup file",
            "headers": {
              "Content-Disposition": {
                "schema": {
                  "type": "string"
                },
                "description": "Attachment filename."
              },
              "X-Backup-Checksum": {
                "schema": {
                  "type": "string"
                },
                "description": "SHA-256 checksum of the backup data section."
              }
            },
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": true
                }
              }
            }
          },
          "400": {
            "description": "Select a company before creating the backup",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Not authorized to back up another company",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "404": {
            "description": "Company not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/backup/history": {
      "get": {
        "tags": [
          "Backup & Restore"
        ],
        "summary": "Get recent manual and scheduled backup history",
        "description": "Requires settings.backup.history. Returns the latest 20 successful manual downloads and scheduled Cloudinary backups stored in AuditLog. Scheduled items include downloadAvailable when an authenticated raw asset is present. Non-Super Admin users cannot request another company.",
        "parameters": [
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Required for a company-less Super Admin; ignored unless authorized."
          }
        ],
        "responses": {
          "200": {
            "description": "Backup history fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "You cannot view backup history for another company",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/backup/recovery-status": {
      "get": {
        "tags": [
          "Backup & Restore"
        ],
        "summary": "Get company backup recovery readiness",
        "description": "Requires settings.backup.history. Reports whether scheduled backup is enabled, whether the latest stored backup is current, and whether it has passed server-side read-back verification. Super Admin may supply companyId; normal users are limited to their own company.",
        "parameters": [
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Target company for Super Admin. Normal users may only use their own company."
          }
        ],
        "responses": {
          "200": {
            "description": "Recovery readiness fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.backup.history"
          },
          "404": {
            "description": "Company not found"
          }
        }
      }
    },
    "/backup/history/{backupId}/verify": {
      "post": {
        "tags": [
          "Backup & Restore"
        ],
        "summary": "Read back and verify a stored scheduled backup",
        "description": "Requires settings.backup.verify. Downloads the authenticated stored JSON backup server-side, enforces size and timeout limits, validates backup format/company/checksum/record counts/password exclusion, compares the scheduler audit checksum, and records the verification result in AuditLog metadata. No business data is restored or changed.",
        "parameters": [
          {
            "in": "path",
            "name": "backupId",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Optional company scope for Super Admin."
          }
        ],
        "responses": {
          "200": {
            "description": "Stored backup verification completed",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Backup ID or company scope is missing"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.backup.verify"
          },
          "404": {
            "description": "Stored scheduled backup not found"
          },
          "413": {
            "description": "Stored backup exceeds verification size limit"
          },
          "502": {
            "description": "Stored backup could not be downloaded for verification"
          },
          "504": {
            "description": "Stored backup read-back verification timed out"
          }
        }
      }
    },
    "/backup/history/{backupId}/download": {
      "get": {
        "tags": [
          "Backup & Restore"
        ],
        "summary": "Create a temporary download link for a stored scheduled backup",
        "description": "Requires settings.backup.download. Validates company ownership and returns a short-lived signed Cloudinary download URL for a scheduled backup stored as an authenticated raw JSON asset. Manual browser downloads are not stored and therefore cannot be downloaded from history.",
        "parameters": [
          {
            "in": "path",
            "name": "backupId",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "AuditLog ID of the scheduled backup."
          },
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Optional company filter for Super Admin. Normal users may only use their own company."
          }
        ],
        "responses": {
          "200": {
            "description": "Temporary signed download URL created",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string"
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "backupId": {
                          "type": "string"
                        },
                        "companyId": {
                          "type": "string"
                        },
                        "fileName": {
                          "type": "string",
                          "example": "demo-retail-pos-backup-2026-07-19.json"
                        },
                        "downloadUrl": {
                          "type": "string",
                          "format": "uri",
                          "description": "Short-lived signed Cloudinary download URL."
                        },
                        "expiresInSeconds": {
                          "type": "integer",
                          "example": 300
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "400": {
            "description": "Backup ID or company scope is missing",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Not authorized to download another company backup",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "404": {
            "description": "Stored scheduled backup not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/backup/restore/preview": {
      "post": {
        "tags": [
          "Backup & Restore"
        ],
        "summary": "Validate a backup file before restore",
        "description": "Requires settings.backup.preview. Performs a read-only compatibility preview for backup versions 1 and 2. No database record is inserted, updated or deleted. Validates JSON format, backup version, company ownership, SHA-256 integrity, complete record counts and unexpected password fields. Maximum file size: 25 MB.",
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/BackupRestorePreviewRequest"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Backup preview completed",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string"
                    },
                    "data": {
                      "$ref": "#/components/schemas/BackupRestorePreviewData"
                    }
                  }
                }
              }
            }
          },
          "400": {
            "description": "Missing file, invalid JSON or unsupported upload",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.backup.preview"
          },
          "413": {
            "description": "Backup file exceeds 25 MB"
          }
        }
      }
    },
    "/billers": {
      "get": {
        "summary": "Get all billers",
        "tags": [
          "Billers"
        ],
        "responses": {
          "200": {
            "description": "Get all billers successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create biller",
        "tags": [
          "Billers"
        ],
        "responses": {
          "201": {
            "description": "Create biller successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BillerPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/BillerMultipartPayload"
              }
            }
          }
        },
        "description": "Requires billers.create permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. External URLs are securely imported into the company Cloudinary folder before the database record is saved. Managed Cloudinary URLs are reused, Base64 images are rejected, and uploaded files take precedence over URLs."
      }
    },
    "/billers/{id}": {
      "get": {
        "summary": "Get biller by ID",
        "tags": [
          "Billers"
        ],
        "responses": {
          "200": {
            "description": "Get biller by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update biller",
        "tags": [
          "Billers"
        ],
        "responses": {
          "200": {
            "description": "Update biller successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BillerPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/BillerMultipartPayload"
              }
            }
          }
        },
        "description": "Requires billers.update permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. Omitting both preserves the current image; null or an empty string clears it. A replacement is uploaded/imported before database persistence, and the previous managed Cloudinary asset is removed only after a successful save. Base64 image values are rejected."
      },
      "delete": {
        "summary": "Delete biller",
        "tags": [
          "Billers"
        ],
        "responses": {
          "200": {
            "description": "Delete biller successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked for a received purchase to preserve stock history"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/brands": {
      "get": {
        "summary": "Get all brands",
        "tags": [
          "Brands"
        ],
        "responses": {
          "200": {
            "description": "Get all brands successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create brand",
        "tags": [
          "Brands"
        ],
        "responses": {
          "201": {
            "description": "Create brand successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BrandPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/BrandMultipartPayload"
              }
            }
          }
        },
        "description": "Requires brands.create permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image (preferred), logoFile, brandLogo, imageUpload, or imageFile. External URLs are securely imported into the company Cloudinary folder before the database record is saved. Managed Cloudinary URLs are reused, Base64 images are rejected, and uploaded files take precedence over URLs."
      }
    },
    "/brands/{id}": {
      "get": {
        "summary": "Get brand by ID",
        "tags": [
          "Brands"
        ],
        "responses": {
          "200": {
            "description": "Get brand by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update brand",
        "tags": [
          "Brands"
        ],
        "responses": {
          "200": {
            "description": "Update brand successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BrandPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/BrandMultipartPayload"
              }
            }
          }
        },
        "description": "Requires brands.update permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image (preferred), logoFile, brandLogo, imageUpload, or imageFile. Omitting both preserves the current image; null or an empty string clears it. A replacement is uploaded/imported before database persistence, and the previous managed Cloudinary asset is removed only after a successful save. Base64 image values are rejected."
      },
      "delete": {
        "summary": "Delete brand",
        "tags": [
          "Brands"
        ],
        "responses": {
          "200": {
            "description": "Delete brand successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/categories": {
      "get": {
        "summary": "Get all categories",
        "tags": [
          "Categories"
        ],
        "responses": {
          "200": {
            "description": "Get all categories successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create category",
        "tags": [
          "Categories"
        ],
        "responses": {
          "201": {
            "description": "Create category successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CategoryPayload"
              }
            }
          }
        }
      }
    },
    "/categories/{id}": {
      "get": {
        "summary": "Get category by ID",
        "tags": [
          "Categories"
        ],
        "responses": {
          "200": {
            "description": "Get category by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update category",
        "tags": [
          "Categories"
        ],
        "responses": {
          "200": {
            "description": "Update category successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CategoryPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete category",
        "tags": [
          "Categories"
        ],
        "responses": {
          "200": {
            "description": "Delete category successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/currency": {
      "get": {
        "tags": [
          "Currency"
        ],
        "summary": "Get currency options and selected preference",
        "description": "Returns the base currency, selected currency and supported country/currency list. Currency rates are calculated from the base currency BDT. The frontend header country selector and settings currency page use this endpoint to stay synced.",
        "responses": {
          "200": {
            "description": "Currency options fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string",
                      "example": "Currency options fetched successfully"
                    },
                    "data": {
                      "$ref": "#/components/schemas/CurrencyStateData"
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/currency/convert": {
      "post": {
        "tags": [
          "Currency"
        ],
        "summary": "Convert BDT amount to selected currency",
        "description": "Converts a numeric amount stored in base currency BDT to the requested currency. This endpoint is useful when the frontend needs backend-verified conversion for a single amount.",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CurrencyConvertPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Currency converted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string",
                      "example": "Currency converted successfully"
                    },
                    "data": {
                      "$ref": "#/components/schemas/CurrencyConvertData"
                    }
                  }
                }
              }
            }
          },
          "400": {
            "description": "Unsupported currency selected"
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/currency/preference": {
      "put": {
        "tags": [
          "Currency"
        ],
        "summary": "Save selected currency preference",
        "description": "Saves the selected currency for the current company scope. Product, sales, purchase, stock valuation, reports, finance, HRM, POS and promo money values can then be displayed using this selected currency on the frontend.",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CurrencyPreferencePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Currency preference saved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string",
                      "example": "Currency preference saved successfully"
                    },
                    "data": {
                      "$ref": "#/components/schemas/CurrencyStateData"
                    }
                  }
                }
              }
            }
          },
          "400": {
            "description": "Unsupported currency selected"
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/currency/rates": {
      "put": {
        "tags": [
          "Currency"
        ],
        "summary": "Save manual exchange rates",
        "description": "Requires settings.financial.update. Stores company-scoped currency-rate overrides in AppSetting. Rates must be positive and all supported non-BDT currencies must be supplied.",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "oneOf": [
                  {
                    "$ref": "#/components/schemas/CurrencyRatesPayload"
                  },
                  {
                    "type": "object",
                    "required": [
                      "rates"
                    ],
                    "properties": {
                      "rates": {
                        "$ref": "#/components/schemas/CurrencyRatesPayload"
                      }
                    }
                  }
                ]
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Currency rates saved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Missing or invalid currency rate",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.financial.update"
          }
        }
      }
    },
    "/currency/rates/reset": {
      "post": {
        "tags": [
          "Currency"
        ],
        "summary": "Reset manual exchange-rate overrides",
        "description": "Requires settings.financial.update. Removes company-scoped rate overrides and returns the current default/environment currency state.",
        "responses": {
          "200": {
            "description": "Currency rates reset successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.financial.update"
          }
        }
      }
    },
    "/customers": {
      "get": {
        "summary": "Get all customers",
        "tags": [
          "Customers"
        ],
        "responses": {
          "200": {
            "description": "Get all customers successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create customer",
        "tags": [
          "Customers"
        ],
        "responses": {
          "201": {
            "description": "Create customer successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CustomerPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/CustomerMultipartPayload"
              }
            }
          }
        },
        "description": "Requires customers.create permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. External URLs are securely imported into the company Cloudinary folder before the database record is saved. Managed Cloudinary URLs are reused, Base64 images are rejected, and uploaded files take precedence over URLs."
      }
    },
    "/customers/options": {
      "get": {
        "summary": "Get customer custom field configuration",
        "description": "Requires customers.view. Returns only the current company's customer custom field enable flag and label; does not require settings.view.",
        "tags": ["Customers"],
        "responses": {
          "200": { "description": "Customer custom field configuration", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden - requires customers.view" }
        }
      }
    },
    "/customers/{id}": {
      "get": {
        "summary": "Get customer by ID",
        "tags": [
          "Customers"
        ],
        "responses": {
          "200": {
            "description": "Get customer by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update customer",
        "tags": [
          "Customers"
        ],
        "responses": {
          "200": {
            "description": "Update customer successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CustomerPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/CustomerMultipartPayload"
              }
            }
          }
        },
        "description": "Requires customers.update permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. Omitting both preserves the current image; null or an empty string clears it. A replacement is uploaded/imported before database persistence, and the previous managed Cloudinary asset is removed only after a successful save. Base64 image values are rejected."
      },
      "delete": {
        "summary": "Delete customer",
        "tags": [
          "Customers"
        ],
        "responses": {
          "200": {
            "description": "Delete customer successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/dashboard/admin": {
      "get": {
        "summary": "Get admin dashboard analytics",
        "tags": [
          "Dashboard"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "range",
            "schema": {
              "type": "string",
              "example": "1Y"
            },
            "description": "Dashboard chart range"
          },
          {
            "in": "query",
            "name": "customerRange",
            "schema": {
              "type": "string",
              "example": "today"
            },
            "description": "Customer overview filter"
          }
        ],
        "responses": {
          "200": {
            "description": "Admin dashboard fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/dashboard/admin2": {
      "get": {
        "summary": "Get admin dashboard 2 analytics",
        "description": "Platform analytics are restricted to authenticated SUPER_ADMIN identities.",
        "tags": [
          "Dashboard"
        ],
        "responses": {
          "200": {
            "description": "Admin dashboard 2 fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/dashboard/admin2/{companyId}/reminder": {
      "post": {
        "summary": "Send dashboard plan reminder",
        "tags": [
          "Dashboard"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "companyId",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Company ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "additionalProperties": true
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Reminder sent successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Company not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/delete-account-requests": {
      "get": {
        "summary": "List delete account requests",
        "description": "Requires users.view permission. Supports search/status/date filters from the UI.",
        "tags": [
          "Delete Account Requests"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search by user name/email/reason"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string",
              "enum": [
                "ALL",
                "PENDING",
                "APPROVED",
                "REJECTED",
                "CANCELLED",
                "COMPLETED"
              ]
            },
            "description": "Filter by request status"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete account requests fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires users.view permission"
          }
        }
      },
      "post": {
        "summary": "Create delete account request",
        "description": "Requires users.deletion-requests.create and authorization over the referenced account. Non-pending status also requires review permission. Protected accounts are excluded.",
        "tags": [
          "Delete Account Requests"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/DeleteAccountRequestPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Delete account request created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires users.deletion-requests.create permission"
          }
        }
      }
    },
    "/delete-account-requests/{id}": {
      "get": {
        "summary": "Get delete account request by ID",
        "description": "Requires users.view permission.",
        "tags": [
          "Delete Account Requests"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Delete account request ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete account request fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires users.view permission"
          }
        }
      },
      "delete": {
        "summary": "Delete account request",
        "description": "Requires users.deletion-requests.delete and authorization over the referenced account; removes only the request, not the user.",
        "tags": [
          "Delete Account Requests"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Delete account request ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete account request deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires users.deletion-requests.delete permission"
          }
        }
      }
    },
    "/delete-account-requests/{id}/status": {
      "put": {
        "summary": "Update delete account request status",
        "description": "Requires users.deletion-requests.review and authorization over the referenced account. Completion with deactivation also requires users.status.deactivate. Completion with deactivation revokes existing sessions in the same transaction.",
        "tags": [
          "Delete Account Requests"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Delete account request ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/DeleteAccountRequestStatusPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Delete account request status updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires users.deletion-requests.review permission"
          }
        }
      }
    },
    "/ledgers/options": {
      "get": {
        "summary": "Get party ledger options",
        "description": "Returns company-scoped customers and suppliers only for the corresponding ledger view grants (unauthorized party arrays are empty), plus payment methods and statement transaction types.",
        "tags": ["Party Ledgers"],
        "responses": {
          "200": {"description": "Ledger options fetched successfully", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ApiSuccessResponse"}}}},
          "401": {"description": "Unauthorized"},
          "403": {"description": "Forbidden"}
        }
      }
    },
    "/ledgers/parties": {
      "get": {
        "summary": "Get customer or supplier ledger balances",
        "description": "Returns paginated company-scoped party balances, advances, overdue totals, aging and credit-limit warnings.",
        "tags": ["Party Ledgers"],
        "parameters": [
          {"in": "query", "name": "partyType", "required": true, "schema": {"type": "string", "enum": ["CUSTOMER", "SUPPLIER"]}},
          {"in": "query", "name": "search", "schema": {"type": "string"}},
          {"in": "query", "name": "status", "schema": {"type": "string"}},
          {"in": "query", "name": "page", "schema": {"type": "integer", "minimum": 1}},
          {"in": "query", "name": "limit", "schema": {"type": "integer", "minimum": 1, "maximum": 100}}
        ],
        "responses": {
          "200": {"description": "Party balances fetched successfully", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ApiSuccessResponse"}}}},
          "400": {"description": "Invalid party type"},
          "401": {"description": "Unauthorized"},
          "403": {"description": "Forbidden"}
        }
      }
    },
    "/ledgers/statement": {
      "get": {
        "summary": "Get a customer or supplier statement",
        "description": "Builds a running ledger from opening balance, invoices, bills, payments, returns, exchanges and manual settlements. Includes aging, advance and credit-limit status. Explicit export=1 requests additionally require the matching ledger export permission; normal paginated reads remain available to viewers.",
        "tags": ["Party Ledgers"],
        "parameters": [
          {"in": "query", "name": "partyType", "required": true, "schema": {"type": "string", "enum": ["CUSTOMER", "SUPPLIER"]}},
          {"in": "query", "name": "partyId", "required": true, "schema": {"type": "string"}},
          {"in": "query", "name": "startDate", "schema": {"type": "string", "format": "date"}},
          {"in": "query", "name": "endDate", "schema": {"type": "string", "format": "date"}},
          {"in": "query", "name": "export", "schema": {"type": "string", "enum": ["0", "1"]}, "description": "1 for CSV or print statement retrieval; requires the corresponding export grant."},
          {"in": "query", "name": "transactionType", "schema": {"type": "string"}},
          {"in": "query", "name": "page", "schema": {"type": "integer", "minimum": 1}},
          {"in": "query", "name": "limit", "schema": {"type": "integer", "minimum": 1, "maximum": 200}}
        ],
        "responses": {
          "200": {"description": "Party statement fetched successfully", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ApiSuccessResponse"}}}},
          "400": {"description": "Invalid filters"},
          "401": {"description": "Unauthorized"},
          "403": {"description": "Forbidden"},
          "404": {"description": "Party not found"}
        }
      }
    },
    "/ledgers/settlements": {
      "post": {
        "summary": "Create an atomic customer or supplier settlement",
        "description": "Requires the corresponding party ledger view and explicit settlement action permission (receipt, payment, refund or adjustment). Legacy finance.create alone does not authorize settlements. Uses a Serializable Prisma transaction, requestId idempotency, optimistic invoice claims, FIFO or explicit due allocation, unapplied advance tracking, payment reconciliation and audit history.",
        "tags": ["Party Ledgers"],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["partyType", "partyId", "type", "amount", "requestId"],
                "properties": {
                  "partyType": {"type": "string", "enum": ["CUSTOMER", "SUPPLIER"]},
                  "partyId": {"type": "string"},
                  "type": {"type": "string", "enum": ["CUSTOMER_RECEIPT", "CUSTOMER_REFUND", "SUPPLIER_PAYMENT", "SUPPLIER_REFUND", "ADJUSTMENT"]},
                  "amount": {"type": "number", "exclusiveMinimum": 0},
                  "adjustmentImpact": {"type": "number", "description": "Signed balance impact required for ADJUSTMENT."},
                  "paymentMethod": {"type": "string"},
                  "referenceNo": {"type": "string"},
                  "note": {"type": "string"},
                  "effectiveAt": {"type": "string", "format": "date-time"},
                  "autoAllocate": {"type": "boolean", "default": true},
                  "requestId": {"type": "string", "minLength": 8},
                  "allocations": {"type": "array", "items": {"type": "object", "additionalProperties": true}}
                }
              }
            }
          }
        },
        "responses": {
          "201": {"description": "Settlement processed successfully", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ApiSuccessResponse"}}}},
          "200": {"description": "Idempotent duplicate returned"},
          "400": {"description": "Invalid settlement"},
          "401": {"description": "Unauthorized"},
          "403": {"description": "Forbidden"},
          "404": {"description": "Party not found"},
          "409": {"description": "Duplicate payload mismatch or concurrent invoice change"}
        }
      }
    },
    "/finance/account-statement": {
      "get": {
        "summary": "Get Account Statement",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "accountId",
            "schema": {
              "type": "string"
            },
            "description": "Bank account ID where applicable"
          }
        ],
        "responses": {
          "200": {
            "description": "Account Statement fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/balance-sheet": {
      "get": {
        "summary": "Get Balance Sheet",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "accountId",
            "schema": {
              "type": "string"
            },
            "description": "Bank account ID where applicable"
          }
        ],
        "responses": {
          "200": {
            "description": "Balance Sheet fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/bank-accounts": {
      "get": {
        "summary": "Get bank accounts",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Account status"
          }
        ],
        "responses": {
          "200": {
            "description": "bank accounts fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create bank account",
        "tags": [
          "Finance & Accounts"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BankAccountPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "bank account created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/bank-accounts/{id}": {
      "put": {
        "summary": "Update bank account",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BankAccountPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "bank account updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete bank account",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "bank account deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/finance/cash-flow": {
      "get": {
        "summary": "Get Cash Flow",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "accountId",
            "schema": {
              "type": "string"
            },
            "description": "Bank account ID where applicable"
          }
        ],
        "responses": {
          "200": {
            "description": "Cash Flow fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/expenses": {
      "get": {
        "summary": "Get expenses",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "categoryId",
            "schema": {
              "type": "string"
            },
            "description": "Expense category ID"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Expense status"
          },
          {
            "in": "query",
            "name": "paymentMethod",
            "schema": {
              "type": "string"
            },
            "description": "Payment method"
          }
        ],
        "responses": {
          "200": {
            "description": "expenses fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create expense",
        "tags": [
          "Finance & Accounts"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/FinanceExpensePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "expense created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/expenses/{id}": {
      "put": {
        "summary": "Update expense",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/FinanceExpensePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "expense updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete expense",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "expense deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/finance/income": {
      "get": {
        "summary": "Get income records",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "categoryId",
            "schema": {
              "type": "string"
            },
            "description": "Income category ID"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Income status"
          },
          {
            "in": "query",
            "name": "paymentMethod",
            "schema": {
              "type": "string"
            },
            "description": "Payment method"
          }
        ],
        "responses": {
          "200": {
            "description": "income records fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create income",
        "tags": [
          "Finance & Accounts"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/FinanceIncomePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "income created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/income/{id}": {
      "put": {
        "summary": "Update income",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/FinanceIncomePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "income updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete income",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "income deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/finance/money-transfer": {
      "get": {
        "summary": "Get money transfers",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Transfer status"
          }
        ],
        "responses": {
          "200": {
            "description": "money transfers fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create money transfer",
        "tags": [
          "Finance & Accounts"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/MoneyTransferPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "money transfer created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/money-transfer/{id}": {
      "put": {
        "summary": "Update money transfer",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/MoneyTransferPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "money transfer updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete money transfer",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "money transfer deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/finance/options": {
      "get": {
        "summary": "Get finance form options",
        "tags": [
          "Finance & Accounts"
        ],
        "responses": {
          "200": {
            "description": "Finance options fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/finance/trial-balance": {
      "get": {
        "summary": "Get Trial Balance",
        "tags": [
          "Finance & Accounts"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "accountId",
            "schema": {
              "type": "string"
            },
            "description": "Bank account ID where applicable"
          }
        ],
        "responses": {
          "200": {
            "description": "Trial Balance fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/health": {
      "get": {
        "summary": "Backward-compatible API liveness check",
        "tags": [
          "Health"
        ],
        "responses": {
          "200": {
            "description": "API health check successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          }
        },
        "security": [],
        "description": "Public lightweight process check. This endpoint does not test database readiness; deployment health checks should use /health/ready."
      }
    },
    "/health/details": {
      "get": {
        "tags": [
          "Health"
        ],
        "summary": "Get detailed API and database health status",
        "description": "Requires settings.health.view permission. Reports API uptime, bounded database connectivity/latency, memory use, release metadata and Cloudinary readiness without exposing secret values.",
        "responses": {
          "200": {
            "description": "System health check passed",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.health.view"
          },
          "503": {
            "description": "System is degraded or the database health check failed",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/health/live": {
      "get": {
        "tags": [
          "Health"
        ],
        "summary": "Get service liveness status",
        "description": "Public liveness probe for uptime monitors. Returns 200 while the Node process can respond and never exposes secrets.",
        "responses": {
          "200": {
            "description": "Service process is alive",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          }
        },
        "security": []
      }
    },
    "/health/ready": {
      "get": {
        "tags": [
          "Health"
        ],
        "summary": "Get service readiness status",
        "description": "Public deployment readiness probe. Checks database connectivity with a bounded timeout and verifies Cloudinary configuration when CLOUDINARY_REQUIRED=true. Returns 503 when the service should not receive traffic.",
        "responses": {
          "200": {
            "description": "Service is ready to receive traffic",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "503": {
            "description": "Service is not ready to receive traffic",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "security": []
      }
    },
    "/hrm/attendance": {
      "get": {
        "summary": "Get attendance records",
        "description": "Tenant-scoped attendance records. The response adds data.asOf (server time), per-record dashboard metadata including read-only missing-checkout state, historical shift and verified-punch source, and data.dashboardPage (current page only). Stored status and payroll values are unchanged. Summary counts distinct matched staff with recorded attendance statuses across the requested dates, independent of table status filter and pagination. Present includes PRESENT, LATE and HALF_DAY; attendanceRate is present divided by total matched staff, not a scheduled-work rate. Unrecorded staff are not assumed absent. On leave means recorded ON_LEAVE status, not a live leave-calendar count. Calendar date filters use UTC work dates for calculated records and retain legacy behavior for manual records.",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          },
          {
            "in": "query",
            "name": "date",
            "schema": {
              "type": "string",
              "example": "2026-06-24"
            },
            "description": "Filter by single date"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-06-01"
            },
            "description": "Start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-06-30"
            },
            "description": "End date"
          },
          {
            "in": "query",
            "name": "employeeId",
            "schema": {
              "type": "string"
            },
            "description": "Filter by employee ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Get attendance records successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create attendance record",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmAttendancePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create attendance record successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "409": {
            "description": "Attendance conflict; existing or protected calculated record, or concurrent change"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/attendance/{id}": {
      "put": {
        "summary": "Update attendance record",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmAttendancePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update attendance record successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "409": {
            "description": "Attendance conflict; existing or protected calculated record, or concurrent change"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete attendance record",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete attendance record successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "409": {
            "description": "Attendance conflict; existing or protected calculated record, or concurrent change"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/hrm/departments": {
      "get": {
        "summary": "Get departments",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          }
        ],
        "responses": {
          "200": {
            "description": "Get departments successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create department",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmDepartmentPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create department successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/departments/{id}": {
      "put": {
        "summary": "Update department",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmDepartmentPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update department successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete department",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete department successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/hrm/designations": {
      "get": {
        "summary": "Get designations",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          },
          {
            "in": "query",
            "name": "departmentId",
            "schema": {
              "type": "string"
            },
            "description": "Filter by department ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Get designations successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create designation",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmDesignationPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create designation successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/designations/{id}": {
      "put": {
        "summary": "Update designation",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmDesignationPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update designation successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete designation",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete designation successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/hrm/employees": {
      "get": {
        "summary": "Get employees",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          },
          {
            "in": "query",
            "name": "departmentId",
            "schema": {
              "type": "string"
            },
            "description": "Filter by department ID"
          },
          {
            "in": "query",
            "name": "positionId",
            "schema": {
              "type": "string"
            },
            "description": "Filter by position/designation ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Get employees successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create employee",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmEmployeePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create employee successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/employees/{id}": {
      "put": {
        "summary": "Update employee",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmEmployeePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update employee successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete employee",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete employee successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/hrm/holidays": {
      "get": {
        "summary": "Get holidays",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          },
          {
            "in": "query",
            "name": "date",
            "schema": {
              "type": "string",
              "example": "2026-06-24"
            },
            "description": "Filter by single date"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-06-01"
            },
            "description": "Start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-06-30"
            },
            "description": "End date"
          }
        ],
        "responses": {
          "200": {
            "description": "Get holidays successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create holiday",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmHolidayPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create holiday successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/holidays/{id}": {
      "put": {
        "summary": "Update holiday",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmHolidayPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update holiday successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete holiday",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete holiday successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/hrm/leaves": {
      "get": {
        "summary": "Get leaves",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          },
          {
            "in": "query",
            "name": "date",
            "schema": {
              "type": "string",
              "example": "2026-06-24"
            },
            "description": "Filter by single date"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-06-01"
            },
            "description": "Start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-06-30"
            },
            "description": "End date"
          },
          {
            "in": "query",
            "name": "employeeId",
            "schema": {
              "type": "string"
            },
            "description": "Filter by employee ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Get leaves successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create leave",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmLeavePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create leave successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/leaves/{id}": {
      "put": {
        "summary": "Update leave",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmLeavePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update leave successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete leave",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete leave successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/hrm/options": {
      "get": {
        "summary": "Get HRM options",
        "tags": [
          "HRM"
        ],
        "responses": {
          "200": {
            "description": "Get HRM options successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/payroll": {
      "get": {
        "summary": "Get payroll records",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          },
          {
            "in": "query",
            "name": "month",
            "schema": {
              "type": "string",
              "example": "2026-06"
            },
            "description": "Filter by payroll month"
          },
          {
            "in": "query",
            "name": "employeeId",
            "schema": {
              "type": "string"
            },
            "description": "Filter by employee ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Get payroll records successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create payroll record",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmPayrollPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create payroll record successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Employee not found in the authenticated company"
          },
          "409": {
            "description": "Payroll already exists or changed concurrently; refresh and retry"
          }
        }
      }
    },
    "/hrm/payroll/{id}": {
      "put": {
        "summary": "Update payroll record",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmPayrollPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update payroll record successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete payroll record",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete payroll record successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/hrm/shifts": {
      "get": {
        "summary": "Get shifts",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          }
        ],
        "responses": {
          "200": {
            "description": "Get shifts successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create shift",
        "tags": [
          "HRM"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmShiftPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Create shift successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/hrm/shifts/{id}": {
      "put": {
        "summary": "Update shift",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/HrmShiftPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Update shift successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete shift",
        "tags": [
          "HRM"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Delete shift successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": {
            "description": "Shift is assigned to employees and cannot be deleted"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/pos/options": {
      "get": {
        "summary": "Get POS options",
        "tags": [
          "POS"
        ],
        "responses": {
          "200": {
            "description": "Get POS options successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/pos/orders": {
      "post": {
        "summary": "Create POS order",
        "description": "An optional expectedOwner binds upgraded clients to the original authenticated account; mismatches return 409 before order processing.",
        "tags": [
          "POS"
        ],
        "responses": {
          "201": {
            "description": "Create POS order successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": { "description": "Order owner mismatch or order conflict" }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PosOrderPayload"
              }
            }
          }
        }
      }
    },
    "/pos/promotions/preview": {
      "post": {
        "summary": "Validate and preview POS promotions",
        "description": "Uses server-side product prices and validates coupon, configured discount and gift-card balance without consuming them.",
        "tags": ["POS"],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": { "$ref": "#/components/schemas/PosPromotionPreviewPayload" }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Promotion preview successful",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" }
              }
            }
          },
          "400": {
            "description": "Promotion is invalid or not applicable",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": { "description": "Promotion or product not found" }
        }
      }
    },
    "/pos/products": {
      "get": {
        "summary": "Get POS products",
        "tags": [
          "POS"
        ],
        "responses": {
          "200": {
            "description": "Get POS products successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "categoryId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "storeId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "warehouseId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 100
            }
          }
        ]
      }
    },
    "/pos/scan-sessions": {
      "post": {
        "tags": [
          "POS Scanner"
        ],
        "summary": "Create POS phone scanner session",
        "description": "Creates a DB-backed scanner session bound to the authenticated company, user and authentication version. Requires pos.view, pos.scanner.manage and active company access. Existing unbound sessions must be paired again. Multiple scans are allowed within the session TTL.",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedOwner": {
                    "type": "object",
                    "required": ["companyId", "userId"],
                    "properties": { "companyId": { "type": "string" }, "userId": { "type": "string" } }
                  }
                }
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Scanner session created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string",
                      "example": "POS phone scanner session created successfully"
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "session": {
                          "$ref": "#/components/schemas/PosScanSession"
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden / missing pos.view or pos.scanner.manage permission"
          },
          "409": { "description": "POS account context changed" },
          "500": {
            "description": "Server error"
          }
        }
      }
    },
    "/pos/scan-sessions/{sessionId}": {
      "get": {
        "tags": [
          "POS Scanner"
        ],
        "summary": "Get POS phone scanner session status",
        "description": "Only the authenticated creator in the original company and authentication version may poll the active scanner session. Requires pos.view and pos.scanner.manage.",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "parameters": [
          {
            "name": "sessionId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            },
            "example": "150ca7b8f874b8a3e336ff1b"
          }
        ],
        "responses": {
          "200": {
            "description": "Scanner session fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string",
                      "example": "POS phone scanner session fetched successfully"
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "session": {
                          "$ref": "#/components/schemas/PosScanSession"
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden scanner session"
          },
          "404": {
            "description": "Scanner session expired or not found"
          }
        }
      },
      "delete": {
        "tags": [
          "POS Scanner"
        ],
        "summary": "Close POS phone scanner session",
        "description": "Only the original authorized creator with pos.view and pos.scanner.manage may close an existing session from the desktop UI. The implementation retains the session until TTL cleanup to preserve quick reconnects.",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "parameters": [
          {
            "name": "sessionId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            },
            "example": "150ca7b8f874b8a3e336ff1b"
          }
        ],
        "responses": {
          "200": {
            "description": "Scanner session kept active until expiry",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string",
                      "example": "POS phone scanner session kept active until expiry"
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden scanner session"
          }
        }
      }
    },
    "/pos/scan-sessions/{sessionId}/scans": {
      "post": {
        "tags": [
          "POS Scanner"
        ],
        "summary": "Submit phone scanner result to POS session",
        "description": "Phone scanner page uses this endpoint to send a scanned barcode/QR/manual code to the paired desktop POS session. This endpoint is intentionally public but requires the session token in the request body, an active original creator with unchanged authentication version and current pos.view and pos.scanner.manage access, and active company POS entitlement. The token supports repeated scans.",
        "security": [],
        "parameters": [
          {
            "name": "sessionId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            },
            "example": "150ca7b8f874b8a3e336ff1b"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PosRemoteScanPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Scan sent to POS successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "message": {
                      "type": "string",
                      "example": "Scan sent to POS successfully"
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "scan": {
                          "$ref": "#/components/schemas/PosRemoteScanResult"
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "400": {
            "description": "Scanned code is required"
          },
          "403": {
            "description": "Invalid scanner token"
          },
          "404": {
            "description": "Scanner session expired or not found"
          }
        }
      }
    },
    "/products": {
      "get": {
        "summary": "Get all products",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Get all products successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.view; export mode additionally requires products.export"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "export",
            "description": "Set to 1 for export-mode pagination; requires products.export in addition to the view permission.",
            "schema": { "type": "string", "enum": ["1"] }
          },
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "categoryId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "subCategoryId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "brandId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "storeId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "warehouseId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create product",
        "tags": [
          "Products"
        ],
        "responses": {
          "201": {
            "description": "Create product successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProductPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/ProductMultipartPayload"
              }
            }
          }
        },
        "description": "Requires products.create permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. External URLs are securely imported into the company Cloudinary folder before the database record is saved. Managed Cloudinary URLs are reused, Base64 images are rejected, and uploaded files take precedence over URLs."
      }
    },
    "/products/options/list": {"get": {"summary": "Limited category, brand and unit choices and product custom field settings.", "description": "Requires products.view. Limited category, brand and unit choices and product custom field settings.", "tags": ["Products"], "responses": {"200": {"description": "Options fetched", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ApiSuccessResponse"}}}}, "401": {"description": "Unauthorized"}, "403": {"description": "Forbidden"}}}},
    "/products/options/create": {"get": {"summary": "Limited company-scoped product creation choices and product custom field settings.", "description": "Requires products.create. Limited company-scoped product creation choices and product custom field settings.", "tags": ["Products"], "responses": {"200": {"description": "Options fetched", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ApiSuccessResponse"}}}}, "401": {"description": "Unauthorized"}, "403": {"description": "Forbidden"}}}},
    "/sub-categories/options": {"get": {"summary": "Limited company-scoped category choices.", "description": "Requires subCategories.view. Limited company-scoped category choices.", "tags": ["Sub Categories"], "responses": {"200": {"description": "Options fetched", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/ApiSuccessResponse"}}}}, "401": {"description": "Unauthorized"}, "403": {"description": "Forbidden"}}}},
    "/products/{id}": {
      "get": {
        "summary": "Get product by ID",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Get product by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update product",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Update product successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProductPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/ProductMultipartPayload"
              }
            }
          }
        },
        "description": "Requires products.update permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. Omitting both preserves the current image; null or an empty string clears it. A replacement is uploaded/imported before database persistence, and the previous managed Cloudinary asset is removed only after a successful save. Base64 image values are rejected."
      },
      "delete": {
        "summary": "Delete product",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Delete product successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/products/barcode-qr/options": {
      "get": {
        "summary": "Get barcode and QR print options",
        "parameters": [{ "in": "query", "name": "mode", "schema": { "type": "string", "enum": ["barcode", "qr"] } }],
        "description": "Requires products.print.barcode for mode=barcode or products.print.qr for mode=qr; omitted mode requires both for legacy clients. Options return only scoped print settings and location choices.",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Get barcode and QR print options successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - print permission required"
          }
        }
      }
    },
    "/products/barcode-qr/products": {
      "get": {
        "summary": "Search products for barcode and QR print",
        "description": "Requires products.print.barcode for mode=barcode or products.print.qr for mode=qr; omitted mode requires both for legacy clients. Options return only scoped print settings and location choices.",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Search products for barcode and QR print successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - print permission required"
          }
        },
        "parameters": [
          { "in": "query", "name": "mode", "schema": { "type": "string", "enum": ["barcode", "qr"] } },
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "storeId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "warehouseId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/products/generate/item-code": {
      "get": {
        "summary": "Generate product item code",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Generate product item code successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/products/generate/sku": {
      "get": {
        "summary": "Generate product SKU",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Generate product SKU successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/products/import": {
      "post": {
        "summary": "Import products from Excel or CSV",
        "tags": [
          "Products"
        ],
        "responses": {
          "201": {
            "description": "Import products from Excel or CSV successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/ProductImportRequest"
              }
            }
          }
        },
        "description": "Requires products.import permission. Upload a single Excel/CSV file using form field file."
      }
    },
    "/products/import/error-report": {
      "post": {
        "tags": [
          "Products"
        ],
        "summary": "Download product import error report",
        "description": "Requires products.import. Converts failed or warning preview rows into product-import-error-report.xlsx.",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProductImportErrorReportPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Excel error report",
            "content": {
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
                "schema": {
                  "type": "string",
                  "format": "binary"
                }
              }
            }
          },
          "400": {
            "description": "No failed rows found for error report",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.import"
          }
        }
      }
    },
    "/products/import/preview": {
      "post": {
        "tags": [
          "Products"
        ],
        "summary": "Validate an Excel/CSV product import without saving",
        "description": "Requires products.import. Checks required columns, duplicate/existing SKU values, numeric/date values and referenced category/store/warehouse/brand/unit/warranty names. Returns row-level errors and warnings; no product is created.",
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/ProductImportPreviewRequest"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Import preview generated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "File missing, empty or invalid",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.import"
          }
        }
      }
    },
    "/products/import/template": {
      "get": {
        "tags": [
          "Products"
        ],
        "summary": "Download product import Excel template",
        "description": "Requires products.import. Returns product-import-template.xlsx with a sample Products sheet and a Column Guide sheet.",
        "responses": {
          "200": {
            "description": "Excel import template",
            "content": {
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
                "schema": {
                  "type": "string",
                  "format": "binary"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.import"
          }
        }
      }
    },
    "/products/reports/expired": {
      "get": {
        "summary": "Get expired products report",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Get expired products report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.expired.view; export mode additionally requires products.export"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "export",
            "description": "Set to 1 for export-mode pagination; requires products.export in addition to the view permission.",
            "schema": { "type": "string", "enum": ["1"] }
          },
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/products/reports/low-stock": {
      "get": {
        "summary": "Get low stock products report",
        "tags": [
          "Products"
        ],
        "responses": {
          "200": {
            "description": "Get low stock products report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.low-stock.view"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "categoryId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "storeId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "warehouseId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/products/reports/low-stock/options": {
      "get": {
        "summary": "Get low stock report filter choices",
        "description": "Requires products.low-stock.view. Returns company-scoped store, warehouse and category IDs and names only.",
        "tags": ["Products"],
        "responses": {
          "200": { "description": "Filter choices fetched successfully", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden - requires products.low-stock.view" }
        }
      }
    },
    "/profile": {
      "get": {
        "summary": "Get logged-in profile",
        "description": "Returns the logged-in user profile with role and permission details.",
        "tags": [
          "Profile"
        ],
        "responses": {
          "200": {
            "description": "Profile fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      },
      "put": {
        "summary": "Update logged-in profile",
        "description": "Updates profile name, phone and optional avatar image.",
        "tags": [
          "Profile"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProfilePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Profile updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/profile/password": {
      "put": {
        "summary": "Change profile password",
        "description": "Changes password for the logged-in user.",
        "tags": [
          "Profile"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProfilePasswordPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Password changed successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/promo/coupons": {
      "get": {
        "summary": "Get coupons",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          }
        ],
        "responses": {
          "200": {
            "description": "coupons fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create coupon",
        "tags": [
          "Promo"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CouponPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "coupon created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/promo/coupons/{id}": {
      "put": {
        "summary": "Update coupon",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CouponPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "coupon updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete coupon",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "coupon deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/promo/discounts": {
      "get": {
        "summary": "Get discounts",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          }
        ],
        "responses": {
          "200": {
            "description": "discounts fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create discount",
        "tags": [
          "Promo"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/DiscountPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "discount created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/promo/discounts/{id}": {
      "put": {
        "summary": "Update discount",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/DiscountPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "discount updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete discount",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "discount deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/promo/gift-cards": {
      "get": {
        "summary": "Get gift cards",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Start date filter"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "End date filter"
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Items per page"
          }
        ],
        "responses": {
          "200": {
            "description": "gift cards fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create gift card",
        "tags": [
          "Promo"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/GiftCardPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "gift card created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/promo/gift-cards/{id}": {
      "put": {
        "summary": "Update gift card",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/GiftCardPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "gift card updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete gift card",
        "tags": [
          "Promo"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "gift card deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/purchases": {
      "get": {
        "summary": "Get company-scoped purchases",
        "description": "Returns server-filtered and paginated purchases for the authenticated company. Page size is capped at 100 and summary totals cover the full filtered dataset rather than only the current page.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Get /purchases successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "supplierId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "productId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "paymentStatus",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "deliveryStatus",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "priority",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "reason",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create a validated company-scoped purchase",
        "description": "Supplier, product, store and warehouse references are verified against the authenticated company. Quantity, price and date fields are validated. Received purchases create product stock, batch stock and stock-movement records inside one transaction.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "201": {
            "description": "Post /purchases successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PurchasePayload"
              }
            }
          }
        }
      }
    },
    "/purchases/{id}": {
      "put": {
        "summary": "Update a company-scoped purchase safely",
        "description": "Purchase reference, supplier and stock locations are validated. Payment changes are transactional. Moving a pending or ordered purchase to received records stock exactly once; received purchases cannot be moved back or reassigned to another stock location.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Put /purchases/:id successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PurchasePayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete a non-received company-scoped purchase",
        "description": "Received purchases cannot be deleted because that would corrupt stock history. Use a purchase return or stock adjustment instead.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Delete /purchases/:id successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/purchases/options": {
      "get": {
        "summary": "Get purchase options",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Get purchase options successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/purchases/orders": {
      "get": {
        "summary": "Get company-scoped purchase orders",
        "description": "Returns server-filtered and paginated purchase orders for the authenticated company, including creator display information when available.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Get purchase orders successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "supplierId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "productId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "paymentStatus",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "deliveryStatus",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "priority",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "reason",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create a company-scoped purchase order",
        "description": "Validates that the selected supplier belongs to the authenticated company, amounts are non-negative and expected delivery is not before the order date.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "201": {
            "description": "Create purchase order successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PurchaseOrderPayload"
              }
            }
          }
        }
      }
    },
    "/purchases/orders/{id}": {
      "put": {
        "summary": "Update a company-scoped purchase order",
        "description": "The order and selected supplier must both belong to the authenticated company. Date and amount validation is applied before update.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Update purchase order successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PurchaseOrderPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete purchase order",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Delete purchase order successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/purchases/returns": {
      "get": {
        "summary": "Get company-scoped purchase returns",
        "description": "Returns server-filtered and paginated purchase returns for the authenticated company. Page size is capped at 100.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Get purchase returns successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "supplierId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "productId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "paymentStatus",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "deliveryStatus",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "priority",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "reason",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create a validated company-scoped purchase return",
        "description": "Creates a pending return linked to a received purchase item. The server validates company ownership and remaining returnable quantity, and calculates the refund from the stored purchase cost.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "201": {
            "description": "Create purchase return successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PurchaseReturnPayload"
              }
            }
          }
        }
      }
    },
    "/purchases/returns/{id}": {
      "put": {
        "summary": "Update a pending company-scoped purchase return",
        "description": "Revalidates the linked received purchase item and server-calculated refund. Completed returns are immutable and must not be edited.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Update purchase return successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/PurchaseReturnPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete a non-completed purchase return",
        "description": "Completed returns cannot be deleted because they preserve stock, supplier-refund, payment and audit history.",
        "tags": [
          "Purchases"
        ],
        "responses": {
          "200": {
            "description": "Delete purchase return successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/purchases/returns/{id}/complete": {
      "post": {
        "summary": "Atomically complete and reconcile a purchase return",
        "description": "Uses a Serializable Prisma transaction. Legacy returns can be linked to an exact received purchase and purchase item in the same request. If the original purchase batch is missing from legacy data, an explicit same-product inventory batch can also be selected. It verifies remaining returnable quantity and batch stock, decrements product and batch stock, records RETURN_OUT movement, reduces purchase due first, records any remaining supplier refund, updates purchase lifecycle, and writes an audit log. Duplicate requestId retries are idempotent.",
        "tags": [
          "Purchases"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Purchase return ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["requestId", "refundMethod"],
                "properties": {
                  "requestId": {
                    "type": "string",
                    "minLength": 8,
                    "maxLength": 120,
                    "example": "purchase-return-4f6d8c10"
                  },
                  "refundMethod": {
                    "type": "string",
                    "enum": ["CASH", "CARD", "SCAN", "DEPOSIT", "CHEQUE", "BANK", "BKASH", "NAGAD", "ROCKET", "PAYPAL", "STRIPE"],
                    "example": "CASH"
                  },
                  "purchaseId": {
                    "type": "string",
                    "description": "Required only when completing a legacy return that is not yet linked to a received purchase"
                  },
                  "purchaseItemId": {
                    "type": "string",
                    "description": "Required only when completing a legacy return that is not yet linked to a purchase product line"
                  },
                  "productBatchId": {
                    "type": "string",
                    "description": "Required when legacy purchase data has no recoverable original batch. Must identify an active same-product batch at the purchase stock location with sufficient quantity"
                  }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Purchase return completed and reconciled, or an identical idempotent retry was returned",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Invalid requestId or refund method"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Purchase return not found"
          },
          "409": {
            "description": "Return already completed, purchase or stock changed, insufficient stock, or duplicate request mismatch"
          }
        }
      }
    },
    "/reports/{reportKey}/export": {
      "get": {
        "summary": "Export a filtered report",
        "description": "Generates the complete filtered report as PDF, XLSX or CSV. Requires matching report view and export grants. Exports are company-scoped, capped at 10,000 rows and returned as a private no-store attachment.",
        "tags": [
          "Reports"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "reportKey",
            "required": true,
            "schema": {
              "type": "string",
              "enum": [
                "sales",
                "purchases",
                "inventory",
                "invoices",
                "suppliers",
                "customers",
                "products",
                "expenses",
                "incomes",
                "taxes",
                "profit-loss",
                "annual"
              ]
            }
          },
          {
            "in": "query",
            "name": "format",
            "required": true,
            "schema": {
              "type": "string",
              "enum": [
                "pdf",
                "xlsx",
                "csv"
              ]
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer"
            }
          },
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Generated report attachment",
            "content": {
              "application/pdf": {},
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {},
              "text/csv": {}
            }
          },
          "400": {
            "description": "Unsupported export format"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Missing matching report view or export permission"
          },
          "404": {
            "description": "Unsupported report type"
          },
          "413": {
            "description": "Filtered result exceeds the 10,000-row export limit"
          }
        }
      }
    },
    "/reports/annual": {
      "get": {
        "summary": "Get annual report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get annual report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/customers": {
      "get": {
        "summary": "Get customer report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get customer report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/expenses": {
      "get": {
        "summary": "Get expense report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get expense report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/incomes": {
      "get": {
        "summary": "Get income report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get income report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/inventory": {
      "get": {
        "summary": "Get inventory report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get inventory report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/invoices": {
      "get": {
        "summary": "Get invoice report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get invoice report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/options": {
      "get": {
        "summary": "Get report options",
        "description": "Returns only lookup sets for the authorized reportKey; when omitted, returns the union of permitted report lookup sets.",
        "parameters": [{ "name": "reportKey", "in": "query", "required": false, "schema": { "type": "string", "enum": ["sales", "purchases", "inventory", "invoices", "suppliers", "customers", "products", "expenses", "incomes", "taxes", "profit-loss", "annual"] } }],
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get report options successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/reports/products": {
      "get": {
        "summary": "Get product report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get product report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/profit-loss": {
      "get": {
        "summary": "Get profit loss report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get profit loss report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/purchases": {
      "get": {
        "summary": "Get purchase report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get purchase report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/sales": {
      "get": {
        "summary": "Get sales report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get sales report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/suppliers": {
      "get": {
        "summary": "Get supplier report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get supplier report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/reports/taxes": {
      "get": {
        "summary": "Get tax report",
        "tags": [
          "Reports"
        ],
        "responses": {
          "200": {
            "description": "Get tax report successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/roles": {
      "get": {
        "summary": "List roles with permissions",
        "description": "Requires roles.view permission.",
        "tags": [
          "Roles & Permissions"
        ],
        "responses": {
          "200": {
            "description": "Roles fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "roles": {
                          "type": "array",
                          "items": {
                            "$ref": "#/components/schemas/RoleItem"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires roles.view"
          }
        }
      },
      "post": {
        "summary": "Create role and assign permissions",
        "description": "Requires roles.create permission. New grants of deprecated auditLogs.export are rejected.",
        "tags": [
          "Roles & Permissions"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/RolePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Role created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires roles.create"
          }
        }
      }
    },
    "/roles/{id}": {
      "get": {
        "summary": "Get role by ID",
        "description": "Requires roles.view permission.",
        "tags": [
          "Roles & Permissions"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Role ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Role fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - missing required permission"
          }
        }
      },
      "put": {
        "summary": "Update role and role permissions",
        "description": "Requires roles.update permission. Existing auditLogs.export grants may be retained or removed but not newly assigned.",
        "tags": [
          "Roles & Permissions"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Role ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/RolePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Role updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - missing required permission"
          }
        }
      },
      "delete": {
        "summary": "Delete role",
        "description": "Requires roles.delete permission. Roles assigned to active users should not be deleted.",
        "tags": [
          "Roles & Permissions"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Role ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Role deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - missing required permission"
          }
        }
      }
    },
    "/roles/{id}/clone": {
      "post": {
        "tags": [
          "Roles & Permissions"
        ],
        "summary": "Clone a role with assignable permissions",
        "description": "Requires roles.clone. Copies delegable permissions from the source role except deprecated auditLogs.export (reported in omittedDeprecatedPermissions), generates a unique slug when needed and creates a non-system role for the current company.",
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Source role ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/RoleClonePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Role cloned successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires roles.clone"
          },
          "404": {
            "description": "Role not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/roles/permissions": {
      "get": {
        "summary": "List all available permissions grouped by module",
        "description": "Requires roles.view permission. Used by Roles & Permissions UI checkbox matrix.",
        "tags": [
          "Roles & Permissions"
        ],
        "responses": {
          "200": {
            "description": "Permissions fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "permissions": {
                          "type": "array",
                          "items": {
                            "$ref": "#/components/schemas/PermissionItem"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires roles.view"
          }
        }
      }
    },
    "/sales/{id}": {
      "get": {
        "summary": "Get /sales/:id",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get /sales/:id successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/sales/{id}/return": {
      "post": {
        "summary": "Safely return a completed sale",
        "description": "Requires sales.return. Atomically marks one completed sale as returned, restores product and batch stock, writes RETURN_IN stock movements, marks sale payments refunded, restores used gift-card balance and releases one coupon use. Duplicate or non-completed returns are rejected.",
        "tags": [
          "Sales"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Completed sale ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SaleReturnPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Sale returned and inventory restored successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Invalid return reason"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires sales.return"
          },
          "404": {
            "description": "Sale not found"
          },
          "409": {
            "description": "Sale is not completed, was already returned or could not be reconciled safely"
          }
        }
      }
    },
    "/sales/{id}/status": {
      "patch": {
        "summary": "Update sale status",
        "description": "Requires sales.status.update. Only safe non-financial transitions are accepted. Completed sales must use the protected return endpoint; generic status changes cannot bypass stock or payment processing.",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Update sale status successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SaleStatusPayload"
              }
            }
          }
        }
      }
    },
    "/sales/dashboard": {
      "get": {
        "summary": "Get sales dashboard",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get sales dashboard successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/invoices": {
      "get": {
        "summary": "Get invoices",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get invoices successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/online-orders": {
      "get": {
        "summary": "Get online orders",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get online orders successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/pos-orders": {
      "get": {
        "summary": "Get POS orders",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get POS orders successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/pos/multi-payment-support": {
      "get": {
        "summary": "Get POS multi-payment support data",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get POS multi-payment support data successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/pos/return-exchange": {
      "get": {
        "summary": "Get POS return exchange data",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get POS return exchange data successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/pos/split-hold-bills": {
      "get": {
        "summary": "Get POS split and hold bills",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get POS split and hold bills successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/quotations": {
      "get": {
        "summary": "Get quotations",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get quotations successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/sales/returns": {
      "get": {
        "summary": "Get sales returns",
        "tags": [
          "Sales"
        ],
        "responses": {
          "200": {
            "description": "Get sales returns successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "example": "2026-01-01"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "example": "2026-01-31"
            }
          },
          {
            "in": "query",
            "name": "year",
            "schema": {
              "type": "integer",
              "example": 2026
            }
          },
          {
            "in": "query",
            "name": "countryRange",
            "schema": {
              "type": "string",
              "example": "this_week"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/settings/public/website": {
      "get": {
        "summary": "Get public website settings",
        "description": "Public, read-only allowlisted website settings for the company resolved by companyId or request domain. Secret and internal settings are never returned.",
        "tags": [
          "Settings"
        ],
        "security": [],
        "parameters": [
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Optional public company identifier. A deployment may instead set PUBLIC_WEBSITE_COMPANY_ID."
          }
        ],
        "responses": {
          "200": {
            "description": "Public website settings fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          }
        }
      }
    },
    "/settings": {
      "get": {
        "summary": "Get all settings",
        "description": "Requires settings.view. Financial settings and system/currency require settings.financial.view; general, website, app and other require their matching view grants; system/security and system/maintenance require settings.system.view; system/audit-log requires settings.audit.view; system/backup requires settings.backup.view; system/email requires settings.email.view; system/cloudinary-usage requires settings.cloudinary.view. Returns authorized stored settings grouped by section and page.",
        "tags": [
          "Settings"
        ],
        "responses": {
          "200": {
            "description": "Settings fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.view permission"
          }
        }
      }
    },
    "/settings/cloudinary/usage": {
      "get": {
        "summary": "Get Cloudinary usage dashboard",
        "description": "Requires settings.cloudinary.view. Tenant requests return only their company managed image and backup usage; account quota is platform-only. Explicit cross-company tenant requests are denied. No API credentials are returned.",
        "tags": [
          "Settings"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "refresh",
            "schema": {
              "type": "boolean",
              "default": false
            },
            "description": "Bypass the short-lived usage cache"
          },
          {
            "in": "query",
            "name": "companyId",
            "schema": {
              "type": "string"
            },
            "description": "Optional company scope for a super-admin account"
          }
        ],
        "responses": {
          "200": {
            "description": "Cloudinary usage fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.cloudinary.view permission and a valid company scope"
          },
          "504": {
            "description": "Cloudinary Admin API timed out"
          }
        }
      }
    },
    "/settings/system/email/test": {
      "post": {
        "summary": "Test company SMTP settings",
        "description": "Requires settings.email.test permission. Verifies the stored company SMTP configuration and sends a fixed test message only to the configured sender. Recipient overrides are rejected. Per-process limits: 3 attempts per actor and 10 per company per 5 minutes. No SMTP password or provider error details exposed.",
        "tags": [
          "Settings"
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "testEmail": {
                    "type": "string",
                    "format": "email",
                    "description": "Deprecated input: only an empty string or omission is accepted. The server uses its configured sender."
                  }
                },
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Test email sent successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Missing company scope, recipient override or invalid SMTP configuration"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires settings.email.test permission"
          },
          "429": { "description": "Email test rate limit exceeded" },
          "502": { "description": "Test delivery failed" }
        }
      }
    },
    "/settings/runtime/{section}/{page}": {
      "get": {
        "summary": "Get limited runtime settings",
        "description": "Requires authentication and settings.view or the matching general, website, app or other view permission. Only supported runtime pages and allowlisted scalar fields are returned, never administrative fields or metadata.",
        "tags": ["Settings"],
        "parameters": [
          { "in": "path", "name": "section", "required": true, "schema": { "type": "string", "enum": ["general", "website", "app", "other"] } },
          { "in": "path", "name": "page", "required": true, "schema": { "type": "string" } }
        ],
        "responses": { "200": { "description": "Limited runtime settings", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } }, "400": { "description": "Missing company scope" }, "401": { "description": "Unauthorized" }, "403": { "description": "Forbidden" }, "404": { "description": "Unsupported runtime page" } }
      }
    },
    "/settings/{section}/{page}": {
      "get": {
        "summary": "Get settings page",
        "description": "Requires settings.financial.view for normalized financial pages and system/currency; general, website, app and other require settings.<section>.view; system/security and system/maintenance require settings.system.view; system/audit-log requires settings.audit.view; system/backup requires settings.backup.view; system/email requires settings.email.view; system/cloudinary-usage requires settings.cloudinary.view; remaining legacy pages require settings.view.",
        "tags": [
          "Settings"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "section",
            "required": true,
            "schema": {
              "type": "string",
              "example": "general"
            },
            "description": "Settings section"
          },
          {
            "in": "path",
            "name": "page",
            "required": true,
            "schema": {
              "type": "string",
              "example": "company-profile"
            },
            "description": "Settings page"
          }
        ],
        "responses": {
          "200": {
            "description": "Settings page fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires the matching settings view permission"
          }
        }
      },
      "put": {
        "summary": "Update settings page",
        "description": "Requires settings.financial.update for normalized financial pages and system/currency; general, website, app and other require settings.<section>.update; system/security and system/maintenance require settings.system.update; system/audit-log requires settings.audit.update; system/backup requires settings.backup.update; system/email requires settings.email.update; system/cloudinary-usage requires settings.cloudinary.update; remaining legacy pages require settings.update.",
        "tags": [
          "Settings"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "section",
            "required": true,
            "schema": {
              "type": "string",
              "example": "general"
            },
            "description": "Settings section"
          },
          {
            "in": "path",
            "name": "page",
            "required": true,
            "schema": {
              "type": "string",
              "example": "company-profile"
            },
            "description": "Settings page"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SettingsPagePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Settings page updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires the matching settings update permission"
          }
        }
      },
      "delete": {
        "summary": "Reset settings page",
        "description": "Requires settings.financial.update for normalized financial pages and system/currency; general, website, app and other require settings.<section>.update; system/security and system/maintenance require settings.system.update; system/audit-log requires settings.audit.update; system/backup requires settings.backup.update; system/email requires settings.email.update; system/cloudinary-usage requires settings.cloudinary.update; remaining legacy pages require settings.update. Resets selected settings page to default/empty data.",
        "tags": [
          "Settings"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "section",
            "required": true,
            "schema": {
              "type": "string",
              "example": "general"
            },
            "description": "Settings section"
          },
          {
            "in": "path",
            "name": "page",
            "required": true,
            "schema": {
              "type": "string",
              "example": "company-profile"
            },
            "description": "Settings page"
          }
        ],
        "responses": {
          "200": {
            "description": "Settings page reset successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires the matching settings update permission"
          }
        }
      }
    },
    "/stock-alert-settings/options": {
      "get": {
        "summary": "Get stock alert location filters",
        "description": "Requires stock.alerts.view. Returns up to 100 company-scoped ID/name choices per location type; no product-create or location page permission is needed.",
        "tags": ["Stock Alert Settings"],
        "responses": {
          "200": { "description": "Warehouse and store choices", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden - requires stock.alerts.view" }
        }
      }
    },
    "/stock-alert-settings": {
      "get": {
        "summary": "Get stock alert settings",
        "description": "Requires stock.alerts.view. Returns existing company stock alert settings.",
        "tags": [
          "Stock Alert Settings"
        ],
        "responses": {
          "200": {
            "description": "Get stock alert settings successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      }
    },
    "/stock-alert-settings/{id}": {
      "put": {
        "summary": "Update stock alert setting",
        "description": "Requires stock.alerts.update. Updates only the selected company product alert threshold.",
        "tags": [
          "Stock Alert Settings"
        ],
        "responses": {
          "200": {
            "description": "Update stock alert setting successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StockAlertSettingPayload"
              }
            }
          }
        }
      }
    },
    "/stock-alert-settings/generate-notifications": {
      "post": {
        "tags": [
          "Stock Alert Settings"
        ],
        "summary": "Generate low-stock and expiry notifications",
        "description": "Requires stock.alerts.generate. Creates user notifications for low-stock products, expired batches and batches expiring within 30 days. Duplicate notifications with the same title/link are skipped for 24 hours.",
        "responses": {
          "200": {
            "description": "Stock notifications generated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean"
                    },
                    "message": {
                      "type": "string"
                    },
                    "data": {
                      "$ref": "#/components/schemas/StockNotificationGenerationData"
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.alerts.generate"
          }
        }
      }
    },
    "/stock/adjustments": {
      "get": {
        "summary": "List stock adjustment history",
        "description": "Requires stock.adjustments.view. Returns real StockAdjustment records with company-scoped product, batch, location and creator details, summary totals and server pagination.",
        "tags": [
          "Stock"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search product name, SKU, item code, batch number or reason."
          },
          {
            "in": "query",
            "name": "warehouseId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "storeId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "productId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "type",
            "schema": {
              "type": "string",
              "enum": [
                "INCREASE",
                "DECREASE",
                "DAMAGE",
                "EXPIRED"
              ]
            }
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            }
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 10
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Stock adjustments fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.adjustments.view"
          }
        }
      },
      "post": {
        "summary": "Create a transactional stock adjustment",
        "description": "Requires stock.adjustments.create. Creates a StockAdjustment record and updates product, optional batch and StockMovement in one transaction. Products, batches and locations are company-scoped. Batch-managed products require a batch.",
        "tags": [
          "Stock"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StockAdjustmentPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Stock adjustment created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Invalid product, batch, location, quantity or date"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.adjustments.create"
          },
          "409": {
            "description": "Insufficient product or batch stock"
          }
        }
      }
    },
    "/stock/adjustments/{id}": {
      "put": {
        "summary": "Safely edit a stock adjustment",
        "description": "Requires stock.adjustments.update. Reverses the original stock effect, applies the replacement effect and updates the StockAdjustment record transactionally.",
        "tags": [
          "Stock"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Stock adjustment ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StockAdjustmentPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Stock adjustment updated successfully"
          },
          "400": {
            "description": "Invalid product, batch, location, quantity or date"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.adjustments.update"
          },
          "404": {
            "description": "Stock adjustment not found"
          },
          "409": {
            "description": "Original effect cannot be reversed or replacement stock is insufficient"
          }
        }
      },
      "delete": {
        "summary": "Reverse and delete a stock adjustment",
        "description": "Requires stock.adjustments.delete. Reverses the original quantity effect, creates a reversal StockMovement and deletes only the StockAdjustment record. It never deletes the product.",
        "tags": [
          "Stock"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Stock adjustment ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Stock adjustment reversed and deleted successfully"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.adjustments.delete"
          },
          "404": {
            "description": "Stock adjustment not found"
          },
          "409": {
            "description": "The original increase cannot be reversed because its stock has already been consumed"
          }
        }
      }
    },
    "/stock/adjustments/options": {
      "get": {
        "tags": [
          "Stock"
        ],
        "summary": "Get company-scoped stock adjustment options",
        "description": "Requires stock.adjustments.view. Returns warehouses and stores for filtering; active products and product batches are returned only to callers who also hold stock.adjustments.create or stock.adjustments.update.",
        "responses": {
          "200": {
            "description": "Stock adjustment options fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.adjustments.view"
          }
        }
      }
    },
    "/stock/transfers/options": {
      "get": {
        "tags": [
          "Stock"
        ],
        "summary": "Get company-scoped stock transfer options",
        "description": "Requires stock.transfers.view and stock.transfers.create. Returns active products, product batches, warehouses and stores for the authenticated company. Independent of stock adjustment permissions.",
        "responses": {
          "200": {
            "description": "Stock transfer options fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.transfers.view and stock.transfers.create"
          }
        }
      }
    },
    "/stock/batches": {
      "get": {
        "tags": [
          "Stock"
        ],
        "summary": "List product stock batches",
        "description": "Requires stock.batches.view. Returns batch records with product/location details, expiry summary and pagination.",
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search batch number, product name, SKU or item code."
          },
          {
            "in": "query",
            "name": "productId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "warehouseId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "storeId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string",
              "example": "true"
            }
          },
          {
            "in": "query",
            "name": "expiryStatus",
            "schema": {
              "type": "string",
              "enum": [
                "expired",
                "expiring",
                "ok",
                "no_expiry"
              ]
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 10
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Stock batches fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.batches.view"
          }
        }
      },
      "post": {
        "tags": [
          "Stock"
        ],
        "summary": "Create or increment a stock batch",
        "description": "Requires stock.batches.create. Creates a new batch or increments an existing active batch with the same product, batch number and location. Product quantity and stock movement are updated transactionally.",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StockBatchPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Stock batch saved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Product is required or quantity is invalid",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.batches.create"
          },
          "404": {
            "description": "Product not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/stock/batches/{id}": {
      "put": {
        "tags": [
          "Stock"
        ],
        "summary": "Update a stock batch",
        "description": "Requires stock.batches.update. Quantity changes update product stock and create an adjustment movement within one transaction.",
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Stock batch ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "allOf": [
                  {
                    "$ref": "#/components/schemas/StockBatchPayload"
                  }
                ],
                "description": "All fields are optional for update; productId is not changed."
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Stock batch updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Quantity cannot be negative",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.batches.update"
          },
          "404": {
            "description": "Stock batch not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "tags": [
          "Stock"
        ],
        "summary": "Archive a stock batch",
        "description": "Requires stock.batches.delete. Soft-archives the batch, sets its quantity to zero, decrements product quantity and records an ADJUSTMENT_OUT movement.",
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Stock batch ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Stock batch archived successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.batches.delete"
          },
          "404": {
            "description": "Stock batch not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/stock/batches/expiring": {
      "get": {
        "tags": [
          "Stock"
        ],
        "summary": "List batches expiring within a date window",
        "description": "Requires stock.batches.view. Returns active batches with positive quantity whose expiry date is between today and the requested number of days.",
        "parameters": [
          {
            "in": "query",
            "name": "days",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 30
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Expiring stock batches fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires stock.batches.view"
          }
        }
      }
    },
    "/stock/integrity": {
      "get": {
        "summary": "Get stock integrity report",
        "description": "Compares aggregate product quantity with active batch quantity and signed stock movement history. Requires stock.view.",
        "tags": ["Stock"],
        "responses": {
          "200": {
            "description": "Stock integrity report generated successfully",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" }
              }
            }
          },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" }
        }
      }
    },
    "/stock/manage": {
      "get": {
        "summary": "Get manage stock list",
        "description": "Requires stock.manage.view.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Get manage stock list successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "storeId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "warehouseId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create a product from Manage Stock",
        "description": "Creates the underlying product record. Requires products.create permission.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "201": {
            "description": "Stock item created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Invalid product data"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.create"
          },
          "409": {
            "description": "Product SKU already exists"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProductPayload"
              }
            }
          }
        }
      }
    },
    "/stock/manage/{id}": {
      "put": {
        "summary": "Update a product from Manage Stock",
        "description": "Updates the underlying company-scoped product record. Requires products.update and stock.manage.update permissions.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Stock item updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Invalid product data"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.update and stock.manage.update"
          },
          "404": {
            "description": "Product not found"
          },
          "409": {
            "description": "Product SKU already exists"
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Product ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProductPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete a product from Manage Stock",
        "description": "Deletes the underlying company-scoped product record. Requires products.delete permission.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Stock item deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.delete"
          },
          "404": {
            "description": "Product not found"
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Product ID"
          }
        ]
      }
    },
    "/stock/transfers": {
      "get": {
        "summary": "Get stock transfers",
        "description": "Requires stock.transfers.view. Browser export of the current page additionally requires stock.transfers.export.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Get stock transfers successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create an immutable batch-backed stock transfer",
        "description": "Requires stock.transfers.create.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "201": {
            "description": "Source batch decremented, destination batch created/incremented, and TRANSFER_OUT/TRANSFER_IN movements posted atomically",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StockTransferPayload"
              }
            }
          }
        }
      }
    },
    "/stock/transfers/{id}": {
      "put": {
        "summary": "Reject mutation of a posted stock transfer",
        "tags": [
          "Stock"
        ],
        "responses": {
          "409": {
            "description": "Posted transfers are immutable; create a reverse transfer and post the correction",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StockTransferPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Reject deletion of a posted stock transfer",
        "tags": [
          "Stock"
        ],
        "responses": {
          "409": {
            "description": "Posted transfers cannot be deleted because batch and movement history must remain auditable",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/stock/valuation/options": {
      "get": {
        "summary": "Get stock valuation category filters",
        "description": "Requires stock.valuation.view. Returns up to 100 company-scoped category ID/name choices.",
        "tags": ["Stock"],
        "responses": {
          "200": { "description": "Category choices", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden - requires stock.valuation.view" }
        }
      }
    },
    "/stock/valuation": {
      "get": {
        "summary": "Get stock valuation",
        "description": "Requires stock.valuation.view. Returns the existing company inventory valuation.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Get stock valuation successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "categoryId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Stock Valuation create is disabled",
        "description": "Returns 405. Create products from Products or Manage Stock so opening stock is batch-backed.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "201": {
            "description": "Stock valuation item created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Invalid product data"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.create"
          },
          "409": {
            "description": "Product SKU already exists"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProductPayload"
              }
            }
          }
        }
      }
    },
    "/stock/valuation/{id}": {
      "put": {
        "summary": "Revalue product cost from Stock Valuation",
        "description": "Updates cost only, aligns active batch costs, and writes an auditable zero-quantity stock movement. Requires stock.valuation.revalue.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Stock valuation item updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Invalid product data"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.update"
          },
          "404": {
            "description": "Product not found"
          },
          "409": {
            "description": "Product SKU already exists"
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Product ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/ProductPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Stock Valuation delete is disabled",
        "description": "Returns 405. Products with stock/history must be deactivated rather than deleted.",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Stock valuation item deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires products.delete"
          },
          "404": {
            "description": "Product not found"
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Product ID"
          }
        ]
      }
    },
    "/stock/valuation/{id}/revalue": {
      "post": {
        "summary": "Revalue product inventory cost",
        "description": "Changes product and active batch cost without changing quantity, and records an audit movement. Requires stock.valuation.revalue.",
        "tags": ["Stock"],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": { "type": "string" },
            "description": "Product ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["costPrice", "reason"],
                "properties": {
                  "costPrice": { "type": "number", "minimum": 0 },
                  "reason": { "type": "string", "minLength": 3 },
                  "requestId": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Inventory cost revalued successfully",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" }
              }
            }
          },
          "400": { "description": "Invalid cost or reason" },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": { "description": "Product not found" }
        }
      }
    },
    "/stores": {
      "get": {
        "summary": "Get all stores",
        "tags": [
          "Stores"
        ],
        "responses": {
          "200": {
            "description": "Get all stores successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create store",
        "tags": [
          "Stores"
        ],
        "responses": {
          "201": {
            "description": "Create store successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StorePayload"
              }
            }
          }
        }
      }
    },
    "/stores/{id}": {
      "get": {
        "summary": "Get store by ID",
        "tags": [
          "Stores"
        ],
        "responses": {
          "200": {
            "description": "Get store by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update store",
        "tags": [
          "Stores"
        ],
        "responses": {
          "200": {
            "description": "Update store successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StorePayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete store",
        "tags": [
          "Stores"
        ],
        "responses": {
          "200": {
            "description": "Delete store successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/sub-categories": {
      "get": {
        "summary": "Get all sub categories",
        "tags": [
          "Sub Categories"
        ],
        "responses": {
          "200": {
            "description": "Get all sub categories successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "categoryId",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create sub category",
        "tags": [
          "Sub Categories"
        ],
        "responses": {
          "201": {
            "description": "Create sub category successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SubCategoryPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/SubCategoryMultipartPayload"
              }
            }
          }
        },
        "description": "Requires subCategories.create permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. External URLs are securely imported into the company Cloudinary folder before the database record is saved. Managed Cloudinary URLs are reused, Base64 images are rejected, and uploaded files take precedence over URLs."
      }
    },
    "/sub-categories/{id}": {
      "get": {
        "summary": "Get sub category by ID",
        "tags": [
          "Sub Categories"
        ],
        "responses": {
          "200": {
            "description": "Get sub category by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update sub category",
        "tags": [
          "Sub Categories"
        ],
        "responses": {
          "200": {
            "description": "Update sub category successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SubCategoryPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/SubCategoryMultipartPayload"
              }
            }
          }
        },
        "description": "Requires subCategories.update permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. Omitting both preserves the current image; null or an empty string clears it. A replacement is uploaded/imported before database persistence, and the previous managed Cloudinary asset is removed only after a successful save. Base64 image values are rejected."
      },
      "delete": {
        "summary": "Delete sub category",
        "tags": [
          "Sub Categories"
        ],
        "responses": {
          "200": {
            "description": "Delete sub category successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/super-admin/activity-log": {
      "get": {
        "summary": "Get super admin activity log",
        "description": "Requires superadmin.view permission. Supports search, module, status and date filters.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "default": 1
            },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "default": 10
            },
            "description": "Rows per page"
          },
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search keyword"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string",
              "example": "Active"
            },
            "description": "Filter by status. Use all to disable status filter."
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Filter from date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": {
              "type": "string",
              "format": "date"
            },
            "description": "Filter to date"
          },
          {
            "in": "query",
            "name": "module",
            "schema": {
              "type": "string",
              "example": "Super Admin Package"
            },
            "description": "Filter by module name"
          }
        ],
        "responses": {
          "200": {
            "description": "Activity log fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/super-admin/activity-log/{id}": {
      "delete": {
        "summary": "Delete super admin activity log entry",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Activity log deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/super-admin/companies": {
      "get": {
        "summary": "Get company list for super admin",
        "description": "Requires superadmin.manage permission. Uses server-side pagination, search, status, plan and registration-date filters.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "page",
            "schema": { "type": "integer", "default": 1, "minimum": 1 },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": { "type": "integer", "default": 10, "minimum": 1, "maximum": 100 },
            "description": "Rows per page; capped at 100"
          },
          {
            "in": "query",
            "name": "search",
            "schema": { "type": "string" },
            "description": "Server-side search keyword"
          },
          {
            "in": "query",
            "name": "status",
            "schema": { "type": "string" },
            "description": "Filter by status; use all to disable"
          },
          {
            "in": "query",
            "name": "plan",
            "schema": { "type": "string" },
            "description": "Filter by latest subscription plan"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive end date"
          }
        ],
        "responses": {
          "200": {
            "description": "Companies fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create company",
        "description": "Requires superadmin.manage permission. Atomically creates the tenant company, its system Admin role, non-Super-Admin permissions and a login-ready owner account. ownerName and ownerEmail are required; ownerPassword is optional and is generated securely when omitted.",
        "tags": [
          "Super Admin"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminCompanyPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Company created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "409": {
            "description": "Owner email or provisioning record already exists",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/super-admin/companies/{id}": {
      "get": {
        "summary": "Get company by ID",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Company fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "put": {
        "summary": "Update company",
        "description": "Requires superadmin.manage permission. Updates company information and can update/provision the tenant owner Admin account or reset its password. Owner email uniqueness and password policy are enforced transactionally.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminCompanyPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Company updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "409": {
            "description": "Owner email or provisioning record already exists",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Archive company",
        "description": "Requires superadmin.manage permission. Soft-archives the company, preserves tenant data and related subscription records, blocks access and revokes every tenant session.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Company deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/super-admin/dashboard": {
      "get": {
        "summary": "Get super admin dashboard",
        "description": "Requires superadmin.view permission. Returns live SaaS summary cards, revenue overview, subscription plan distribution, transaction trends, growth metrics, recent activity and system status.",
        "tags": [
          "Super Admin"
        ],
        "responses": {
          "200": {
            "description": "Super admin dashboard fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/super-admin/companies/{id}/lifecycle": {
      "patch": {
        "summary": "Suspend or reactivate a company",
        "description": "Requires superadmin.manage permission. Changes tenant access state transactionally and increments every company user's authentication version so all existing sessions remain revoked after reactivation.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": { "type": "string" },
            "description": "Company ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminCompanyLifecyclePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Company lifecycle updated successfully",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" }
              }
            }
          },
          "400": {
            "description": "Invalid lifecycle action",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": {
            "description": "Company not found",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          }
        }
      }
    },
    "/super-admin/companies/{id}/owner/reset-password": {
      "post": {
        "summary": "Reset designated company owner password",
        "description": "Requires superadmin.manage permission. Applies the company password policy, stores only a bcrypt hash and revokes every existing owner session. Generates and returns a secure one-time temporary password when omitted.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": { "type": "string" },
            "description": "Company ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminOwnerPasswordResetPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Owner password reset successfully",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" }
              }
            }
          },
          "400": {
            "description": "Password policy validation failed",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": {
            "description": "Company or owner not found",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          }
        }
      }
    },
    "/super-admin/companies/{id}/owner": {
      "put": {
        "summary": "Transfer designated company ownership",
        "description": "Requires superadmin.manage permission. Assigns one explicit owner, promotes an existing active same-company user or creates a login-ready Admin, prevents cross-company transfers and revokes previous and new owner sessions.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": { "type": "string" },
            "description": "Company ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminOwnershipTransferPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Ownership transferred successfully",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" }
              }
            }
          },
          "400": {
            "description": "Invalid or unchanged owner",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": {
            "description": "Company or target user not found",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          },
          "409": {
            "description": "Target email belongs to another company or target account is inactive",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/ApiErrorResponse" }
              }
            }
          }
        }
      }
    },
    "/super-admin/domains": {
      "get": {
        "summary": "Get domain list",
        "description": "Requires superadmin.manage permission. Supports server-side pagination, search, status, provider, plan, SSL and created-date filters.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "page",
            "schema": { "type": "integer", "default": 1, "minimum": 1 },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": { "type": "integer", "default": 10, "minimum": 1, "maximum": 100 },
            "description": "Rows per page; capped at 100"
          },
          {
            "in": "query",
            "name": "search",
            "schema": { "type": "string" },
            "description": "Server-side search keyword"
          },
          {
            "in": "query",
            "name": "status",
            "schema": { "type": "string" },
            "description": "Filter by status; use all to disable"
          },
          {
            "in": "query",
            "name": "provider",
            "schema": { "type": "string" },
            "description": "Filter by domain provider"
          },
          {
            "in": "query",
            "name": "plan",
            "schema": { "type": "string" },
            "description": "Filter by domain plan"
          },
          {
            "in": "query",
            "name": "sslStatus",
            "schema": { "type": "string" },
            "description": "Filter by SSL status"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive end date"
          }
        ],
        "responses": {
          "200": {
            "description": "domain list fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create domain",
        "description": "Requires superadmin.manage permission. Domains are canonicalized and must be unique.",
        "tags": [
          "Super Admin"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminDomainPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "domain created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": {
            "description": "Domain already exists",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/super-admin/domains/{id}": {
      "get": {
        "summary": "Get domain by ID",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "domain fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "put": {
        "summary": "Update domain",
        "description": "Requires superadmin.manage permission. Canonical domain uniqueness is enforced.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminDomainPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "domain updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": {
            "description": "Domain already exists",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete domain",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "domain deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/super-admin/overview": {
      "get": {
        "summary": "Get super admin system overview",
        "description": "Requires superadmin.view permission. Returns system cards, module status list and platform summary including payment gateway and email service status labels.",
        "tags": [
          "Super Admin"
        ],
        "responses": {
          "200": {
            "description": "System overview fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/super-admin/packages": {
      "get": {
        "summary": "Get package list",
        "description": "Requires superadmin.manage permission. Supports server-side pagination, search, status, billing-cycle and created-date filters.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "page",
            "schema": { "type": "integer", "default": 1, "minimum": 1 },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": { "type": "integer", "default": 10, "minimum": 1, "maximum": 100 },
            "description": "Rows per page; capped at 100"
          },
          {
            "in": "query",
            "name": "search",
            "schema": { "type": "string" },
            "description": "Server-side search keyword"
          },
          {
            "in": "query",
            "name": "status",
            "schema": { "type": "string" },
            "description": "Filter by status; use all to disable"
          },
          {
            "in": "query",
            "name": "billingCycle",
            "schema": { "type": "string" },
            "description": "Filter by billing cycle"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive end date"
          }
        ],
        "responses": {
          "200": {
            "description": "package list fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create package",
        "description": "Requires superadmin.manage permission. Package codes are normalized, derived from the package name when omitted, and must be unique.",
        "tags": [
          "Super Admin"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminPackagePayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "package created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": {
            "description": "Package code already exists",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/super-admin/packages/{id}": {
      "get": {
        "summary": "Get package by ID",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "package fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "put": {
        "summary": "Update package",
        "description": "Requires superadmin.manage permission. Package-code uniqueness is enforced and linked transaction package-name snapshots are synchronized.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminPackagePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "package updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": {
            "description": "Package code already exists",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete package",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "package deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/super-admin/subscriptions": {
      "get": {
        "summary": "Get subscriptions dashboard data",
        "description": "Requires superadmin.manage permission. Uses server-side pagination and search, status, plan, currency, payment-method and purchase-date filters.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "page",
            "schema": { "type": "integer", "default": 1, "minimum": 1 },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": { "type": "integer", "default": 10, "minimum": 1, "maximum": 100 },
            "description": "Rows per page; capped at 100"
          },
          {
            "in": "query",
            "name": "search",
            "schema": { "type": "string" },
            "description": "Server-side search keyword"
          },
          {
            "in": "query",
            "name": "status",
            "schema": { "type": "string" },
            "description": "Filter by status; use all to disable"
          },
          {
            "in": "query",
            "name": "lifecycleStatus",
            "schema": {
              "type": "string",
              "enum": ["Active", "Grace", "Expired", "Pending", "Renewal Due", "Cancelled", "Renewed", "Superseded"]
            },
            "description": "Filter by computed subscription lifecycle state"
          },
          {
            "in": "query",
            "name": "plan",
            "schema": { "type": "string" },
            "description": "Filter by package name"
          },
          {
            "in": "query",
            "name": "currency",
            "schema": { "type": "string", "example": "USD" },
            "description": "Filter by transaction currency"
          },
          {
            "in": "query",
            "name": "paymentMethod",
            "schema": { "type": "string" },
            "description": "Filter by payment method"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive end date"
          }
        ],
        "responses": {
          "200": {
            "description": "Subscriptions fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      }
    },
    "/super-admin/subscriptions/reconcile": {
      "post": {
        "summary": "Reconcile subscription lifecycle",
        "description": "Requires superadmin.manage permission. Moves current subscriptions into grace, expired or cancelled state, revokes expired tenant sessions, and creates a Pending Renewal Due record for auto-renew subscriptions without recording a fake payment.",
        "tags": ["Super Admin"],
        "responses": {
          "200": { "description": "Subscription lifecycle reconciled successfully", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" }
        }
      }
    },
    "/super-admin/subscriptions/{id}/activate": {
      "post": {
        "summary": "Activate a paid subscription",
        "description": "Requires superadmin.manage permission. Sets the subscription as the company's current entitlement, snapshots package limits/features, and supersedes the previous current subscription transactionally.",
        "tags": ["Super Admin"],
        "parameters": [{ "in": "path", "name": "id", "required": true, "schema": { "type": "string" } }],
        "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/SuperAdminSubscriptionActivationPayload" } } } },
        "responses": {
          "200": { "description": "Subscription activated successfully", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "400": { "description": "Subscription, package or payment is not eligible for activation" },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": { "description": "Subscription not found" }
        }
      }
    },
    "/super-admin/subscriptions/{id}/renew": {
      "post": {
        "summary": "Renew a subscription",
        "description": "Requires superadmin.manage permission. Creates a linked paid renewal transaction and activates it atomically; the prior transaction is retained for audit history.",
        "tags": ["Super Admin"],
        "parameters": [{ "in": "path", "name": "id", "required": true, "schema": { "type": "string" } }],
        "requestBody": { "required": true, "content": { "application/json": { "schema": { "$ref": "#/components/schemas/SuperAdminSubscriptionRenewalPayload" } } } },
        "responses": {
          "201": { "description": "Subscription renewed successfully", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "400": { "description": "Invalid renewal or unpaid renewal" },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": { "description": "Subscription not found" },
          "409": { "description": "Transaction number already exists" }
        }
      }
    },
    "/super-admin/subscriptions/{id}/cancel": {
      "patch": {
        "summary": "Cancel a subscription",
        "description": "Requires superadmin.manage permission. Schedules cancellation at period end or immediately removes entitlement and revokes tenant sessions. Subscription history is preserved.",
        "tags": ["Super Admin"],
        "parameters": [{ "in": "path", "name": "id", "required": true, "schema": { "type": "string" } }],
        "requestBody": { "required": true, "content": { "application/json": { "schema": { "$ref": "#/components/schemas/SuperAdminSubscriptionCancellationPayload" } } } },
        "responses": {
          "200": { "description": "Subscription cancelled or scheduled for cancellation", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "400": { "description": "Invalid cancellation mode" },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": { "description": "Subscription not found" }
        }
      }
    },
    "/super-admin/reports": {
      "get": {
        "summary": "Get super admin analytics report",
        "description": "Requires superadmin.view permission. Returns date-range and currency-aware SaaS revenue, company growth, subscription lifecycle, top package/company and operational alert analytics.",
        "tags": ["Super Admin"],
        "parameters": [
          { "in": "query", "name": "range", "schema": { "type": "string", "enum": ["today", "7d", "30d", "month", "quarter", "year", "custom"], "default": "30d" } },
          { "in": "query", "name": "startDate", "schema": { "type": "string", "format": "date" }, "description": "Required when range=custom" },
          { "in": "query", "name": "endDate", "schema": { "type": "string", "format": "date" }, "description": "Required when range=custom" },
          { "in": "query", "name": "currency", "schema": { "type": "string", "example": "USD" } }
        ],
        "responses": {
          "200": { "description": "Analytics report fetched successfully", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "400": { "description": "Invalid report range or date filters" },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" }
        }
      }
    },
    "/super-admin/reports/export": {
      "get": {
        "summary": "Export a filtered super admin report as CSV",
        "description": "Requires superadmin.view permission. Exports the complete filtered dataset up to the server safety limit. Supported types include transactions, companies, failed-payments and renewal-due.",
        "tags": ["Super Admin"],
        "parameters": [
          { "in": "query", "name": "type", "schema": { "type": "string", "enum": ["transactions", "companies", "failed-payments", "renewal-due"], "default": "transactions" } },
          { "in": "query", "name": "range", "schema": { "type": "string", "enum": ["today", "7d", "30d", "month", "quarter", "year", "custom"], "default": "30d" } },
          { "in": "query", "name": "startDate", "schema": { "type": "string", "format": "date" } },
          { "in": "query", "name": "endDate", "schema": { "type": "string", "format": "date" } },
          { "in": "query", "name": "currency", "schema": { "type": "string", "example": "USD" } }
        ],
        "responses": {
          "200": { "description": "CSV report", "content": { "text/csv": { "schema": { "type": "string", "format": "binary" } } } },
          "400": { "description": "Invalid report filters" },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "413": { "description": "Filtered export exceeds the 20,000 row safety limit" }
        }
      }
    },
    "/super-admin/reports/companies/{id}": {
      "get": {
        "summary": "Get company subscription and payment history analytics",
        "description": "Requires superadmin.view permission. Returns company details, currency-separated revenue totals and filtered payment/subscription history.",
        "tags": ["Super Admin"],
        "parameters": [
          { "in": "path", "name": "id", "required": true, "schema": { "type": "string" } },
          { "in": "query", "name": "range", "schema": { "type": "string", "default": "30d" } },
          { "in": "query", "name": "startDate", "schema": { "type": "string", "format": "date" } },
          { "in": "query", "name": "endDate", "schema": { "type": "string", "format": "date" } },
          { "in": "query", "name": "currency", "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "description": "Company analytics history fetched successfully", "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ApiSuccessResponse" } } } },
          "401": { "description": "Unauthorized" },
          "403": { "description": "Forbidden" },
          "404": { "description": "Company not found" }
        }
      }
    },
    "/super-admin/transactions": {
      "get": {
        "summary": "Get purchase transaction list",
        "description": "Requires superadmin.manage permission. Supports server-side pagination, search, status, package, payment-method, currency and purchase-date filters.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "page",
            "schema": { "type": "integer", "default": 1, "minimum": 1 },
            "description": "Page number"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": { "type": "integer", "default": 10, "minimum": 1, "maximum": 100 },
            "description": "Rows per page; capped at 100"
          },
          {
            "in": "query",
            "name": "search",
            "schema": { "type": "string" },
            "description": "Server-side search keyword"
          },
          {
            "in": "query",
            "name": "status",
            "schema": { "type": "string" },
            "description": "Filter by status; use all to disable"
          },
          {
            "in": "query",
            "name": "packageName",
            "schema": { "type": "string" },
            "description": "Filter by package name"
          },
          {
            "in": "query",
            "name": "paymentMethod",
            "schema": { "type": "string" },
            "description": "Filter by payment method"
          },
          {
            "in": "query",
            "name": "currency",
            "schema": { "type": "string", "example": "USD" },
            "description": "Filter by currency"
          },
          {
            "in": "query",
            "name": "startDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive start date"
          },
          {
            "in": "query",
            "name": "endDate",
            "schema": { "type": "string", "format": "date" },
            "description": "Inclusive end date"
          }
        ],
        "responses": {
          "200": {
            "description": "purchase transaction list fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        }
      },
      "post": {
        "summary": "Create purchase transaction",
        "description": "Requires superadmin.manage permission. Company and package references are validated by ID; transaction numbers are unique.",
        "tags": [
          "Super Admin"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminTransactionPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "purchase transaction created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": {
            "description": "Transaction number already exists or a company/package reference is ambiguous",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/super-admin/transactions/{id}": {
      "get": {
        "summary": "Get purchase transaction by ID",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "purchase transaction fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "put": {
        "summary": "Update purchase transaction",
        "description": "Requires superadmin.manage permission. Relation IDs, billing cycle, auto-renew and unique transaction number are validated.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SuperAdminTransactionPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "purchase transaction updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "409": {
            "description": "Transaction number already exists or a company/package reference is ambiguous",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete purchase transaction",
        "description": "Requires superadmin.manage permission.",
        "tags": [
          "Super Admin"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "responses": {
          "200": {
            "description": "purchase transaction deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        }
      }
    },
    "/suppliers": {
      "get": {
        "summary": "Get all suppliers",
        "tags": [
          "Suppliers"
        ],
        "responses": {
          "200": {
            "description": "Get all suppliers successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create supplier",
        "tags": [
          "Suppliers"
        ],
        "responses": {
          "201": {
            "description": "Create supplier successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SupplierPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/SupplierMultipartPayload"
              }
            }
          }
        },
        "description": "Requires suppliers.create permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. External URLs are securely imported into the company Cloudinary folder before the database record is saved. Managed Cloudinary URLs are reused, Base64 images are rejected, and uploaded files take precedence over URLs."
      }
    },
    "/suppliers/{id}": {
      "get": {
        "summary": "Get supplier by ID",
        "tags": [
          "Suppliers"
        ],
        "responses": {
          "200": {
            "description": "Get supplier by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update supplier",
        "tags": [
          "Suppliers"
        ],
        "responses": {
          "200": {
            "description": "Update supplier successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SupplierPayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/SupplierMultipartPayload"
              }
            }
          }
        },
        "description": "Requires suppliers.update permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. Omitting both preserves the current image; null or an empty string clears it. A replacement is uploaded/imported before database persistence, and the previous managed Cloudinary asset is removed only after a successful save. Base64 image values are rejected."
      },
      "delete": {
        "summary": "Delete supplier",
        "tags": [
          "Suppliers"
        ],
        "responses": {
          "200": {
            "description": "Delete supplier successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/topbar/message-recipients": {
      "get": {
        "tags": [
          "Topbar Messages"
        ],
        "summary": "Search company users who can receive messages",
        "description": "Authenticated endpoint. Returns users from the logged-in user company with an email address.",
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search by full name, email, phone or user number."
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 50
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Message recipients fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/topbar/messages": {
      "get": {
        "summary": "List topbar messages",
        "description": "Returns messages and unread count for the logged-in user within the current company or platform scope.",
        "tags": [
          "Topbar Messages"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Maximum items to return"
          }
        ],
        "responses": {
          "200": {
            "description": "Messages fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      },
      "post": {
        "summary": "Create topbar message",
        "description": "Creates a message for a target user in the current scope. An omitted recipient sends a note to self; an explicit missing recipient returns 404.",
        "tags": [
          "Topbar Messages"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/MessagePayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Message created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/topbar/messages/{id}": {
      "delete": {
        "summary": "Delete message",
        "description": "Deletes a message for the logged-in user.",
        "tags": [
          "Topbar Messages"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Message ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Message deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/topbar/messages/{id}/read": {
      "put": {
        "summary": "Mark message as read",
        "description": "Marks a single message as read.",
        "tags": [
          "Topbar Messages"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Message ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Message marked as read",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/topbar/notifications": {
      "get": {
        "summary": "List topbar notifications",
        "description": "Returns personal notifications and visible shared notices not dismissed by the current actor. unreadCount counts only personal unread notifications; sharedCount counts visible shared notices. unreadOnly=true returns personal unread notifications.",
        "tags": [
          "Topbar Notifications"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            },
            "description": "Maximum items to return"
          }
        ],
        "responses": {
          "200": {
            "description": "Notifications fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      },
      "post": {
        "summary": "Create topbar notification",
        "description": "Creates a notification. Auto triggers also create notifications internally when important module actions happen.",
        "tags": [
          "Topbar Notifications"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/NotificationPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Notification created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/topbar/notifications/{id}": {
      "delete": {
        "summary": "Delete notification",
        "description": "Deletes a personal notification in the current scope or dismisses a visible shared notice only for the current actor and scope. Shared notification rows remain unchanged.",
        "tags": [
          "Topbar Notifications"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Notification ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Notification deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/topbar/notifications/{id}/read": {
      "put": {
        "summary": "Mark notification as read",
        "description": "Marks a personal notification in the current scope as read. Shared notices are read-only.",
        "tags": [
          "Topbar Notifications"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Notification ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Notification marked as read",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/topbar/notifications/read-all": {
      "put": {
        "summary": "Mark all notifications as read",
        "description": "Marks all personal notifications in the current scope as read; shared notices remain unchanged.",
        "tags": [
          "Topbar Notifications"
        ],
        "responses": {
          "200": {
            "description": "All notifications marked as read",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          }
        }
      }
    },
    "/units": {
      "get": {
        "summary": "Get all units",
        "tags": [
          "Units"
        ],
        "responses": {
          "200": {
            "description": "Get all units successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create unit",
        "tags": [
          "Units"
        ],
        "responses": {
          "201": {
            "description": "Create unit successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UnitPayload"
              }
            }
          }
        }
      }
    },
    "/units/{id}": {
      "get": {
        "summary": "Get unit by ID",
        "tags": [
          "Units"
        ],
        "responses": {
          "200": {
            "description": "Get unit by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update unit",
        "tags": [
          "Units"
        ],
        "responses": {
          "200": {
            "description": "Update unit successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UnitPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete unit",
        "tags": [
          "Units"
        ],
        "responses": {
          "200": {
            "description": "Delete unit successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/users": {
      "get": {
        "summary": "List users",
        "description": "Requires users.view permission.",
        "tags": [
          "Users"
        ],
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            },
            "description": "Search by name, email or phone"
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            },
            "description": "Filter by status"
          },
          {
            "in": "query",
            "name": "roleId",
            "schema": {
              "type": "string"
            },
            "description": "Filter by role ID"
          }
        ],
        "responses": {
          "200": {
            "description": "Users fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "boolean",
                      "example": true
                    },
                    "data": {
                      "type": "object",
                      "properties": {
                        "users": {
                          "type": "array",
                          "items": {
                            "$ref": "#/components/schemas/UserItem"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires users.view"
          }
        }
      },
      "post": {
        "summary": "Create user",
        "description": "Requires users.create; assigning a role or ADMIN type also requires roles.assign and a valid delegation ceiling. Company-scoped creation only; protected platform types are not accepted.",
        "tags": [
          "Users"
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CreateUserPayload"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "User created successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Validation error"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - requires users.create"
          }
        }
      }
    },
    "/users/{id}": {
      "get": {
        "summary": "Get user by ID",
        "description": "Requires users.view permission.",
        "tags": [
          "Users"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "User ID"
          }
        ],
        "responses": {
          "200": {
            "description": "User fetched successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - missing required permission"
          }
        }
      },
      "put": {
        "summary": "Update user and assign role/status",
        "description": "Requires users.update and authorization over the target account. Role/type changes require roles.assign; activation requires users.status.activate; suspension or deactivation requires users.status.deactivate. Protected accounts and self-edits are excluded. Security changes revoke existing sessions.",
        "tags": [
          "Users"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "User ID"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UpdateUserPayload"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "User updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - missing required permission"
          }
        }
      },
      "delete": {
        "summary": "Delete or deactivate user",
        "description": "Requires users.status.deactivate and authorization over the target account. Protected accounts and self-deactivation are excluded; successful deactivation revokes existing sessions.",
        "tags": [
          "Users"
        ],
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "User ID"
          }
        ],
        "responses": {
          "200": {
            "description": "User deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden - missing required permission"
          }
        }
      }
    },
    "/warehouses": {
      "get": {
        "summary": "Get all warehouses",
        "tags": [
          "Warehouses"
        ],
        "responses": {
          "200": {
            "description": "Get all warehouses successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create warehouse",
        "tags": [
          "Warehouses"
        ],
        "responses": {
          "201": {
            "description": "Create warehouse successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/WarehousePayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/WarehouseMultipartPayload"
              }
            }
          }
        },
        "description": "Requires warehouses.create permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. External URLs are securely imported into the company Cloudinary folder before the database record is saved. Managed Cloudinary URLs are reused, Base64 images are rejected, and uploaded files take precedence over URLs."
      }
    },
    "/warehouses/{id}": {
      "get": {
        "summary": "Get warehouse by ID",
        "tags": [
          "Warehouses"
        ],
        "responses": {
          "200": {
            "description": "Get warehouse by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update warehouse",
        "tags": [
          "Warehouses"
        ],
        "responses": {
          "200": {
            "description": "Update warehouse successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "413": {
            "description": "Uploaded or remotely imported image exceeds the configured size limit",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/WarehousePayload"
              }
            },
            "multipart/form-data": {
              "schema": {
                "$ref": "#/components/schemas/WarehouseMultipartPayload"
              }
            }
          }
        },
        "description": "Requires warehouses.update permission. Accepts JSON with image/imageUrl or multipart/form-data with file field image. Omitting both preserves the current image; null or an empty string clears it. A replacement is uploaded/imported before database persistence, and the previous managed Cloudinary asset is removed only after a successful save. Base64 image values are rejected."
      },
      "delete": {
        "summary": "Delete warehouse",
        "tags": [
          "Warehouses"
        ],
        "responses": {
          "200": {
            "description": "Delete warehouse successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    },
    "/warranties": {
      "get": {
        "summary": "Get all warranties",
        "tags": [
          "Warranties"
        ],
        "responses": {
          "200": {
            "description": "Get all warranties successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "search",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "status",
            "schema": {
              "type": "string"
            }
          },
          {
            "in": "query",
            "name": "page",
            "schema": {
              "type": "integer",
              "example": 1
            }
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer",
              "example": 10
            }
          }
        ]
      },
      "post": {
        "summary": "Create warranty",
        "tags": [
          "Warranties"
        ],
        "responses": {
          "201": {
            "description": "Create warranty successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/WarrantyPayload"
              }
            }
          }
        }
      }
    },
    "/warranties/{id}": {
      "get": {
        "summary": "Get warranty by ID",
        "tags": [
          "Warranties"
        ],
        "responses": {
          "200": {
            "description": "Get warranty by ID successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      },
      "put": {
        "summary": "Update warranty",
        "tags": [
          "Warranties"
        ],
        "responses": {
          "200": {
            "description": "Update warranty successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Bad request",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ],
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/WarrantyPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete warranty",
        "tags": [
          "Warranties"
        ],
        "responses": {
          "200": {
            "description": "Delete warranty successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
                }
              }
            }
          },
          "400": {
            "description": "Delete blocked because related data exists"
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "404": {
            "description": "Record not found",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiErrorResponse"
                }
              }
            }
          }
        },
        "parameters": [
          {
            "in": "path",
            "name": "id",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "Record ID"
          }
        ]
      }
    }
  },
  "x-documentation-audit": {
    "auditedAt": "2026-07-17",
    "routeOperations": 279,
    "routePaths": 178,
    "tags": 35,
    "notes": [
      "Every business API operation mounted through the API router is represented in paths.",
      "Public liveness and readiness probes support deployment monitoring without exposing secrets.",
      "Scheduled company backups are stored as authenticated raw Cloudinary assets and exposed only through permission-protected temporary download links.",
      "Report exports are permission-protected, company-scoped and available as PDF, XLSX and CSV.",
      "Cloudinary image behavior is documented for products, customers, suppliers, billers, warehouses, brands and sub-categories.",
      "Legacy Base64 and external URL migration scripts are CLI maintenance tools and are intentionally not exposed as HTTP endpoints."
    ]
  }
};

const saleIdParameter = {
  in: "path",
  name: "id",
  required: true,
  schema: { type: "string" },
  description: "Sale ID",
};

apiDocs.paths["/sales/{id}/return-context"] = {
  get: {
    summary: "Get partial-return and exchange context",
    description: "Returns company-scoped sale items, remaining returnable quantities, reconciled financial totals and complete return/exchange history.",
    tags: ["Sales"],
    parameters: [saleIdParameter],
    responses: {
      200: { description: "Return context fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccessResponse" } } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Sale not found" },
    },
  },
};

apiDocs.paths["/sales/{id}/return-exchange"] = {
  post: {
    summary: "Process an atomic partial return or product exchange",
    description: "Uses a Serializable Prisma transaction, company-scoped optimistic claims and a unique requestId to atomically restore returned stock, allocate exchange stock FIFO, calculate discount/tax/refund, reconcile payments and write the audit history. Any failed step rolls back the complete operation.",
    tags: ["Sales"],
    parameters: [saleIdParameter, { in: "header", name: "Idempotency-Key", required: false, schema: { type: "string" } }],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["requestId", "reason", "returnItems"],
            properties: {
              requestId: { type: "string", minLength: 8, maxLength: 120 },
              reason: { type: "string", minLength: 3, maxLength: 500 },
              returnItems: { type: "array", items: { type: "object", required: ["saleItemId", "quantity"], properties: { saleItemId: { type: "string" }, quantity: { type: "integer", minimum: 1 } } } },
              exchangeItems: { type: "array", items: { type: "object", required: ["productId", "quantity"], properties: { productId: { type: "string" }, productBatchId: { type: "string", nullable: true }, quantity: { type: "integer", minimum: 1 } } } },
              refundMethod: { type: "string" },
              additionalPaymentMethod: { type: "string" },
              additionalPaymentAmount: { type: "number", minimum: 0 },
            },
          },
        },
      },
    },
    responses: {
      201: { description: "Return/exchange completed successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccessResponse" } } } },
      200: { description: "Idempotent duplicate returned the original result" },
      400: { description: "Invalid quantities or payment data" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Sale not found" },
      409: { description: "Concurrent stock, sale or duplicate-return conflict" },
    },
  },
};


const financeOperationResponses = {
  200: { description: "Operation completed", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccessResponse" } } } },
  201: { description: "Record created", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccessResponse" } } } },
  400: { description: "Invalid finance operation payload" },
  401: { description: "Unauthorized" },
  403: { description: "Forbidden" },
  404: { description: "Finance record not found" },
  409: { description: "Concurrent, duplicate or lifecycle conflict" },
};
const financeIdParameter = { in: "path", name: "id", required: true, schema: { type: "string" } };
const requestIdProperty = { type: "string", minLength: 8, maxLength: 120, description: "Company-scoped idempotency key" };

apiDocs.paths["/finance/operations/options"] = {
  get: { summary: "Get finance operation options", description: "Company-scoped minimal lookup fields are returned only for the authorized finance feature or action; lookup access does not grant full list access.", tags: ["Finance & Accounts"], responses: financeOperationResponses },
};
apiDocs.paths["/finance/cash-registers"] = {
  get: { summary: "List company cash registers", tags: ["Finance & Accounts"], responses: financeOperationResponses },
  post: {
    summary: "Create a cash register",
    tags: ["Finance & Accounts"],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name", "code"], properties: { name: { type: "string" }, code: { type: "string" }, storeId: { type: "string", nullable: true }, openingFloat: { type: "number", minimum: 0 } } } } } },
    responses: financeOperationResponses,
  },
};
apiDocs.paths["/finance/cash-registers/{id}"] = {
  put: { summary: "Update cash register metadata or status", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: financeOperationResponses },
};
apiDocs.paths["/finance/cash-sessions"] = {
  get: { summary: "List cash register sessions", tags: ["Finance & Accounts"], responses: financeOperationResponses },
};
apiDocs.paths["/finance/cash-sessions/open"] = {
  post: {
    summary: "Open an idempotent cash register session",
    description: "Uses a Serializable transaction and prevents more than one open session per register.",
    tags: ["Finance & Accounts"],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["requestId", "cashRegisterId", "openingCash"], properties: { requestId: requestIdProperty, cashRegisterId: { type: "string" }, businessDate: { type: "string", format: "date" }, openingCash: { type: "number", minimum: 0 }, note: { type: "string" } } } } } },
    responses: financeOperationResponses,
  },
};
apiDocs.paths["/finance/cash-sessions/{id}/movements"] = {
  post: {
    summary: "Record idempotent cash in, cash out or adjustment",
    tags: ["Finance & Accounts"], parameters: [financeIdParameter],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["requestId", "type", "amount"], properties: { requestId: requestIdProperty, type: { type: "string", enum: ["CASH_IN", "CASH_OUT", "ADJUSTMENT"] }, amount: { type: "number", exclusiveMinimum: 0 }, impact: { type: "number" }, note: { type: "string" } } } } } },
    responses: financeOperationResponses,
  },
};
apiDocs.paths["/finance/cash-sessions/{id}/close"] = {
  post: {
    summary: "Atomically close and reconcile a cash session",
    description: "Calculates server-side cash activity, stores expected/count/variance and creates an immutable daily-closing snapshot in one Serializable transaction.",
    tags: ["Finance & Accounts"], parameters: [financeIdParameter],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["requestId", "countedCash"], properties: { requestId: requestIdProperty, countedCash: { type: "number", minimum: 0 }, note: { type: "string" } } } } } },
    responses: financeOperationResponses,
  },
};
apiDocs.paths["/finance/daily-closings/preview"] = {
  get: { summary: "Preview server-calculated daily closing", tags: ["Finance & Accounts"], parameters: [{ in: "query", name: "cashSessionId", required: true, schema: { type: "string" } }], responses: financeOperationResponses },
};
apiDocs.paths["/finance/daily-closings"] = {
  get: { summary: "List immutable daily closings", tags: ["Finance & Accounts"], responses: financeOperationResponses },
  post: { summary: "Close a cash session through the daily-closing endpoint", tags: ["Finance & Accounts"], responses: financeOperationResponses },
};
apiDocs.paths["/finance/bank-transactions"] = {
  get: { summary: "List immutable bank-account transactions", tags: ["Finance & Accounts"], responses: financeOperationResponses },
};
apiDocs.paths["/finance/journal-entries"] = {
  get: { summary: "List double-entry journals", tags: ["Finance & Accounts"], responses: financeOperationResponses },
  post: {
    summary: "Create an idempotent balanced journal draft",
    tags: ["Finance & Accounts"],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["requestId", "entryDate", "description", "lines"], properties: { requestId: requestIdProperty, entryNo: { type: "string" }, entryDate: { type: "string", format: "date-time" }, description: { type: "string" }, lines: { type: "array", minItems: 2, items: { type: "object", required: ["accountType", "accountCode", "accountName"], properties: { accountType: { type: "string" }, accountCode: { type: "string" }, accountName: { type: "string" }, bankAccountId: { type: "string", nullable: true }, cashSessionId: { type: "string", nullable: true }, debit: { type: "number", minimum: 0 }, credit: { type: "number", minimum: 0 } } } } } } } } },
    responses: financeOperationResponses,
  },
};
apiDocs.paths["/finance/journal-entries/{id}/post"] = {
  post: { summary: "Post a balanced journal and apply bank/cash impacts atomically", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: financeOperationResponses },
};
apiDocs.paths["/finance/journal-entries/{id}/void"] = {
  post: { summary: "Void a posted journal through an automatic reversing entry", tags: ["Finance & Accounts"], parameters: [financeIdParameter], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["requestId"], properties: { requestId: requestIdProperty, reason: { type: "string" } } } } } }, responses: financeOperationResponses },
};


const accountingResponses = financeOperationResponses;
apiDocs.paths["/finance/accounts"] = {
  get: { summary: "List the company chart of accounts", tags: ["Finance & Accounts"], responses: accountingResponses },
  post: { summary: "Create a chart account", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/accounts/{id}"] = {
  put: { summary: "Update a chart account", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};
apiDocs.paths["/finance/fiscal-periods"] = {
  get: { summary: "List fiscal periods", tags: ["Finance & Accounts"], responses: accountingResponses },
  post: { summary: "Create a non-overlapping fiscal period", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/fiscal-periods/{id}/close"] = {
  post: { summary: "Close a fiscal period after draft journals are cleared", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};
apiDocs.paths["/finance/fiscal-periods/{id}/reopen"] = {
  post: { summary: "Reopen a closed but not locked fiscal period", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};
apiDocs.paths["/finance/fiscal-periods/{id}/lock"] = {
  post: { summary: "Permanently lock a closed fiscal period", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};
apiDocs.paths["/finance/accounting/sync"] = {
  post: { summary: "Idempotently post missing operational transactions to the general ledger", description: "Creates company-scoped automatic journals for sales, purchases, returns, payments, settlements, income and expenses. Work is processed in bounded batches until caught up; closed or locked periods reject missing postings.", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/financial-statements"] = {
  get: {
    summary: "Get journal-backed trial balance, profit and loss, balance sheet and cash flow",
    description: "Read-only report generation. Returns only sections authorized by the corresponding finance.balance-sheet.view, finance.trial-balance.view, finance.cash-flow.view or finance.profit-loss.view grant; omitted sections are not returned. This is not a file export endpoint. Use POST /finance/accounting/sync when missing operational transactions must first be posted to the ledger.",
    tags: ["Finance & Accounts"],
    parameters: [
      { in: "query", name: "startDate", schema: { type: "string", format: "date" } },
      { in: "query", name: "endDate", schema: { type: "string", format: "date" } },
    ],
    responses: accountingResponses,
  },
};
apiDocs.paths["/finance/general-ledger"] = {
  get: { summary: "Get account-level journal lines with running balance", tags: ["Finance & Accounts"], responses: accountingResponses },
};

const financeReportListParameters = [
  { in: "query", name: "search", schema: { type: "string" } },
  { in: "query", name: "startDate", schema: { type: "string", format: "date" } },
  { in: "query", name: "endDate", schema: { type: "string", format: "date" } },
  { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
  { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100, default: 10 } },
];
for (const reportPath of ["/finance/balance-sheet", "/finance/trial-balance", "/finance/cash-flow"]) {
  apiDocs.paths[reportPath].get.parameters = financeReportListParameters;
  apiDocs.paths[reportPath].get.description = "Read-only, company-scoped report with server-side search and pagination.";
}
apiDocs.paths["/finance/account-statement"].get.parameters = [
  ...financeReportListParameters,
  { in: "query", name: "accountId", schema: { type: "string", format: "uuid" } },
];
apiDocs.paths["/finance/account-statement"].get.description = "Read-only, company-scoped posted journal statement with search and pagination.";
for (const path of ["/finance/balance-sheet", "/finance/trial-balance", "/finance/cash-flow", "/finance/account-statement", "/finance/general-ledger"]) {
  const operation = apiDocs.paths[path].get;
  operation.parameters = [...(operation.parameters || []), { in: "query", name: "export", schema: { type: "string", enum: ["0", "1"] }, description: "Export requires the matching explicit export permission in addition to view." }];
}

apiDocs.paths["/finance/tax-codes"] = {
  get: { summary: "List company VAT and tax codes", tags: ["Finance & Accounts"], responses: accountingResponses },
  post: { summary: "Create a VAT or tax code linked to a ledger account", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/tax-codes/{id}"] = {
  put: { summary: "Update a VAT or tax code", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};
apiDocs.paths["/finance/tax-summary"] = {
  get: { summary: "Get output VAT, input VAT, withholding and net tax payable", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/tax-adjustments"] = {
  post: { summary: "Post an idempotent double-entry tax adjustment", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/tax-accounting/sync"] = {
  post: { summary: "Reclassify gross sales tax into output VAT for an open fiscal period", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/bank-reconciliations"] = {
  get: { summary: "List bank reconciliations and statement lines", tags: ["Finance & Accounts"], responses: accountingResponses },
  post: { summary: "Create an idempotent bank reconciliation from signed statement lines", tags: ["Finance & Accounts"], responses: accountingResponses },
};
apiDocs.paths["/finance/bank-reconciliations/{id}/auto-match"] = {
  post: { summary: "Auto-match statement lines to book transactions by amount and date", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};
apiDocs.paths["/finance/bank-reconciliations/{id}/lines/{lineId}/match"] = {
  post: { summary: "Match, unmatch or review a bank statement line", tags: ["Finance & Accounts"], parameters: [financeIdParameter, { in: "path", name: "lineId", required: true, schema: { type: "string" } }], responses: accountingResponses },
};
apiDocs.paths["/finance/bank-reconciliations/{id}/complete"] = {
  post: { summary: "Complete a balanced bank reconciliation and freeze its snapshot", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};
apiDocs.paths["/finance/fiscal-periods/{id}/close-preview"] = {
  get: { summary: "Preview draft journals, tax controls and period net income before closing", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses },
};

const phase13OperationalTargetSchema = { type: "object", properties: { paymentMethod: { type: "string", enum: ["BANK", "CASH"] }, bankAccountId: { type: "string", format: "uuid", nullable: true }, cashSessionId: { type: "string", format: "uuid", nullable: true } } };
const phase13AcquisitionTargetSchema = { type: "object", properties: { paymentMethod: { type: "string", enum: ["BANK", "CASH", "CREDIT"] }, bankAccountId: { type: "string", format: "uuid", nullable: true }, cashSessionId: { type: "string", format: "uuid", nullable: true } } };
apiDocs.paths["/finance/fixed-assets"] = { get: { summary: "List fixed assets and depreciation history", tags: ["Finance & Accounts"], responses: accountingResponses }, post: { summary: "Acquire, operationally pay, and automatically post a fixed asset", tags: ["Finance & Accounts"], requestBody: { required: true, content: { "application/json": { schema: { allOf: [phase13AcquisitionTargetSchema, { type: "object", required: ["assetNo", "name", "purchaseDate", "cost", "usefulLifeMonths", "paymentMethod"], properties: { assetNo: { type: "string" }, name: { type: "string" }, purchaseDate: { type: "string", format: "date" }, placedInServiceDate: { type: "string", format: "date" }, cost: { type: "number" }, salvageValue: { type: "number" }, usefulLifeMonths: { type: "integer" } } }] } } } }, responses: accountingResponses } };
apiDocs.paths["/finance/fixed-assets/{id}/depreciate"] = { post: { summary: "Post idempotent straight-line depreciation with asset/period request validation", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses } };
apiDocs.paths["/finance/fixed-assets/{id}/dispose"] = { post: { summary: "Depreciate through disposal, reconcile proceeds, and post gain or loss", tags: ["Finance & Accounts"], parameters: [financeIdParameter], requestBody: { required: true, content: { "application/json": { schema: { allOf: [phase13OperationalTargetSchema, { type: "object", required: ["disposalDate", "proceeds", "paymentMethod"], properties: { disposalDate: { type: "string", format: "date" }, proceeds: { type: "number", minimum: 0 } } }] } } } }, responses: accountingResponses } };
apiDocs.paths["/finance/budgets"] = { get: { summary: "List annual budgets and account-month lines", tags: ["Finance & Accounts"], responses: accountingResponses }, post: { summary: "Create a draft account-level budget", tags: ["Finance & Accounts"], responses: accountingResponses } };
apiDocs.paths["/finance/budgets/{id}"] = { put: { summary: "Update a draft budget", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses } };
apiDocs.paths["/finance/budgets/{id}/approve"] = { post: { summary: "Approve or permanently lock a budget", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses } };
apiDocs.paths["/finance/budget-variance"] = { get: { summary: "Compare budget lines with posted actual journals", description: "An explicit budgetId is required. The budget must belong to the authenticated company.", parameters: [{ name: "budgetId", in: "query", required: true, schema: { type: "string" } }], tags: ["Finance & Accounts"], responses: accountingResponses } };
apiDocs.paths["/finance/payroll-accounting"] = { get: { summary: "List payroll accrual and payment status", tags: ["Finance & Accounts"], responses: accountingResponses } };
apiDocs.paths["/finance/payroll-accounting/{id}/accrue"] = { post: { summary: "Accrue gross payroll, deductions and net payable", tags: ["Finance & Accounts"], parameters: [financeIdParameter], responses: accountingResponses } };
apiDocs.paths["/finance/payroll-accounting/{id}/pay"] = { post: { summary: "Pay accrued payroll, update bank/cash operations, and clear salary payable", tags: ["Finance & Accounts"], parameters: [financeIdParameter], requestBody: { required: true, content: { "application/json": { schema: { allOf: [phase13OperationalTargetSchema, { type: "object", required: ["paymentDate", "paymentMethod"], properties: { paymentDate: { type: "string", format: "date" } } }] } } } }, responses: accountingResponses } };



// Phase 14A — Physical Stock Count & Reconciliation.
const stockCountIdParameter = {
  in: "path",
  name: "id",
  required: true,
  schema: { type: "string", format: "uuid" },
};
const stockCountItemIdParameter = {
  in: "path",
  name: "itemId",
  required: true,
  schema: { type: "string", format: "uuid" },
};
const stockCountResponses = {
  "200": {
    description: "Physical stock count operation completed",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
      },
    },
  },
  "400": { description: "Invalid stock-count input" },
  "401": { description: "Unauthorized" },
  "403": { description: "Insufficient stock-count permission" },
  "404": { description: "Physical stock count or related inventory record not found" },
  "409": { description: "Lifecycle, idempotency or concurrent inventory conflict" },
};
const stockCountItemPayload = {
  type: "object",
  required: ["countedQuantity"],
  properties: {
    countedQuantity: { type: "integer", minimum: 0 },
    reason: { type: "string", maxLength: 500, nullable: true },
    note: { type: "string", maxLength: 1000, nullable: true },
  },
};

apiDocs.paths["/stock/counts/options"] = {
  get: {
    summary: "Get physical stock count location options",
    description: "Requires stock.count.view. Returns active company-scoped warehouses, stores and lightweight product choices used by the count workflow.",
    tags: ["Stock"],
    responses: stockCountResponses,
  },
};
apiDocs.paths["/stock/counts"] = {
  get: {
    summary: "List physical stock count sessions",
    description: "Requires stock.count.view. Supports server pagination, status, location and search filters.",
    tags: ["Stock"],
    parameters: [
      { in: "query", name: "search", schema: { type: "string" } },
      { in: "query", name: "status", schema: { type: "string", enum: ["DRAFT", "IN_PROGRESS", "SUBMITTED", "APPROVED", "POSTED", "CANCELLED"] } },
      { in: "query", name: "warehouseId", schema: { type: "string", format: "uuid" } },
      { in: "query", name: "storeId", schema: { type: "string", format: "uuid" } },
      { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
    ],
    responses: stockCountResponses,
  },
  post: {
    summary: "Create an inventory snapshot for a physical stock count",
    description: "Requires stock.count.create. Snapshots all active batches at exactly one warehouse or store in a serializable, idempotent transaction. Only one open session is allowed per location.",
    tags: ["Stock"],
    parameters: [
      {
        in: "header",
        name: "Idempotency-Key",
        required: false,
        schema: { type: "string", minLength: 8, maxLength: 120 },
        description: "Alternative to requestId in the JSON body.",
      },
    ],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["requestId"],
            properties: {
              requestId: { type: "string", minLength: 8, maxLength: 120 },
              warehouseId: { type: "string", format: "uuid", nullable: true },
              storeId: { type: "string", format: "uuid", nullable: true },
              notes: { type: "string", maxLength: 2000, nullable: true },
            },
          },
        },
      },
    },
    responses: { ...stockCountResponses, "201": stockCountResponses["200"], "413": { description: "Snapshot exceeds the 5,000 active-batch limit" } },
  },
};
apiDocs.paths["/stock/counts/{id}"] = {
  get: {
    summary: "Get one physical stock count with paginated items and audit events",
    description: "Requires stock.count.view. Summary totals always cover the complete session, not only the current item page.",
    tags: ["Stock"],
    parameters: [
      stockCountIdParameter,
      { in: "query", name: "itemSearch", schema: { type: "string" } },
      { in: "query", name: "varianceOnly", schema: { type: "boolean" } },
      { in: "query", name: "uncountedOnly", schema: { type: "boolean" } },
      { in: "query", name: "itemPage", schema: { type: "integer", minimum: 1 } },
      { in: "query", name: "itemLimit", schema: { type: "integer", minimum: 1, maximum: 200 } },
    ],
    responses: stockCountResponses,
  },
};
apiDocs.paths["/stock/counts/{id}/export"] = {
  get: {
    summary: "Export a physical count sheet",
    description: "Requires stock.count.view and stock.count.export. Exports CSV or XLSX and rejects sessions with more than 10,000 items.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter, { in: "query", name: "format", schema: { type: "string", enum: ["xlsx", "csv"], default: "xlsx" } }],
    responses: {
      "200": { description: "Physical stock count file" },
      "400": { description: "Unsupported export format" },
      "401": { description: "Unauthorized" },
      "403": { description: "Insufficient stock.count.view or stock.count.export permission" },
      "404": { description: "Physical stock count not found" },
      "413": { description: "Export exceeds 10,000 items" },
    },
  },
};
apiDocs.paths["/stock/counts/{id}/start"] = {
  post: { summary: "Start a draft physical count", description: "Requires stock.count.record. Idempotently moves DRAFT to IN_PROGRESS.", tags: ["Stock"], parameters: [stockCountIdParameter], responses: stockCountResponses },
};
apiDocs.paths["/stock/counts/{id}/items"] = {
  post: {
    summary: "Add unexpected stock to an editable count",
    description: "Requires stock.count.record. Adds a company-scoped product/batch discovered during counting. Existing snapshot batches must be selected rather than duplicated.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter],
    requestBody: { required: true, content: { "application/json": { schema: { allOf: [stockCountItemPayload, { type: "object", required: ["productId"], properties: { productId: { type: "string", format: "uuid" }, productBatchId: { type: "string", format: "uuid", nullable: true }, batchNo: { type: "string", maxLength: 120, nullable: true } } }] } } } },
    responses: { ...stockCountResponses, "201": stockCountResponses["200"] },
  },
};
apiDocs.paths["/stock/counts/{id}/items/{itemId}"] = {
  put: {
    summary: "Record a counted quantity and variance reason",
    description: "Requires stock.count.record. Server-calculates quantity and value variance in a serializable transaction.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter, stockCountItemIdParameter],
    requestBody: { required: true, content: { "application/json": { schema: stockCountItemPayload } } },
    responses: stockCountResponses,
  },
};
apiDocs.paths["/stock/counts/{id}/scan"] = {
  post: {
    summary: "Count a snapshot item by batch, SKU or item-code scan",
    description: "Requires stock.count.record. Ambiguous product codes return candidate batches instead of selecting one silently.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["code"], properties: { code: { type: "string", maxLength: 160 }, increment: { type: "integer", minimum: 1, default: 1 } } } } } },
    responses: stockCountResponses,
  },
};
apiDocs.paths["/stock/counts/{id}/submit"] = {
  post: { summary: "Submit a fully counted session for approval", description: "Requires stock.count.submit. Blocks uncounted items and unexplained variances.", tags: ["Stock"], parameters: [stockCountIdParameter], responses: stockCountResponses },
};
apiDocs.paths["/stock/counts/{id}/approve"] = {
  post: {
    summary: "Approve a submitted physical count",
    description: "Requires stock.count.approve. Approval does not alter inventory.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter],
    requestBody: { content: { "application/json": { schema: { type: "object", properties: { reviewerNote: { type: "string", maxLength: 2000 } } } } } },
    responses: stockCountResponses,
  },
};
apiDocs.paths["/stock/counts/{id}/reopen"] = {
  post: {
    summary: "Return a submitted or approved count for correction",
    description: "Requires stock.count.reopen. A reviewer note is mandatory and the session returns to IN_PROGRESS.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["reviewerNote"], properties: { reviewerNote: { type: "string", minLength: 1, maxLength: 2000 } } } } } },
    responses: stockCountResponses,
  },
};
apiDocs.paths["/stock/counts/{id}/cancel"] = {
  post: {
    summary: "Cancel an editable physical count",
    description: "Requires stock.count.cancel. Cancels only DRAFT or IN_PROGRESS sessions, preserves the immutable snapshot and audit events, and never changes inventory.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter],
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["note"], properties: { note: { type: "string", minLength: 1, maxLength: 2000 } } } } } },
    responses: stockCountResponses,
  },
};
apiDocs.paths["/stock/counts/{id}/post"] = {
  post: {
    summary: "Post approved count variances and reconcile inventory",
    description: "Requires stock.count.post. Verifies the frozen batch snapshot, rejects concurrent inventory changes, adjusts Product and ProductBatch quantities, creates StockAdjustment and signed StockMovement history, and writes an audit event atomically. Repeated request IDs are idempotent.",
    tags: ["Stock"],
    parameters: [stockCountIdParameter, { in: "header", name: "Idempotency-Key", schema: { type: "string", minLength: 8, maxLength: 120 } }],
    requestBody: { content: { "application/json": { schema: { type: "object", properties: { requestId: { type: "string", minLength: 8, maxLength: 120 } } } } } },
    responses: stockCountResponses,
  },
};



// ---------------------------------------------------------------------------
// Phase 14B: Landed Cost Allocation
// ---------------------------------------------------------------------------
apiDocs.components.schemas.LandedCostManualAllocationPayload = {
  type: "object",
  required: ["purchaseItemId", "amount"],
  properties: {
    purchaseItemId: { type: "string", format: "uuid" },
    amount: { type: "number", minimum: 0, multipleOf: 0.01 },
  },
};
apiDocs.components.schemas.LandedCostChargePayload = {
  type: "object",
  required: ["type", "allocationMethod", "amount"],
  properties: {
    type: {
      type: "string",
      enum: ["FREIGHT", "CUSTOMS", "INSURANCE", "TRANSPORT", "HANDLING", "OTHER"],
    },
    allocationMethod: {
      type: "string",
      enum: ["BY_QUANTITY", "BY_VALUE", "MANUAL"],
    },
    amount: { type: "number", exclusiveMinimum: 0, multipleOf: 0.01 },
    description: { type: "string", maxLength: 500, nullable: true },
    manualAllocations: {
      type: "array",
      items: { $ref: "#/components/schemas/LandedCostManualAllocationPayload" },
      description: "Required for MANUAL allocation. Amounts must sum exactly to the charge amount.",
    },
  },
};
apiDocs.components.schemas.LandedCostDraftPayload = {
  type: "object",
  required: ["purchaseId", "charges"],
  properties: {
    purchaseId: { type: "string", format: "uuid" },
    referenceNo: { type: "string", maxLength: 120, nullable: true },
    effectiveDate: { type: "string", format: "date-time", nullable: true },
    vendorName: { type: "string", maxLength: 200, nullable: true },
    notes: { type: "string", maxLength: 2000, nullable: true },
    charges: {
      type: "array",
      minItems: 1,
      items: { $ref: "#/components/schemas/LandedCostChargePayload" },
    },
    paidAmount: { type: "number", minimum: 0, multipleOf: 0.01, default: 0 },
    paymentMethod: {
      type: "string",
      enum: ["CASH", "CARD", "SCAN", "DEPOSIT", "CHEQUE", "BANK", "BKASH", "NAGAD", "ROCKET", "PAYPAL", "STRIPE"],
      nullable: true,
    },
    requestId: { type: "string", minLength: 8, maxLength: 120 },
  },
};
apiDocs.components.schemas.LandedCostLifecyclePayload = {
  type: "object",
  properties: {
    requestId: { type: "string", minLength: 8, maxLength: 120 },
    cancellationNote: { type: "string", maxLength: 2000, nullable: true },
  },
};

const landedCostIdParameter = {
  in: "path",
  name: "id",
  required: true,
  schema: { type: "string", format: "uuid" },
  description: "Landed-cost record ID",
};
const landedCostResponses = {
  "200": { description: "Landed-cost operation completed" },
  "400": { description: "Invalid charge, allocation, payment or request payload" },
  "401": { description: "Unauthorized" },
  "403": { description: "Insufficient landed-cost permission" },
  "404": { description: "Purchase, batch or landed-cost record not found" },
  "409": { description: "Lifecycle conflict, duplicate reference, stale purchase/batch state or closed accounting period" },
};

apiDocs.paths["/purchases/landed-costs/options"] = {
  get: {
    summary: "Get eligible purchases and landed-cost form options",
    description: "Requires purchases.landed-cost.view. Returns company-scoped received or partially returned purchases whose remaining items are linked to inventory batches, plus charge types, allocation methods and payment methods.",
    tags: ["Purchases"],
    responses: landedCostResponses,
  },
};
apiDocs.paths["/purchases/landed-costs"] = {
  get: {
    summary: "List landed-cost records",
    description: "Requires purchases.landed-cost.view. Supports company-scoped search, lifecycle status, purchase and pagination filters and returns aggregate totals.",
    tags: ["Purchases"],
    parameters: [
      { in: "query", name: "search", schema: { type: "string" } },
      { in: "query", name: "status", schema: { type: "string", enum: ["ALL", "DRAFT", "POSTED", "CANCELLED"] } },
      { in: "query", name: "purchaseId", schema: { type: "string", format: "uuid" } },
      { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100, default: 10 } },
    ],
    responses: landedCostResponses,
  },
  post: {
    summary: "Create a landed-cost draft",
    description: "Requires purchases.landed-cost.manage. Server validates the received purchase and exact batch-linked items, calculates deterministic charge allocations, supplier payable amounts and an idempotent draft request.",
    tags: ["Purchases"],
    parameters: [{ in: "header", name: "Idempotency-Key", schema: { type: "string", minLength: 8, maxLength: 120 } }],
    requestBody: {
      required: true,
      content: { "application/json": { schema: { $ref: "#/components/schemas/LandedCostDraftPayload" } } },
    },
    responses: { ...landedCostResponses, "201": { description: "Landed-cost draft created" } },
  },
};
apiDocs.paths["/purchases/landed-costs/{id}/export"] = {
  get: {
    summary: "Export landed-cost allocations",
    description: "Requires purchases.landed-cost.view. Exports charge, product, purchase-item, batch, allocated cost and posted cost snapshots as XLSX or CSV.",
    tags: ["Purchases"],
    parameters: [
      landedCostIdParameter,
      { in: "query", name: "format", schema: { type: "string", enum: ["xlsx", "csv"], default: "xlsx" } },
    ],
    responses: {
      "200": { description: "Landed-cost export file" },
      "400": landedCostResponses["400"],
      "401": landedCostResponses["401"],
      "403": landedCostResponses["403"],
      "404": landedCostResponses["404"],
      "413": { description: "Export exceeds 10,000 allocation rows" },
    },
  },
};
apiDocs.paths["/purchases/landed-costs/{id}/post"] = {
  post: {
    summary: "Post landed costs to inventory and accounting",
    description: "Requires purchases.landed-cost.post. In a serializable and idempotent transaction, revalidates the purchase/batch state, groups allocations by batch, capitalizes the available-stock share into batch and weighted product costs, recognizes the consumed-stock share as expense, blocks ambiguous transfer-out lineage, records unit-cost rounding, and posts Inventory/Cash/Bank/Accounts Payable/Operating Expense journal lines and writes audit history.",
    tags: ["Purchases"],
    parameters: [landedCostIdParameter, { in: "header", name: "Idempotency-Key", schema: { type: "string", minLength: 8, maxLength: 120 } }],
    requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/LandedCostLifecyclePayload" } } } },
    responses: landedCostResponses,
  },
};
apiDocs.paths["/purchases/landed-costs/{id}/cancel"] = {
  post: {
    summary: "Cancel a landed-cost draft",
    description: "Requires purchases.landed-cost.manage. Cancels only an unposted draft, preserves its allocations and writes audit history without changing inventory or accounting.",
    tags: ["Purchases"],
    parameters: [landedCostIdParameter],
    requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/LandedCostLifecyclePayload" } } } },
    responses: landedCostResponses,
  },
};
apiDocs.paths["/purchases/landed-costs/{id}"] = {
  get: {
    summary: "Get landed-cost details",
    description: "Requires purchases.landed-cost.view. Returns the company-scoped purchase, charges, purchase-item allocations, batch snapshots and actors.",
    tags: ["Purchases"],
    parameters: [landedCostIdParameter],
    responses: landedCostResponses,
  },
  put: {
    summary: "Update a landed-cost draft",
    description: "Requires purchases.landed-cost.manage. Replaces draft charges and deterministic allocations after revalidating the received purchase. Posted or cancelled records are immutable.",
    tags: ["Purchases"],
    parameters: [landedCostIdParameter],
    requestBody: {
      required: true,
      content: { "application/json": { schema: { $ref: "#/components/schemas/LandedCostDraftPayload" } } },
    },
    responses: landedCostResponses,
  },
  delete: {
    summary: "Delete a landed-cost draft",
    description: "Requires purchases.landed-cost.manage. Deletes only DRAFT records; posted and cancelled lifecycle history remains immutable.",
    tags: ["Purchases"],
    parameters: [landedCostIdParameter],
    responses: landedCostResponses,
  },
};


apiDocs.tags.push({
  name: "Manufacturing",
  description: "Company-scoped bills of material, FEFO/FIFO material planning and replanning, assembly, atomic completion and controlled latest-run reversal APIs",
});

apiDocs.components.schemas.ManufacturingBomPayload = {
  type: "object",
  required: ["code", "name", "finishedProductId", "yieldQuantity", "items"],
  properties: {
    code: { type: "string", maxLength: 60 },
    name: { type: "string", maxLength: 160 },
    version: { type: "integer", minimum: 1 },
    finishedProductId: { type: "string" },
    yieldQuantity: { type: "integer", minimum: 1 },
    notes: { type: "string", maxLength: 2000, nullable: true },
    items: {
      type: "array",
      minItems: 1,
      maxItems: 100,
      items: {
        type: "object",
        required: ["componentProductId", "quantity"],
        properties: {
          componentProductId: { type: "string" },
          quantity: { type: "integer", minimum: 1 },
          wastagePercent: { type: "number", minimum: 0, maximum: 100 },
          sortOrder: { type: "integer" },
          note: { type: "string", maxLength: 500, nullable: true },
        },
      },
    },
  },
};
apiDocs.components.schemas.ManufacturingOrderPayload = {
  type: "object",
  required: ["bomId", "plannedQuantity"],
  properties: {
    bomId: { type: "string" },
    orderNo: { type: "string", maxLength: 80, nullable: true },
    warehouseId: { type: "string", nullable: true },
    storeId: { type: "string", nullable: true },
    plannedQuantity: { type: "integer", minimum: 1 },
    outputBatchNo: { type: "string", maxLength: 120, nullable: true },
    manufacturedDate: { type: "string", format: "date-time", nullable: true },
    expiryDate: { type: "string", format: "date-time", nullable: true },
    notes: { type: "string", maxLength: 2000, nullable: true },
    requestId: { type: "string", minLength: 8, maxLength: 120 },
  },
};
apiDocs.components.schemas.ManufacturingCompletePayload = {
  type: "object",
  properties: {
    completedQuantity: { type: "integer", minimum: 1, description: "Output quantity to post in this run. Omit to post all remaining planned units." },
    outputBatchNo: { type: "string", maxLength: 120 },
    manufacturedDate: { type: "string", format: "date-time" },
    expiryDate: { type: "string", format: "date-time" },
    requestId: { type: "string", minLength: 8, maxLength: 120 },
  },
};
apiDocs.components.schemas.ManufacturingCancelPayload = {
  type: "object",
  required: ["cancellationNote"],
  properties: { cancellationNote: { type: "string", minLength: 1, maxLength: 2000 } },
};
apiDocs.components.schemas.ManufacturingReversalPayload = {
  type: "object",
  required: ["reason"],
  properties: {
    reason: { type: "string", minLength: 1, maxLength: 2000 },
    requestId: { type: "string", minLength: 8, maxLength: 120, description: "Required when the Idempotency-Key header is omitted." },
  },
};
apiDocs.components.schemas.ManufacturingMaterialReplanPayload = {
  type: "object",
  required: ["reason"],
  properties: {
    reason: { type: "string", minLength: 3, maxLength: 2000 },
    requestId: { type: "string", minLength: 8, maxLength: 120, description: "Required when the Idempotency-Key header is omitted." },
  },
};

const manufacturingResponses = {
  "200": { description: "Successful manufacturing response", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccessResponse" } } } },
  "400": { description: "Invalid manufacturing payload", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } } } },
  "401": { description: "Authentication required", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } } } },
  "403": { description: "Manufacturing permission required", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } } } },
  "404": { description: "Manufacturing record not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } } } },
  "409": { description: "Lifecycle, inventory, idempotency or concurrency conflict", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } } } },
};
const manufacturingIdParameter = { in: "path", name: "id", required: true, schema: { type: "string" } };

apiDocs.paths["/manufacturing/options"] = {
  get: { summary: "Get manufacturing products, active BOMs and locations", description: "Requires either manufacturing.bom.view or manufacturing.order.view; form lookups are scoped to authorized BOM editing or order creation.", tags: ["Manufacturing"], responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/boms"] = {
  get: { summary: "List bill-of-material revisions", description: "Requires manufacturing.bom.view. Supports company-scoped search, status and product filters.", tags: ["Manufacturing"], responses: manufacturingResponses },
  post: { summary: "Create a draft bill of material", description: "Requires manufacturing.bom.create. Validates unique components, active company products and positive yield quantities.", tags: ["Manufacturing"], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ManufacturingBomPayload" } } } }, responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/boms/{id}/activate"] = {
  post: { summary: "Activate a BOM revision", description: "Requires manufacturing.bom.activate. Deactivates the previous revision for the finished product and rejects direct or indirect BOM cycles.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/boms/{id}/archive"] = {
  post: { summary: "Archive a BOM revision", description: "Requires manufacturing.bom.archive. Open manufacturing orders prevent archival.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/boms/{id}"] = {
  get: { summary: "Get a BOM revision", description: "Requires manufacturing.bom.view.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], responses: manufacturingResponses },
  put: { summary: "Update a draft BOM revision", description: "Requires manufacturing.bom.update. Active, inactive and archived revisions are immutable.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ManufacturingBomPayload" } } } }, responses: manufacturingResponses },
  delete: { summary: "Delete an unused draft BOM", description: "Requires manufacturing.bom.delete.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/orders"] = {
  get: { summary: "List manufacturing orders", description: "Requires manufacturing.order.view. Returns lifecycle, material-cost and output summaries.", tags: ["Manufacturing"], responses: manufacturingResponses },
  post: { summary: "Create a manufacturing order", description: "Requires manufacturing.order.create. Uses an active BOM, one location and an idempotency key.", tags: ["Manufacturing"], parameters: [{ in: "header", name: "Idempotency-Key", schema: { type: "string", minLength: 8, maxLength: 120 } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ManufacturingOrderPayload" } } } }, responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/orders/{id}/export"] = {
  get: { summary: "Export manufacturing material allocations", description: "Requires manufacturing.order.export and manufacturing.order.view. Exports BOM, component, FIFO batch, planned/consumed quantity and cost rows as XLSX or CSV.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter, { in: "query", name: "format", schema: { type: "string", enum: ["xlsx", "csv"], default: "xlsx" } }], responses: { ...manufacturingResponses, "200": { description: "Manufacturing export file" }, "413": { description: "Export exceeds 10,000 material rows" } } },
};
apiDocs.paths["/manufacturing/orders/{id}/release"] = {
  post: { summary: "Release and plan manufacturing materials", description: "Requires manufacturing.order.release. Calculates BOM demand with wastage and allocates exact company/location batches in FEFO/FIFO order without changing stock.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/orders/{id}/replan-materials"] = {
  post: {
    summary: "Replan remaining manufacturing materials",
    description: "Requires manufacturing.order.replan and an 8-120 character idempotency key in the Idempotency-Key header or requestId body field. For a RELEASED or IN_PROGRESS order, a serializable transaction preserves every consumed and historical allocation, recalculates only the remaining full-order BOM requirement, selects currently available company/location batches in deterministic FEFO/FIFO order, records immutable before/after plan snapshots and audit history, and does not mutate inventory or accounting. Replanning is blocked by active physical stock counts and insufficient aggregate or batch stock.",
    tags: ["Manufacturing"],
    parameters: [
      manufacturingIdParameter,
      { in: "header", name: "Idempotency-Key", description: "Required unless requestId is supplied in the JSON body.", schema: { type: "string", minLength: 8, maxLength: 120 } },
    ],
    requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ManufacturingMaterialReplanPayload" } } } },
    responses: manufacturingResponses,
  },
};
apiDocs.paths["/manufacturing/orders/{id}/complete"] = {
  post: { summary: "Post a full or partial manufacturing completion", description: "Requires manufacturing.complete. Posts one positive output quantity up to the remaining planned quantity. Each serializable and idempotent run revalidates component batches, blocks active physical counts, consumes the cumulative BOM requirement, creates or increments the fixed output batch, updates product aggregates and weighted costs, writes MANUFACTURING_OUT/IN movements, posts a run-specific inventory reclassification journal and records immutable completion/material history. The order becomes IN_PROGRESS until its planned quantity is fully posted.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter, { in: "header", name: "Idempotency-Key", schema: { type: "string", minLength: 8, maxLength: 120 } }], requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/ManufacturingCompletePayload" } } } }, responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/orders/{id}/completions/{completionId}/reverse"] = {
  post: {
    summary: "Reverse the latest manufacturing production run",
    description: "Requires manufacturing.reverse and an 8-120 character idempotency key in the Idempotency-Key header or requestId body field. In one serializable transaction, reverses only the latest recorded, unreversed completion after matching current inventory to its exact post-run snapshots. Restores the captured pre-run batch/product quantities and costs without reconstructing rounded weighted averages, restores exact materials, updates cumulative output, writes MANUFACTURING_REVERSAL_OUT/IN movements, posts the opposite accounting journal, preserves the original run, and returns the order to IN_PROGRESS or RELEASED. Legacy runs without pre-run snapshots are blocked when pre-existing finished stock prevents exact cost restoration.",
    tags: ["Manufacturing"],
    parameters: [
      manufacturingIdParameter,
      { in: "path", name: "completionId", required: true, schema: { type: "string" } },
      { in: "header", name: "Idempotency-Key", description: "Required unless requestId is supplied in the JSON body.", schema: { type: "string", minLength: 8, maxLength: 120 } },
    ],
    requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ManufacturingReversalPayload" } } } },
    responses: manufacturingResponses,
  },
};
apiDocs.paths["/manufacturing/orders/{id}/cancel"] = {
  post: { summary: "Cancel a draft or released manufacturing order", description: "Requires manufacturing.order.cancel. Cancellation is blocked after any partial production is posted, so no inventory history is silently reversed.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ManufacturingCancelPayload" } } } }, responses: manufacturingResponses },
};
apiDocs.paths["/manufacturing/orders/{id}"] = {
  get: { summary: "Get manufacturing order details", description: "Requires manufacturing.order.view. Returns BOM, location, exact material batches, cumulative output, immutable completion runs and lifecycle events.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], responses: manufacturingResponses },
  delete: { summary: "Delete a draft manufacturing order", description: "Requires manufacturing.order.delete. Released or historical orders remain immutable.", tags: ["Manufacturing"], parameters: [manufacturingIdParameter], responses: manufacturingResponses },
};

apiDocs["x-documentation-audit"].notes.push(
  "Partial returns, finance operations, cash closing and journals are documented as atomic, idempotent and company-scoped operations.",
  "Chart of accounts, automatic source posting, fiscal-period locking and journal-backed financial statements are documented.",
  "VAT/tax controls, bank reconciliation, period-end closing entries and retained earnings transfer are documented.",
  "Fixed assets, depreciation, payroll accounting and account-month budget controls are documented.",
  "Manufacturing supports serializable partial completion runs with cumulative BOM consumption, immutable per-run cost history and run-specific journals.",
  "Manufacturing latest-run reversal is idempotent, LIFO-controlled, stock-safe, journal-backed and preserves the original completion history.",
  "Manufacturing material replanning is idempotent, FEFO/FIFO deterministic, shortage-aware, stock-neutral and preserves immutable before/after allocation history.",
  "Physical stock count snapshots, approval, conflict detection, idempotent posting and batch-level reconciliation are documented.",
  "Landed-cost drafts, quantity/value/manual allocation, batch and product revaluation, accounting journals, export and idempotent posting are documented.",
  "BOM revisions, cycle-safe activation, FEFO/FIFO material planning, atomic manufacturing completion, weighted output costing, inventory journals and exports are documented."
);

const attendanceRegistrationResponses = {
  "200": { description: "Registration options" }, "201": { description: "Credential registered" },
  "400": { description: "Invalid password input or registration response" }, "401": { description: "Authentication required" },
  "402": { description: "Subscription unavailable" }, "403": { description: "Forbidden origin, account or password" },
  "404": { description: "Passkey feature disabled" }, "409": { description: "Expired, consumed or conflicting registration" },
  "429": { description: "Registration rate limit" }, "503": { description: "Passkey configuration unavailable" },
};
apiDocs.paths["/hrm/attendance/passkeys/register/options"] = { post: {
  summary: "Begin employee attendance passkey registration", tags: ["HRM"],
  description: "Authenticated active linked employee only. Requires the current account password and configured frontend Origin. Returns platform registration options with required user verification, a five-minute challenge, and challengeId. No attendance is recorded.",
  requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["password"], properties: { password: { type: "string", format: "password" } } } } } },
  responses: attendanceRegistrationResponses,
} };
apiDocs.paths["/hrm/attendance/passkeys/register/verify"] = { post: {
  summary: "Complete employee attendance passkey registration", tags: ["HRM"],
  description: "Verifies the WebAuthn registration against the stored challenge digest, exact origin and RP ID with user verification required. Consumes challenge and persists credential atomically. Does not issue a login token or record attendance.",
  requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["challengeId", "response"], properties: { challengeId: { type: "string" }, response: { type: "object", additionalProperties: true } } } } } },
  responses: attendanceRegistrationResponses,
} };
const attendancePunchResponses = {
  "200": { description: "Attendance authentication options or verified punch" }, "400": { description: "Invalid assertion, work date or attendance window" },
  "401": { description: "Authentication required" }, "402": { description: "Subscription unavailable" }, "403": { description: "Forbidden origin, account or credential" },
  "404": { description: "Passkey feature disabled" }, "409": { description: "Expired challenge, conflicting punch or missing passkey" },
  "429": { description: "Attendance challenge or request limit" }, "503": { description: "Passkey configuration unavailable" },
};
apiDocs.paths["/hrm/attendance/passkeys/punch/options"] = { post: {
  summary: "Begin employee attendance passkey verification", tags: ["HRM"],
  description: "Authenticated active linked employee only. Work date and purpose are bound to a one-use challenge. If workDate is omitted, the server resolves the current eligible date, prioritizing an open historical checkout. Server validates the current shift window and registered credentials.",
  requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["purpose"], properties: { purpose: { type: "string", enum: ["CHECK_IN", "CHECK_OUT"] }, workDate: { type: "string", format: "date" } } } } } },
  responses: attendancePunchResponses,
} };
apiDocs.paths["/hrm/attendance/passkeys/punch/verify"] = { post: {
  summary: "Verify passkey and record employee attendance", tags: ["HRM"],
  description: "Requires user verification and an active credential. Uses server timestamps and challenge-bound purpose and work date. Challenge, credential counter and attendance write commit atomically. Never trusts client employee ID or timestamps.",
  requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["challengeId", "response"], properties: { challengeId: { type: "string" }, response: { type: "object", additionalProperties: true } } } } } },
  responses: attendancePunchResponses,
} };
apiDocs.paths["/hrm/attendance/passkeys/self/status"] = { post: {
  summary: "Get own attendance status, work date and active passkeys", tags: ["HRM"],
  description: "Authenticated active linked employee only; requires configured frontend Origin. Read-only. Returns server time, eligible next action and work date, current or historical shift window, up to 30 own attendance records and safe active passkey metadata. Calendar context for the resolved work date is read-only: calendar is null if no date is resolved, otherwise workDate, holiday (boolean), leave (NONE, APPROVED_FULL_DAY or REVIEW_REQUIRED), reviewRequired and expectation (HOLIDAY, APPROVED_LEAVE, NO_CALENDAR_EXEMPTION or REVIEW_REQUIRED). Only active holidays and approved employee leave are considered. Fractional or inconsistent leave and ambiguous calendar records require review. Calendar context does not block actual punches, mark absence, change historical records or authorize payroll. Legacy recorded dates are not reinterpreted.",
  responses: attendancePunchResponses,
} };
apiDocs.paths["/hrm/attendance/passkeys/self/revoke"] = { post: {
  summary: "Revoke own attendance passkey", tags: ["HRM"],
  description: "Authenticated active linked employee only; requires current password and configured frontend Origin. Revokes only an owned active credential, atomically invalidates outstanding challenges for this identity, and preserves attendance history. This does not revoke the login session.",
  requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["passkeyId", "password"], properties: { passkeyId: { type: "string" }, password: { type: "string", format: "password" } } } } } },
  responses: { ...attendancePunchResponses, "404": { description: "Feature disabled or owned active passkey not found" } },
} };
apiDocs.paths["/hrm/payroll/{id}/attendance-preview"] = { get: {
  summary: "Preview recorded attendance and overtime candidates for an existing payroll month", tags: ["HRM"],
  description: "Requires hrm.payroll.view and hrm.attendance.view. Company and employee scoped to the stored payroll. Read-only repeatable-read snapshot of recorded attendance dates in the UTC month; legacy dates are not reassigned. Completed shift metrics are checked against original snapshots and punches; inconsistent records require review. Up to 128 records, otherwise 409; no partial totals. Missing days are not inferred as absence. Calendar exemptions, overtime approval, payable amounts and deductions are not calculated. Posted or non-pending payroll is flagged as locked; no financial writes.",
  parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 128 } }],
  responses: { "200": { description: "Read-only attendance and candidate totals with record states, known minutes and payroll lock flag" },
    "400": { description: "Invalid payroll ID" }, "401": { description: "Authentication required" },
    "403": { description: "Company context or permission required" }, "404": { description: "Payroll not found" },
    "409": { description: "Invalid payroll period, employee scope or excessive records requiring review" } },
} };
const overtimeDecisionResponses = { "200": { description: "Current decision or exact replay; time-only, not payable" }, "400": { description: "Invalid input" }, "401": { description: "Authentication required" }, "403": { description: "Permission, company or reviewer denied" }, "404": { description: "Attendance not found" }, "409": { description: "Final decision, invalid candidate or concurrent change" } };
const overtimeDecisionParams = [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 128 } }];
apiDocs.paths["/hrm/attendance/{id}/overtime-decision"] = {
  get: { summary: "Read attendance overtime decision", tags: ["HRM"], description: "Requires hrm.attendance.view and hrm.payroll.view. Tenant-scoped read of validated historical candidate and existing final decision, if any. No payable amount or financial changes.", parameters: overtimeDecisionParams, responses: overtimeDecisionResponses },
  post: { summary: "Record a final overtime time decision", tags: ["HRM"], description: "Requires hrm.attendance.view, hrm.payroll.view and hrm.overtime.decide. An active reviewer cannot decide their own attendance. Only valid completed positive candidates qualify. APPROVED minutes must be positive and no greater than the candidate; REJECTED requires zero. Reason is required. One final decision per attendance; exact same reviewer and payload replay returns the existing decision. Time-only, not payroll posting or salary modification; no correction endpoint in this stage.", parameters: overtimeDecisionParams,
    requestBody: { required: true, content: { "application/json": { schema: { type: "object", additionalProperties: false, required: ["decision", "approvedMinutes", "reason"], properties: { decision: { type: "string", enum: ["APPROVED", "REJECTED"] }, approvedMinutes: { type: "integer", minimum: 0, maximum: 720 }, reason: { type: "string", minLength: 1, maxLength: 500 } } } } } },
    responses: { ...overtimeDecisionResponses, "201": { description: "Final time-only decision created" } } },
};
apiDocs.paths["/hrm/payroll/{id}/overtime-summary"] = { get: {
  summary: "Read approved, rejected and pending overtime minutes for a payroll month", tags: ["HRM"],
  description: "Requires hrm.payroll.view and hrm.attendance.view. Uses the stored payroll employee/month, validated historical attendance and final decisions in one repeatable-read transaction. Partial approval leaves the remainder unapproved (included in rejectedMinutes). Pending decisions have null approvedMinutes. Review-required or conflicting decisions are never converted into financial amounts. Time-only, no automatic payment or deductions.",
  parameters: overtimeDecisionParams, responses: { ...overtimeDecisionResponses, "200": { description: "Read-only monthly decision totals; payable is false" }, "404": { description: "Payroll not found" } },
} };
for (const method of ["put", "delete"]) {
  apiDocs.paths["/hrm/payroll/{id}"][method].responses["409"] = { description: "Posted payroll, existing accounting references or concurrent mutation" };
}
apiDocs.paths["/hrm/payroll"].post.responses["409"] = { description: "Duplicate payroll or concurrent mutation" };
apiDocs.paths["/hrm/payroll"].post.responses["404"] = { description: "Employee not found in authenticated company" };
const overtimeApplicationPermissions = "Requires hrm.payroll.view, hrm.attendance.view and hrm.overtime.apply.";
const overtimeRateSchema = { type: "string", pattern: "^(0|[1-9][0-9]{0,9})([.][0-9]{1,2})?$", description: "Explicit authorized hourly rate in existing payroll currency; positive, at most 9999999.99; no default rate." };
const overtimeApplicationResponses = { ...overtimeDecisionResponses, "200": { description: "Current application, calculated quote or exact replay" }, "404": { description: "Payroll not found" }, "409": { description: "Locked payroll, stale quote, inconsistent totals, incomplete review or concurrent change" } };
const overtimeBody = (properties,required) => ({ required:true,content:{ "application/json":{ schema:{ type:"object",additionalProperties:false,properties,required } } } });
apiDocs.paths["/hrm/payroll/{id}/overtime-application"] = {
  get:{summary:"Read saved payroll overtime application",tags:["HRM"],description:"Requires hrm.payroll.view and hrm.attendance.view. Returns immutable monetary snapshot or null; no writes.",parameters:overtimeDecisionParams,responses:overtimeApplicationResponses},
  post:{summary:"Apply an explicitly confirmed overtime quote once",tags:["HRM"],description:overtimeApplicationPermissions+" Active non-self reviewer, ended month, all recorded attendance and candidates reviewed, unposted pending payroll. Server revalidates quote and adds approved overtime to existing allowances and net salary once. Base must exclude previously included overtime. No automatic payment or journal. Applied payroll is protected against edits and deletion; corrections are handled only through the audited overtime-correction workflow.",parameters:overtimeDecisionParams,requestBody:overtimeBody({hourlyRate:overtimeRateSchema,quoteToken:{type:"string",pattern:"^[a-f0-9]{64}$"},reason:{type:"string",minLength:1,maxLength:500},confirmBaseExcludesOvertime:{type:"boolean",enum:[true]}},["hourlyRate","quoteToken","reason","confirmBaseExcludesOvertime"]),responses:{...overtimeApplicationResponses,"201":{description:"Overtime applied to draft payroll"}}}
};
apiDocs.paths["/hrm/payroll/{id}/overtime-application/quote"] = {post:{summary:"Calculate a read-only overtime monetary quote",tags:["HRM"],description:overtimeApplicationPermissions+" No monetary writes. Computes approved minutes times explicit hourly rate divided by 60, rounded once to two decimals. Quote token binds stored financial base and monthly decisions; not a payment.",parameters:overtimeDecisionParams,requestBody:overtimeBody({hourlyRate:overtimeRateSchema},["hourlyRate"]),responses:overtimeApplicationResponses}};
const overtimeCorrectionPermissions = "Requires hrm.payroll.view, hrm.attendance.view and the exact correction action grant. The requester, reviewer and employee must be distinct where applicable; reviewer must be active and tenant-scoped.";
const overtimeCorrectionResponses = { "200": { description: "Correction history or saved correction state" }, "201": { description: "Correction request created" }, "400": { description: "Invalid corrected minutes, rate or reason" }, "403": { description: "Missing permission, inactive reviewer or self-review" }, "404": { description: "Payroll or correction not found" }, "409": { description: "Open correction, stale state, no later unposted payroll or concurrent change" } };
const correctionIdParams = [{ in: "path", name: "correctionId", required: true, schema: { type: "string", minLength: 1, maxLength: 128 } }];
apiDocs.paths["/hrm/payroll/{id}/overtime-corrections"] = {
  get: { summary: "Read immutable overtime correction history", tags: ["HRM"], description: "Requires hrm.payroll.view and hrm.attendance.view. Returns source and received correction history plus the next eligible payroll; never exposes internal quote tokens or before/after database snapshots.", parameters: overtimeDecisionParams, responses: overtimeCorrectionResponses },
  post: { summary: "Request an audited overtime correction", tags: ["HRM"], description: "Requires hrm.overtime.correction.request. " + overtimeCorrectionPermissions + " Requires a saved overtime application. Records corrected approved minutes, corrected hourly rate and mandatory reason. Does not edit the source payroll or attendance decision. A second active request for the same source payroll is blocked.", parameters: overtimeDecisionParams, requestBody: overtimeBody({ correctedApprovedMinutes: { type: "integer", minimum: 0, maximum: 92160 }, correctedHourlyRate: overtimeRateSchema, reason: { type: "string", minLength: 1, maxLength: 500 } }, ["correctedApprovedMinutes", "correctedHourlyRate", "reason"]), responses: overtimeCorrectionResponses }
};
apiDocs.paths["/hrm/payroll/overtime-corrections/{correctionId}/review"] = {
  post: { summary: "Approve or reject an overtime correction request", tags: ["HRM"], description: "Requires hrm.overtime.correction.review. " + overtimeCorrectionPermissions + " Requester cannot approve their own request. Decision and reason are immutable audit events.", parameters: correctionIdParams, requestBody: overtimeBody({ decision: { type: "string", enum: ["APPROVE", "REJECT"] }, reason: { type: "string", minLength: 1, maxLength: 500 } }, ["decision", "reason"]), responses: overtimeCorrectionResponses }
};
apiDocs.paths["/hrm/payroll/overtime-corrections/{correctionId}/apply"] = {
  post: { summary: "Apply an approved correction to the next unposted payroll", tags: ["HRM"], description: "Requires hrm.overtime.correction.apply. " + overtimeCorrectionPermissions + " The approving reviewer applies the immutable signed adjustment to the earliest later unposted payroll for the same employee that can safely absorb the signed adjustment. Positive adjustments increase allowances and net salary; negative adjustments reduce the overtime allowance and net salary without changing statutory deductions. If no eligible payroll exists, the approved correction remains waiting. Original payroll and accounting journals are never overwritten.", parameters: correctionIdParams, responses: overtimeCorrectionResponses }
};
for (const method of ["put", "delete"]) apiDocs.paths["/hrm/payroll/{id}"][method].responses["409"] = { description: "Posted payroll, existing accounting references, applied overtime, applied overtime correction or concurrent mutation" };
// Step 13D1: individual reference-resource permissions, not broad HRM CRUD.
for (const resource of ["departments", "designations", "shifts", "holidays"]) {
  for (const [method, action, suffix] of [["get", "view", ""], ["post", "create", ""], ["put", "update", "/{id}"], ["delete", "delete", "/{id}"]]) {
    const operation = apiDocs.paths[`/hrm/${resource}${suffix}`][method];
    operation.description = `Requires hrm.${resource}.${action}. ${operation.description || ""}`.trim();
  }
}
// Step 13D2A: granular employee CRUD and minimal employee-form lookup.
for (const [method, action, suffix] of [["get", "view", ""], ["post", "create", ""], ["put", "update", "/{id}"], ["delete", "delete", "/{id}"]]) {
  const operation = apiDocs.paths[`/hrm/employees${suffix}`][method];
  operation.description = `Requires hrm.employees.${action}. ${operation.description || ""}`.trim();
}
for (const [method, suffix] of [["post", ""], ["put", "/{id}"]]) {
  apiDocs.paths[`/hrm/employees${suffix}`][method].description += " Without hrm.employees.view, the successful mutation returns only the employee ID. Department and designation assignments must belong to the same company.";
}
apiDocs.paths["/hrm/employees/options"] = { get: {
  summary: "Get employee form reference choices", tags: ["HRM"],
  description: "Requires any of hrm.employees.view, hrm.employees.create or hrm.employees.update. Tenant-scoped department, designation and shift choices only; no employee records or reference mutations.",
  responses: { "200": { description: "Employee form choices" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
} };
apiDocs.paths["/hrm/options"].get.description = "Requires hrm.view. Employee choices are limited to id, fullName and employeeNo unless hrm.employees.view is also granted.";
for (const [method, suffix] of [["get", ""], ["post", ""], ["put", "/{id}"]]) {
  const operation = apiDocs.paths[`/hrm/attendance${suffix}`][method];
  operation.description = `${operation.description || ""} Embedded employee details are limited to attendance display fields without hrm.employees.view.`.trim();
}
// Step 13D2B1: attendance read access, independent of write and generic HRM rights.
apiDocs.paths["/hrm/attendance"].get.description = "Requires hrm.attendance.view. " + apiDocs.paths["/hrm/attendance"].get.description;
apiDocs.paths["/hrm/attendance/options"] = { get: {
  summary: "Get attendance employee choices", tags: ["HRM"],
  description: "Requires hrm.attendance.view. Only company-scoped employee id, fullName and employeeNo; no salary or personal contact data.",
  responses: { "200": { description: "Attendance employee choices" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
} };
// Step 13D2B2: ordinary mutations are independent of overtime review.
for (const [method, action, suffix] of [["post", "create", ""], ["put", "update", "/{id}"], ["delete", "delete", "/{id}"]]) {
  const operation = apiDocs.paths[`/hrm/attendance${suffix}`][method];
  operation.description = `Requires hrm.attendance.${action}. ${operation.description || ""}`.trim();
  if (method !== "delete") operation.description += " Without hrm.attendance.view, successful mutations return only the attendance ID.";
  if (method === "post") operation.description += " Manual POST may update an existing record only with hrm.attendance.update; create-only duplicate requests return 409. SHIFT creation remains insert-only.";
}
// Step 13D2C: granular leave CRUD; existing status workflow is unchanged.
for (const [method, action, suffix] of [["get", "view", ""], ["post", "create", ""], ["put", "update", "/{id}"], ["delete", "delete", "/{id}"]]) {
  const operation = apiDocs.paths[`/hrm/leaves${suffix}`][method];
  operation.description = `Requires hrm.leaves.${action}. ${operation.description || ""}`.trim();
  if (method === "post" || method === "put") operation.description += " Employee references must belong to the authenticated company. Without hrm.leaves.view, only the leave ID is returned.";
}
apiDocs.paths["/hrm/leaves/options"] = { get: {
  summary: "Get leave employee choices", tags: ["HRM"],
  description: "Requires one of hrm.leaves.view, hrm.leaves.create, hrm.leaves.update. Only company-scoped employee id, fullName and employeeNo.",
  responses: { "200": { description: "Leave employee choices" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
} };
// Step 13D2D: payroll CRUD is independent of existing overtime and accounting rights.
for (const [method, action, suffix] of [["get", "view", ""], ["post", "create", ""], ["put", "update", "/{id}"], ["delete", "delete", "/{id}"]]) {
  const operation = apiDocs.paths[`/hrm/payroll${suffix}`][method];
  operation.description = `Requires hrm.payroll.${action}. ${operation.description || ""}`.trim();
  if (method === "post" || method === "put") operation.description += " Without hrm.payroll.view, only the payroll ID is returned.";
}
apiDocs.paths["/hrm/payroll/options"] = { get: {
  summary: "Get payroll employee choices", tags: ["HRM"],
  description: "Requires one of hrm.payroll.view, hrm.payroll.create, hrm.payroll.update. Only company-scoped employee id, fullName and employeeNo.",
  responses: { "200": { description: "Payroll employee choices" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
} };
// Step 13E3: separate purchase orders, returns and reconciliation permissions.
for (const resource of ["orders", "returns"]) {
  for (const [method, action, suffix] of [["get", "view", ""], ["post", "create", ""], ["put", "update", "/{id}"], ["delete", "delete", "/{id}"]]) {
    const operation = apiDocs.paths[`/purchases/${resource}${suffix}`][method];
    operation.description = `Requires purchases.${resource}.${action}. ${operation.description || ""}`.trim();
    if (method === "post" || method === "put") operation.description += " Without the matching view grant, successful writes return only the record ID.";
  }
  apiDocs.paths[`/purchases/${resource}/options`] = { get: {
    summary: `Get purchase ${resource} form choices`, tags: ["Purchases"],
    description: `Requires purchases.${resource}.view. Company-scoped choices only; return mutation choices require create, update or complete rights.`,
    responses: { "200": { description: "Scoped options" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
  } };
}
apiDocs.paths["/purchases/returns/{id}/complete"].post.description = `Requires purchases.returns.complete. ${apiDocs.paths["/purchases/returns/{id}/complete"].post.description || ""}`.trim();
// Step 13E5A1: stock page reference choices with existing grants.
for (const [resource, grants] of [["manage", "stock.manage.view"], ["batches", "stock.batches.view and either stock.batches.create or stock.batches.update"]]) {
  apiDocs.paths[`/stock/${resource}/options`] = { get: {
    tags: ["Stock"], summary: `Get ${resource} reference choices`,
    description: `Requires ${grants}. Company-scoped, minimal fields for the existing stock page.`,
    responses: { "200": { description: "Scoped options" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
  } };
}
// Step 13E7A: independent expense and income permissions and minimal choices.
for (const resource of ["expenses", "income"]) {
  const path = `/finance/${resource}`;
  apiDocs.paths[path].get.parameters.push({ name: "export", in: "query", schema: { type: "string", enum: ["0", "1"] }, description: "Export requests require the matching explicit export permission in addition to view." });
  apiDocs.paths[`${path}/options`] = { get: {
    tags: ["Finance & Accounts"], summary: `Get ${resource} form choices`,
    description: "Company-scoped category IDs, names and payment methods only; no bank-account data.",
    responses: { "200": { description: "Scoped options" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
  } };
}
// Step 13E7B: independent bank and transfer authorization.
for (const resource of ["bank-accounts", "money-transfer"]) {
  apiDocs.paths[`/finance/${resource}`].get.parameters.push({ name: "export", in: "query", schema: { type: "string", enum: ["0", "1"] }, description: "Export requires the matching explicit export permission in addition to view." });
}
apiDocs.paths["/finance/money-transfer/options"] = { get: {
  tags: ["Finance & Accounts"], summary: "Get money transfer account choices",
  description: "Company-scoped account IDs, account names and bank names only. Includes inactive accounts for existing drafts; completed transfers still require active accounts.",
  responses: { "200": { description: "Scoped options" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
} };
apiDocs.paths["/finance/bank-reconciliations/options"] = { get: {
  tags: ["Finance & Accounts"], summary: "Get reconciliation account choices",
  description: "Company-scoped account IDs, account names and bank names; preserves the existing reconciliation lookup without bank management access.",
  responses: { "200": { description: "Scoped options" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
} };
apiDocs.paths["/delete-account-requests/options"] = { get: { summary: "Get eligible deletion-request targets", tags: ["Delete Account Requests"], description: "Requires users.deletion-requests.create. Returns only ID, display name and email for scoped targets the actor is authorized to manage; excludes self and protected accounts.", responses: { "200": { description: "User choices" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } } } };
apiDocs.paths["/finance/bank-reconciliations/{id}/lines/{lineId}/options"] = {
  get: { summary: "Get eligible book transactions for an unmatched draft statement line", description: "Requires reconciliation view and match. Returns limited choices for the same company, bank, period and exact amount.", tags: ["Finance & Accounts"], parameters: [financeIdParameter, { in: "path", name: "lineId", required: true, schema: { type: "string" } }], responses: financeOperationResponses },
};
// Step 13E6B1: generated route-level access metadata (no runtime source scanning).
apiDocs.paths["/promo/discounts/options"] = { get: {
  tags: ["Promo"], summary: "Get discount target choices",
  description: "Tenant-scoped active category and product IDs and names, at most 100 of each. Requires discount create or update access.",
  responses: { "200": { description: "Scoped options", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccessResponse" } } } }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
} };
// Document the existing success status and new controlled failures accurately.
apiDocs.paths["/topbar/messages"].get.description = "Requires messages.view. Lists only messages where the current actor is a participant in the current scope.";
apiDocs.paths["/topbar/messages"].post.description = "Requires messages.view and the appropriate send-self or send-others grant. Recipients must be active and eligible in current scope.";
apiDocs.paths["/topbar/messages/{id}"].delete.description = "Requires messages.view and messages.delete. Existing bilateral message deletion semantics: deletes the record for both participants.";
apiDocs.paths["/topbar/messages/{id}/read"].put.description = "Requires messages.view and messages.read, recipient ownership and scope.";
apiDocs.paths["/topbar/message-recipients"].get.description = "Requires messages.view and messages.send-others. Returns only active eligible same-scope recipients.";
for (const [route, method, description] of [
  ["/currency/preference", "put", "Updates the company-wide currency selection; requires settings.financial.update. Personal display selection does not write the company setting."],
  ["/profile", "put", "Updates own profile and avatar; requires explicit profile.update. Own password changes remain self-service."],
  ["/hrm/attendance/passkeys/register/options", "post", "Requires attendanceSelf.register plus existing linked employee, password, challenge and origin policy."],
  ["/hrm/attendance/passkeys/register/verify", "post", "Requires attendanceSelf.register plus existing challenge and credential verification."],
  ["/hrm/attendance/passkeys/punch/options", "post", "Requires attendanceSelf.punch plus existing employee, shift and challenge policy."],
  ["/hrm/attendance/passkeys/punch/verify", "post", "Requires attendanceSelf.punch plus existing challenge and credential verification."],
]) {
  const operation = apiDocs.paths[route][method];
  operation.description += " " + description;
  operation.responses["403"] ||= { description: "Permission or scope denied" };
}
for (const [route, method] of [["/topbar/messages", "get"], ["/topbar/messages", "post"], ["/topbar/message-recipients", "get"], ["/topbar/messages/{id}", "delete"], ["/topbar/messages/{id}/read", "put"]]) {
  apiDocs.paths[route][method].responses["403"] ||= { description: "Permission or scope denied" };
}
const messageCreateResponses = apiDocs.paths["/topbar/messages"].post.responses;
messageCreateResponses["201"] = messageCreateResponses["200"];
delete messageCreateResponses["200"];
messageCreateResponses["404"] = { description: "Explicit recipient does not exist in the current scope" };
for (const [route, method] of [["/topbar/notifications/{id}", "delete"], ["/topbar/notifications/{id}/read", "put"]]) {
  apiDocs.paths[route][method].responses["404"] = { description: "No eligible notification in the current scope" };
}
apiDocs.paths["/finance/budget-variance"].get.responses = { ...accountingResponses, "400": { description: "An explicit budgetId is required" }, "404": { description: "Budget not found in the current company" } };
const notificationPaths = apiDocs.paths["/topbar/notifications"];
notificationPaths.get.description = "Returns only current-scope personal/shared notices passing master, category, business grants and subscription entitlements; counts and pagination are filtered first. Master OFF returns only own server-generated account-security notices. Legacy review restricted to protected owner/platform.";
notificationPaths.post.description = "Requires master, category and matching business grants plus send-self or send-others for the actual target. Active same-company recipient must also have category access. Legacy/account-security cannot be manually created. Links limited to the category allowlist.";
notificationPaths.post.responses["201"] = notificationPaths.post.responses["200"];
delete notificationPaths.post.responses["200"];
notificationPaths.post.responses["400"] = {description:"Invalid category, title or target"};
notificationPaths.post.responses["404"] = {description:"No eligible recipient"};
apiDocs.paths["/topbar/notifications/{id}"].delete.description = "Requires master and delete (personal) or dismiss (shared) grant, plus eligible category and current scope. Shared record remains unchanged; account-security notices cannot be mutated.";
apiDocs.paths["/topbar/notifications/{id}/read"].put.description = "Requires master and read grant plus visible personal category; shared/account-security notices remain read-only.";
apiDocs.paths["/topbar/notifications/read-all"].put.description = "Requires master and read-all grant; updates visible personal optional records only.";
apiDocs.components.schemas.NotificationPayload = {type:"object",required:["title"],properties:{title:{type:"string"},message:{type:"string"},type:{type:"string",default:"INFO"},category:{type:"string",enum:Object.keys(require("../modules/topbar/notification-categories.json")),default:"general"},userId:{type:"string",description:"Omit for self; active same-company recipient must be eligible"},link:{type:"string",nullable:true,description:"Allowed internal path for the selected category, or null"}}};
const routeAccess = require("./route-access.generated.json");
const { PERMISSION_CATALOG } = require("../modules/role/permission-catalog");
const documentedMethods = new Set(["get", "post", "put", "patch", "delete"]);
let operationCount = 0;
let matchedAccessCount = 0;
for (const [routePath, pathItem] of Object.entries(apiDocs.paths)) {
  for (const [method, operation] of Object.entries(pathItem)) {
    if (!documentedMethods.has(method)) continue;
    operationCount += 1;
    const access = routeAccess[`${method.toUpperCase()} ${routePath}`];
    // Synchronization checks fail in CI; stale documentation must not block API startup.
    if (!access) continue;
    matchedAccessCount += 1;
    operation["x-route-access"] = access;
    if (access.authentication === "jwt") {
      // All authenticated routes accept the globally documented cookie OR bearer JWT.
      delete operation.security;
      operation.responses = {
        ...operation.responses,
        "401": operation.responses?.["401"] || { description: "Missing, invalid or revoked authentication" },
        "403": operation.responses?.["403"] || { description: "Forbidden by authorization or access policy" },
      };
    } else operation.security = [];
    if (routePath.startsWith("/promo/")) operation.description = [operation.description, "A tenant company is required."].filter(Boolean).join(" ");
    if (routePath.startsWith("/reports/")) operation.description = [operation.description, "A tenant company is required; platform analytics uses the separate super-admin API."].filter(Boolean).join(" ");
    const gates = [access.allOf.length ? access.allOf.join(" AND ") : "", ...access.anyOf.map(group => `(${group.join(" OR ")})`)].filter(Boolean);
    const authText = access.authentication === "jwt" ? "Cookie or bearer JWT" : access.authentication === "scanner-session-token" ? "Scanner session token in request body (not JWT)" : "No JWT required";
    const conditional = access.conditional.map(group => `${group.when}: ${group.allOf.join(" AND ")}`);
    const routeNote = [`Authentication: ${authText}.`, `Route permission gates: ${gates.join(" AND ") || "none declared"}.`, ...conditional.map(value => `Conditional gate: ${value}.`)].join(" ");
    operation.description = [operation.description, routeNote].filter(Boolean).join("\n\n");
  }
}
Object.assign(apiDocs["x-documentation-audit"], {
  auditedAt: "2026-12-08",
  routeOperations: operationCount,
  routePaths: Object.keys(apiDocs.paths).length,
  tags: apiDocs.tags.length,
  catalogPermissions: PERMISSION_CATALOG.length,
  routeAccessComplete: matchedAccessCount === operationCount && matchedAccessCount === Object.keys(routeAccess).length,
});
apiDocs["x-documentation-audit"].notes.push("Route-level JWT and permission gates are synchronized with mounted Express routers; controller, tenant, entitlement, state and request-specific restrictions still apply.");
module.exports = apiDocs;
