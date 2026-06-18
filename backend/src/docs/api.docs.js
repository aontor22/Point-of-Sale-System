// Static OpenAPI route documentation for Zensoft POS Backend API.
// This file exports docs directly so Railway production does not depend on swagger-jsdoc file scanning.

module.exports = {
  "tags": [
    {
      "name": "Health",
      "description": "API health check"
    },
    {
      "name": "Auth",
      "description": "Authentication APIs"
    },
    {
      "name": "Stores",
      "description": "Store management APIs"
    },
    {
      "name": "Warehouses",
      "description": "Warehouse management APIs"
    },
    {
      "name": "Categories",
      "description": "Category management APIs"
    },
    {
      "name": "Sub Categories",
      "description": "Sub category management APIs"
    },
    {
      "name": "Brands",
      "description": "Brand management APIs"
    },
    {
      "name": "Units",
      "description": "Unit management APIs"
    },
    {
      "name": "Warranties",
      "description": "Warranty management APIs"
    },
    {
      "name": "Products",
      "description": "Product management APIs"
    },
    {
      "name": "Customers",
      "description": "Customer management APIs"
    },
    {
      "name": "Suppliers",
      "description": "Supplier management APIs"
    },
    {
      "name": "Billers",
      "description": "Biller management APIs"
    },
    {
      "name": "Sales",
      "description": "Sales management APIs"
    },
    {
      "name": "Purchases",
      "description": "Purchase management APIs"
    },
    {
      "name": "POS",
      "description": "Point of sale APIs"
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
      "name": "Reports",
      "description": "Reporting APIs"
    }
  ],
  "components": {
    "schemas": {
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
      "GenericPayload": {
        "type": "object",
        "additionalProperties": true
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
            "type": "string",
            "example": "https://example.com/image.png"
          },
          "status": {
            "type": "boolean",
            "example": true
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
            "type": "string",
            "example": "https://example.com/apple.png"
          },
          "status": {
            "type": "boolean",
            "example": true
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
            "type": "string",
            "example": "https://example.com/product.png"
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
            "type": "string",
            "example": "https://example.com/supplier.png"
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
            "type": "string",
            "example": "https://example.com/biller.png"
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
            "type": "number",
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
      "PurchaseReturnPayload": {
        "type": "object",
        "properties": {
          "returnNo": {
            "type": "string",
            "example": "PR-001"
          },
          "purchaseOrderNo": {
            "type": "string",
            "example": "PO-001"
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
            "example": "2026-01-10"
          },
          "quantity": {
            "type": "number",
            "example": 1
          },
          "refundAmount": {
            "type": "number",
            "example": 100
          },
          "reason": {
            "type": "string",
            "example": "Damaged item"
          },
          "status": {
            "type": "string",
            "example": "PENDING"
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
          "discount": {
            "type": "number",
            "example": 0
          },
          "tax": {
            "type": "number",
            "example": 0
          },
          "shipping": {
            "type": "number",
            "example": 0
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
                "price": {
                  "type": "number",
                  "example": 500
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
      "StockAdjustmentPayload": {
        "type": "object",
        "required": [
          "productId",
          "quantity"
        ],
        "properties": {
          "productId": {
            "type": "string",
            "example": "product-id"
          },
          "quantity": {
            "type": "number",
            "example": 10
          },
          "type": {
            "type": "string",
            "enum": [
              "increase",
              "decrease"
            ],
            "example": "increase"
          },
          "reason": {
            "type": "string",
            "example": "Manual correction"
          },
          "warehouseId": {
            "type": "string",
            "example": "warehouse-id"
          },
          "storeId": {
            "type": "string",
            "example": "store-id"
          }
        }
      },
      "StockTransferPayload": {
        "type": "object",
        "required": [
          "productId",
          "toWarehouseId",
          "quantity"
        ],
        "properties": {
          "productId": {
            "type": "string",
            "example": "product-id"
          },
          "toWarehouseId": {
            "type": "string",
            "example": "warehouse-id"
          },
          "quantity": {
            "type": "number",
            "example": 5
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
      }
    }
  },
  "paths": {
    "/health": {
      "get": {
        "summary": "API health check",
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
        "security": []
      }
    },
    "/protected-test": {
      "get": {
        "summary": "Test protected route",
        "tags": [
          "Auth"
        ],
        "responses": {
          "200": {
            "description": "Test protected route successful",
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
    "/permission-test": {
      "get": {
        "summary": "Test permission route",
        "tags": [
          "Auth"
        ],
        "responses": {
          "200": {
            "description": "Test permission route successful",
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
        "summary": "Login user",
        "tags": [
          "Auth"
        ],
        "responses": {
          "200": {
            "description": "Login user successful",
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
    "/auth/me": {
      "get": {
        "summary": "Get logged-in user profile",
        "tags": [
          "Auth"
        ],
        "responses": {
          "200": {
            "description": "Get logged-in user profile successful",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/WarehousePayload"
              }
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SubCategoryPayload"
              }
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BrandPayload"
              }
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
    "/products/barcode-qr/options": {
      "get": {
        "summary": "Get barcode and QR print options",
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
            "description": "Forbidden"
          }
        }
      }
    },
    "/products/barcode-qr/products": {
      "get": {
        "summary": "Search products for barcode and QR print",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
        }
      }
    },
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
    "/sales/{id}/status": {
      "patch": {
        "summary": "Update sale status",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
        "summary": "Get purchase orders",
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
        "summary": "Create purchase order",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
        "summary": "Update purchase order",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
        "summary": "Get purchase returns",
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
        "summary": "Create purchase return",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
        },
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
      }
    },
    "/purchases/returns/{id}": {
      "put": {
        "summary": "Update purchase return",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
        "summary": "Delete purchase return",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
    "/purchases": {
      "get": {
        "summary": "Get /purchases",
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
        "summary": "Post /purchases",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
        "summary": "Put /purchases/:id",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
        "summary": "Delete /purchases/:id",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
    "/pos/orders": {
      "post": {
        "summary": "Create POS order",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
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
    "/stock/manage": {
      "get": {
        "summary": "Get manage stock list",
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
      }
    },
    "/stock/adjustments": {
      "get": {
        "summary": "Get stock adjustments",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Get stock adjustments successful",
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
        "summary": "Create stock adjustment",
        "tags": [
          "Stock"
        ],
        "responses": {
          "201": {
            "description": "Create stock adjustment successful",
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
          "400": {
            "description": "Bad request",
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
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/StockAdjustmentPayload"
              }
            }
          }
        }
      }
    },
    "/stock/adjustments/{id}": {
      "put": {
        "summary": "Update stock adjustment",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Update stock adjustment successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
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
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
                "$ref": "#/components/schemas/StockAdjustmentPayload"
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete stock adjustment",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Delete stock adjustment successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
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
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
    "/stock/transfers": {
      "get": {
        "summary": "Get stock transfers",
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
        "summary": "Create stock transfer",
        "tags": [
          "Stock"
        ],
        "responses": {
          "201": {
            "description": "Create stock transfer successful",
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
          "400": {
            "description": "Bad request",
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
        "summary": "Update stock transfer",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Update stock transfer successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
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
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
        "summary": "Delete stock transfer",
        "tags": [
          "Stock"
        ],
        "responses": {
          "200": {
            "description": "Delete stock transfer successful",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/ApiSuccessResponse"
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
          },
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
    "/stock/valuation": {
      "get": {
        "summary": "Get stock valuation",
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
      }
    },
    "/stock-alert-settings": {
      "get": {
        "summary": "Get stock alert settings",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
    "/reports/options": {
      "get": {
        "summary": "Get report options",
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CustomerPayload"
              }
            }
          }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/SupplierPayload"
              }
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          }
        },
        "requestBody": {
          "required": false,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/BillerPayload"
              }
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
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
            }
          }
        }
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
          "401": {
            "description": "Unauthorized"
          },
          "403": {
            "description": "Forbidden"
          },
          "400": {
            "description": "Delete blocked because related data exists"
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
  }
};
