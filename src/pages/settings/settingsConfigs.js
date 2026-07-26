export const SETTINGS_SECTIONS = [
  {
    key: "general",
    title: "General Settings",
    description: "Control company profile, localization, billing and notification defaults.",
    pages: [
      {
        key: "company-profile",
        title: "Company Profile",
        description: "Basic business details shown across invoices, receipts and reports.",
        groups: [
          {
            title: "Business Information",
            fields: [
              { key: "companyName", label: "Company Name", type: "text", defaultValue: "Zensoft Lab" },
              { key: "businessEmail", label: "Business Email", type: "email", defaultValue: "admin@zensoftlab.com" },
              { key: "businessPhone", label: "Business Phone", type: "text", defaultValue: "+8801000000000" },
              { key: "businessAddress", label: "Business Address", type: "textarea", defaultValue: "Dhaka, Bangladesh" },
            ],
          },
          {
            title: "Branding",
            fields: [
              { key: "primaryColor", label: "Primary Color", type: "color", defaultValue: "#2563eb" },
              { key: "invoiceFooter", label: "Invoice Footer Text", type: "textarea", defaultValue: "Thank you for your business." },
            ],
          },
        ],
      },
      {
        key: "localization",
        title: "Localization",
        description: "Set regional format, timezone, currency display and language.",
        groups: [
          {
            title: "Region",
            fields: [
              { key: "timezone", label: "Timezone", type: "select", defaultValue: "Asia/Dhaka", options: ["Asia/Dhaka", "UTC", "Asia/Kolkata", "Asia/Dubai"] },
              { key: "dateFormat", label: "Date Format", type: "select", defaultValue: "MM/DD/YYYY", options: ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"] },
              { key: "timeFormat", label: "Time Format", type: "select", defaultValue: "12 Hour", options: ["12 Hour", "24 Hour"] },
              { key: "language", label: "Language", type: "select", defaultValue: "English (BD)", options: ["English (BD)", "English (US)", "English (UK)", "French (EU)", "Hindi (IN)", "Arabic (AE)", "Russian (RU)"] },
            ],
          },
        ],
      },
      {
        key: "business-hours",
        title: "Business Hours",
        description: "Manage default opening and closing time for the store.",
        groups: [
          {
            title: "Working Time",
            fields: [
              { key: "openingTime", label: "Opening Time", type: "time", defaultValue: "09:00" },
              { key: "closingTime", label: "Closing Time", type: "time", defaultValue: "21:00" },
              { key: "weeklyHoliday", label: "Weekly Holiday", type: "select", defaultValue: "Friday", options: ["None", "Friday", "Saturday", "Sunday"] },
              { key: "allowAfterHoursSale", label: "Allow After Hours Sale", type: "switch", defaultValue: false },
            ],
          },
        ],
      },
      {
        key: "invoice-receipt",
        title: "Invoice & Receipt",
        description: "Configure invoice prefix, receipt notes and print defaults.",
        groups: [
          {
            title: "Invoice Setup",
            fields: [
              { key: "invoicePrefix", label: "Invoice Prefix", type: "text", defaultValue: "INV" },
              { key: "receiptPrefix", label: "Receipt Prefix", type: "text", defaultValue: "RCPT" },
              { key: "showTaxOnInvoice", label: "Show Tax On Invoice", type: "switch", defaultValue: true },
              { key: "receiptNote", label: "Receipt Note", type: "textarea", defaultValue: "Goods once sold will not be returned without receipt." },
            ],
          },
        ],
      },
      {
        key: "notifications",
        title: "Notifications",
        description: "Set default alert channels for important store activities.",
        groups: [
          {
            title: "Alert Preferences",
            fields: [
              { key: "lowStockAlert", label: "Low Stock Alert", type: "switch", defaultValue: true },
              { key: "saleAlert", label: "Sale Alert", type: "switch", defaultValue: true },
              { key: "purchaseAlert", label: "Purchase Alert", type: "switch", defaultValue: true },
              { key: "adminAlertEmail", label: "Admin Alert Email", type: "email", defaultValue: "admin@zensoftlab.com" },
            ],
          },
        ],
      },
    ],
  },
  {
    key: "website",
    title: "Website Settings",
    description: "Manage website SEO, theme, social links and footer content.",
    pages: [
      {
        key: "seo",
        title: "SEO Settings",
        description: "Default metadata used for the public website pages.",
        groups: [{ title: "SEO", fields: [
          { key: "metaTitle", label: "Meta Title", type: "text", defaultValue: "Zensoft POS" },
          { key: "metaDescription", label: "Meta Description", type: "textarea", defaultValue: "Smart POS and inventory management system." },
          { key: "metaKeywords", label: "Meta Keywords", type: "textarea", defaultValue: "POS, inventory, sales, purchase" },
          { key: "allowIndexing", label: "Allow Search Engine Indexing", type: "switch", defaultValue: true },
        ] }],
      },
      {
        key: "theme",
        title: "Website Theme",
        description: "Customize website color and basic display preference.",
        groups: [{ title: "Theme", fields: [
          { key: "websitePrimaryColor", label: "Primary Color", type: "color", defaultValue: "#2563eb" },
          { key: "websiteAccentColor", label: "Accent Color", type: "color", defaultValue: "#f97316" },
          { key: "homepageLayout", label: "Homepage Layout", type: "select", defaultValue: "Modern", options: ["Modern", "Classic", "Minimal"] },
          { key: "darkHeader", label: "Dark Header", type: "switch", defaultValue: false },
        ] }],
      },
      {
        key: "homepage",
        title: "Homepage Content",
        description: "Manage hero headline, CTA and short website intro.",
        groups: [{ title: "Hero", fields: [
          { key: "heroTitle", label: "Hero Title", type: "text", defaultValue: "Manage your business smarter" },
          { key: "heroSubtitle", label: "Hero Subtitle", type: "textarea", defaultValue: "A complete POS, inventory and finance solution." },
          { key: "primaryButtonText", label: "Primary Button Text", type: "text", defaultValue: "Get Started" },
          { key: "showDemoButton", label: "Show Demo Button", type: "switch", defaultValue: true },
        ] }],
      },
      {
        key: "social-links",
        title: "Social Links",
        description: "Add public social profile links for the website footer.",
        groups: [{ title: "Profiles", fields: [
          { key: "facebook", label: "Facebook URL", type: "url", defaultValue: "" },
          { key: "linkedin", label: "LinkedIn URL", type: "url", defaultValue: "" },
          { key: "youtube", label: "YouTube URL", type: "url", defaultValue: "" },
          { key: "whatsapp", label: "WhatsApp Number", type: "text", defaultValue: "" },
        ] }],
      },
      {
        key: "footer",
        title: "Footer Settings",
        description: "Footer copyright and contact content.",
        groups: [{ title: "Footer", fields: [
          { key: "footerText", label: "Footer Text", type: "textarea", defaultValue: "2014-2025 © ZensoftPOS. All Rights Reserved" },
          { key: "footerEmail", label: "Footer Email", type: "email", defaultValue: "support@zensoftlab.com" },
          { key: "footerPhone", label: "Footer Phone", type: "text", defaultValue: "+8801000000000" },
          { key: "showPoweredBy", label: "Show Powered By", type: "switch", defaultValue: true },
        ] }],
      },
    ],
  },
  {
    key: "app",
    title: "App Settings",
    description: "Configure application behavior, POS mode and mobile preferences.",
    pages: [
      { key: "basic", title: "App Basic", description: "Basic app information and access behavior.", groups: [{ title: "Application", fields: [
        { key: "appName", label: "App Name", type: "text", defaultValue: "Zensoft POS" },
        { key: "defaultLanding", label: "Default Landing Page", type: "select", defaultValue: "Dashboard", options: ["Dashboard", "POS", "Products", "Reports"] },
        { key: "sessionTimeout", label: "Session Timeout (minutes)", type: "number", defaultValue: 60 },
        { key: "autoRefreshDashboard", label: "Auto Refresh Dashboard", type: "switch", defaultValue: true },
      ] }] },
      { key: "appearance", title: "App Appearance", description: "Set dashboard style and UI mode defaults.", groups: [{ title: "Appearance", fields: [
        { key: "defaultTheme", label: "Default Theme", type: "select", defaultValue: "Light", options: ["Light", "Dark", "System"] },
        { key: "sidebarMode", label: "Sidebar Mode", type: "select", defaultValue: "Expanded", options: ["Expanded", "Collapsed"] },
        { key: "compactTable", label: "Compact Table", type: "switch", defaultValue: false },
        { key: "showAnimations", label: "Show Animations", type: "switch", defaultValue: true },
      ] }] },
      { key: "push-notifications", title: "Push Notifications", description: "Control in-app and push notification types.", groups: [{ title: "Push", fields: [
        { key: "enablePush", label: "Enable Push Notifications", type: "switch", defaultValue: true },
        { key: "notifyNewOrder", label: "Notify New Orders", type: "switch", defaultValue: true },
        { key: "notifyPayments", label: "Notify Payments", type: "switch", defaultValue: true },
        { key: "notifyStock", label: "Notify Stock Alerts", type: "switch", defaultValue: true },
      ] }] },
      { key: "pos-settings", title: "POS Settings", description: "Configure POS checkout defaults.", groups: [{ title: "POS", fields: [
        { key: "defaultPosMode", label: "Default POS Mode", type: "select", defaultValue: "POS 1", options: ["POS 1", "POS 2", "POS 3"] },
        { key: "allowHoldBill", label: "Allow Hold Bill", type: "switch", defaultValue: true },
        { key: "allowDiscountAtPos", label: "Allow Discount At POS", type: "switch", defaultValue: true },
        { key: "requireCustomerForSale", label: "Require Customer For Sale", type: "switch", defaultValue: false },
      ] }] },
      { key: "mobile", title: "Mobile App", description: "Settings for mobile-friendly usage.", groups: [{ title: "Mobile", fields: [
        { key: "mobileLogin", label: "Allow Mobile Login", type: "switch", defaultValue: true },
        { key: "cameraScanner", label: "Enable Camera Scanner", type: "switch", defaultValue: true },
        { key: "mobileReceipt", label: "Mobile Receipt View", type: "switch", defaultValue: true },
        { key: "mobileAppVersion", label: "Mobile App Version", type: "text", defaultValue: "1.0.0" },
      ] }] },
    ],
  },
  {
    key: "system",
    title: "System Settings",
    description: "Manage system security, backup, maintenance and email configuration.",
    pages: [
      { key: "security", title: "Security Settings", description: "Configure password and access security rules.", groups: [{ title: "Security", fields: [
        { key: "minimumPasswordLength", label: "Minimum Password Length", type: "number", defaultValue: 8 },
        { key: "requireStrongPassword", label: "Require Strong Password", type: "switch", defaultValue: true },
        { key: "twoFactorLogin", label: "Two Factor Login", type: "switch", defaultValue: false },
        { key: "maxLoginAttempts", label: "Max Login Attempts", type: "number", defaultValue: 5 },
        { key: "loginLockoutMinutes", label: "Login Lockout Minutes", type: "number", defaultValue: 15 },
      ] }] },
      { key: "backup", title: "Backup Settings", description: "Control scheduled backup preferences.", groups: [{ title: "Backup", fields: [
        { key: "autoBackup", label: "Auto Backup", type: "switch", defaultValue: false },
        { key: "backupFrequency", label: "Backup Frequency", type: "select", defaultValue: "Daily", options: ["Hourly", "Daily", "Weekly", "Monthly"] },
        { key: "backupRetentionDays", label: "Retention Days", type: "number", defaultValue: 30 },
        { key: "backupEmail", label: "Backup Email", type: "email", defaultValue: "admin@zensoftlab.com" },
      ] }] },
      { key: "cloudinary-usage", title: "Cloudinary Usage", description: "Monitor managed images, stored backups and account quota usage.", groups: [] },
      { key: "maintenance", title: "Maintenance Mode", description: "Enable or disable system maintenance mode.", groups: [{ title: "Maintenance", fields: [
        { key: "maintenanceMode", label: "Maintenance Mode", type: "switch", defaultValue: false },
        { key: "maintenanceMessage", label: "Maintenance Message", type: "textarea", defaultValue: "We are improving the system. Please check back soon." },
        { key: "allowedAdminOnly", label: "Allow Admin Only", type: "switch", defaultValue: true },
        { key: "maintenanceEndTime", label: "Expected End Time", type: "time", defaultValue: "23:00" },
      ] }] },
      { key: "email", title: "Email Settings", description: "SMTP and outgoing email setup.", groups: [{ title: "SMTP", fields: [
        { key: "smtpHost", label: "SMTP Host", type: "text", defaultValue: "" },
        { key: "smtpPort", label: "SMTP Port", type: "number", defaultValue: 587 },
        { key: "smtpUsername", label: "SMTP Username", type: "text", defaultValue: "" },
        { key: "smtpPassword", label: "SMTP Password", type: "password", defaultValue: "" },
        { key: "smtpFromName", label: "From Name", type: "text", defaultValue: "Zensoft POS" },
        { key: "smtpFromEmail", label: "From Email", type: "email", defaultValue: "" },
      ] }] },
      { key: "audit-log", title: "Audit Log", description: "Control audit tracking and retention.", groups: [{ title: "Audit", fields: [
        { key: "enableAuditLog", label: "Enable Audit Log", type: "switch", defaultValue: true },
        { key: "auditRetentionDays", label: "Audit Retention Days", type: "number", defaultValue: 90 },
        { key: "trackUserActions", label: "Track User Actions", type: "switch", defaultValue: true },
        { key: "trackDataChanges", label: "Track Data Changes", type: "switch", defaultValue: true },
      ] }] },
    ],
  },
  {
    key: "financial",
    title: "Financial Settings",
    description: "Manage tax, currency, payment, invoice and expense preferences.",
    pages: [
      { key: "tax", title: "Tax Settings", description: "Default tax configuration used in POS and invoices.", groups: [{ title: "Tax", fields: [
        { key: "enableTax", label: "Enable Tax", type: "switch", defaultValue: true },
        { key: "defaultTaxRate", label: "Default Tax Rate (%)", type: "number", defaultValue: 5 },
        { key: "taxName", label: "Tax Name", type: "text", defaultValue: "VAT" },
        { key: "taxInclusive", label: "Tax Inclusive Pricing", type: "switch", defaultValue: false },
      ] }] },
      { key: "currency", title: "Currency Settings", description: "Currency and number formatting for money values.", groups: [{ title: "Currency", fields: [
        { key: "currencyCode", label: "Currency Code", type: "select", defaultValue: "BDT", options: ["BDT", "USD", "GBP", "EUR", "INR", "AED"] },
        { key: "currencySymbol", label: "Currency Symbol", type: "text", defaultValue: "৳" },
        { key: "decimalPlaces", label: "Decimal Places", type: "number", defaultValue: 2 },
        { key: "symbolPosition", label: "Symbol Position", type: "select", defaultValue: "Before", options: ["Before", "After"] },
        { key: "usdRate", label: "USD Rate From BDT", type: "number", defaultValue: 0.0082 },
        { key: "gbpRate", label: "GBP Rate From BDT", type: "number", defaultValue: 0.0064 },
        { key: "eurRate", label: "EUR Rate From BDT", type: "number", defaultValue: 0.0075 },
        { key: "inrRate", label: "INR Rate From BDT", type: "number", defaultValue: 0.68 },
        { key: "aedRate", label: "AED Rate From BDT", type: "number", defaultValue: 0.030 },
      ] }] },
      { key: "payment-methods", title: "Payment Methods", description: "Enable or disable payment channels.", groups: [{ title: "Methods", fields: [
        { key: "cashPayment", label: "Cash", type: "switch", defaultValue: true },
        { key: "cardPayment", label: "Card", type: "switch", defaultValue: true },
        { key: "mobileBanking", label: "Mobile Banking", type: "switch", defaultValue: true },
        { key: "bankTransfer", label: "Bank Transfer", type: "switch", defaultValue: true },
      ] }] },
      { key: "expense", title: "Expense Settings", description: "Expense approval and category defaults.", groups: [{ title: "Expense", fields: [
        { key: "expenseApproval", label: "Expense Approval Required", type: "switch", defaultValue: true },
        { key: "defaultExpenseCategory", label: "Default Expense Category", type: "text", defaultValue: "Office" },
        { key: "expenseLimit", label: "Approval Limit", type: "number", defaultValue: 10000 },
        { key: "allowRecurringExpense", label: "Allow Recurring Expense", type: "switch", defaultValue: true },
      ] }] },
      { key: "invoice-payment", title: "Invoice Payment", description: "Invoice due date and payment reminder rules.", groups: [{ title: "Invoice Payment", fields: [
        { key: "paymentDueDays", label: "Payment Due Days", type: "number", defaultValue: 7 },
        { key: "lateFeeEnabled", label: "Late Fee Enabled", type: "switch", defaultValue: false },
        { key: "lateFeePercent", label: "Late Fee (%)", type: "number", defaultValue: 0 },
        { key: "autoPaymentReminder", label: "Auto Payment Reminder", type: "switch", defaultValue: true },
      ] }] },
    ],
  },
  {
    key: "other",
    title: "Other Settings",
    description: "Printer, barcode, terms, custom field and integration preferences.",
    pages: [
      { key: "printer", title: "Printer Settings", description: "Default receipt printer and paper settings.", groups: [{ title: "Printer", fields: [
        { key: "defaultPrinter", label: "Default Printer", type: "text", defaultValue: "Thermal Printer" },
        { key: "paperSize", label: "Paper Size", type: "select", defaultValue: "80mm", options: ["58mm", "80mm", "A4"] },
        { key: "defaultPrintTemplate", label: "Default Print Template", type: "select", defaultValue: "Thermal Receipt", options: ["Thermal Receipt", "A4 Invoice"] },
        { key: "printCopies", label: "Print Copies", type: "number", defaultValue: 1 },
        { key: "showQrOnPrint", label: "Show QR On Print", type: "switch", defaultValue: true },
        { key: "autoPrintReceipt", label: "Auto Print Receipt", type: "switch", defaultValue: false },
        { key: "printLogo", label: "Print Logo", type: "switch", defaultValue: true },
      ] }] },
      { key: "barcode", title: "Barcode Settings", description: "Barcode and QR display configuration.", groups: [{ title: "Barcode", fields: [
        { key: "barcodeType", label: "Barcode Type", type: "select", defaultValue: "CODE128", options: ["CODE128", "EAN13", "UPC"] },
        { key: "barcodePrefix", label: "Barcode Prefix", type: "text", defaultValue: "SKU" },
        { key: "showSkuOnBarcode", label: "Show SKU On Barcode", type: "switch", defaultValue: true },
        { key: "qrCodeEnabled", label: "QR Code Enabled", type: "switch", defaultValue: true },
      ] }] },
      { key: "terms", title: "Terms & Conditions", description: "Default terms shown on sale and purchase documents.", groups: [{ title: "Terms", fields: [
        { key: "saleTerms", label: "Sale Terms", type: "textarea", defaultValue: "Please keep this invoice for future reference." },
        { key: "purchaseTerms", label: "Purchase Terms", type: "textarea", defaultValue: "All purchase items must be verified upon delivery." },
        { key: "returnPolicy", label: "Return Policy", type: "textarea", defaultValue: "Return is accepted according to company policy." },
        { key: "showTermsOnInvoice", label: "Show Terms On Invoice", type: "switch", defaultValue: true },
      ] }] },
      { key: "custom-fields", title: "Custom Fields", description: "Enable extra custom fields across key modules.", groups: [{ title: "Custom Fields", fields: [
        { key: "productCustomField", label: "Product Custom Field", type: "text", defaultValue: "" },
        { key: "customerCustomField", label: "Customer Custom Field", type: "text", defaultValue: "" },
        { key: "invoiceCustomField", label: "Invoice Custom Field", type: "text", defaultValue: "" },
        { key: "enableCustomFields", label: "Enable Custom Fields", type: "switch", defaultValue: false },
      ] }] },
      { key: "integrations", title: "Integrations", description: "Connect external tools and API integrations.", groups: [{ title: "Integrations", fields: [
        { key: "googleAnalytics", label: "Google Analytics ID", type: "text", defaultValue: "" },
        { key: "facebookPixel", label: "Facebook Pixel ID", type: "text", defaultValue: "" },
        { key: "webhookUrl", label: "Webhook URL", type: "url", defaultValue: "" },
        { key: "enableWebhook", label: "Enable Webhook", type: "switch", defaultValue: false },
      ] }] },
    ],
  },
];

export const getSettingsSection = (sectionKey) =>
  SETTINGS_SECTIONS.find((section) => section.key === sectionKey) || SETTINGS_SECTIONS[0];

export const getSettingsPageConfig = (sectionKey, pageKey) => {
  const section = getSettingsSection(sectionKey);
  const page = section.pages.find((item) => item.key === pageKey) || section.pages[0];
  return { section, page };
};

export const flattenFields = (page) =>
  (page?.groups || []).flatMap((group) =>
    (group.fields || []).map((field) => ({ ...field, group: group.title }))
  );

export const getDefaultValues = (page) => {
  const values = {};
  flattenFields(page).forEach((field) => {
    values[field.key] = field.defaultValue ?? "";
  });
  return values;
};
