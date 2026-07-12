import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isAuthenticated } from "@/services/authService";
import { getLanguagePreference, saveLanguagePreference } from "@/services/languageService";

const STORAGE_KEY = "zensoft_pos_language";

export const DEFAULT_LANGUAGES = [
  {
    countryCode: "BD",
    countryName: "Bangladesh",
    languageCode: "en-BD",
    shortCode: "EN",
    languageName: "English (BD)",
    settingsLabel: "English (BD)",
    locale: "en-BD",
    direction: "ltr",
    aliases: ["BD", "English", "English (Bangladesh)"],
  },
  {
    countryCode: "US",
    countryName: "United States",
    languageCode: "en-US",
    shortCode: "EN",
    languageName: "English (US)",
    settingsLabel: "English (US)",
    locale: "en-US",
    direction: "ltr",
    aliases: ["US", "English (United States)"],
  },
  {
    countryCode: "GB",
    countryName: "United Kingdom",
    languageCode: "en-GB",
    shortCode: "EN",
    languageName: "English (UK)",
    settingsLabel: "English (UK)",
    locale: "en-GB",
    direction: "ltr",
    aliases: ["GB", "UK", "English (GB)", "English (United Kingdom)"],
  },
  {
    countryCode: "EU",
    countryName: "European Union",
    languageCode: "fr-EU",
    shortCode: "FR",
    languageName: "French (EU)",
    settingsLabel: "French (EU)",
    locale: "fr-FR",
    direction: "ltr",
    aliases: ["EU", "en-EU", "English (EU)", "French", "French (Europe)"],
  },
  {
    countryCode: "IN",
    countryName: "India",
    languageCode: "hi-IN",
    shortCode: "HI",
    languageName: "Hindi (IN)",
    settingsLabel: "Hindi (IN)",
    locale: "hi-IN",
    direction: "ltr",
    aliases: ["IN", "en-IN", "English (IN)", "Hindi", "Hindi (India)"],
  },
  {
    countryCode: "AE",
    countryName: "United Arab Emirates",
    languageCode: "ar-AE",
    shortCode: "AR",
    languageName: "Arabic (AE)",
    settingsLabel: "Arabic (AE)",
    locale: "ar-AE",
    direction: "ltr",
    aliases: ["AE", "UAE", "en-AE", "English (AE)", "Arabic", "Arabic (UAE)"],
  },
  {
    countryCode: "RU",
    countryName: "Russia",
    languageCode: "ru-RU",
    shortCode: "RU",
    languageName: "Russian (RU)",
    settingsLabel: "Russian (RU)",
    locale: "ru-RU",
    direction: "ltr",
    aliases: ["RU", "Russia", "Russian", "Russian (Russia)", "Русский", "Русский (Россия)"],
  },
];

const TRANSLATIONS = {
  "fr-EU": {
    "Search": "Rechercher",
    "Add New": "Ajouter",
    "Select language and currency": "Sélectionner la langue et la devise",
    "Language Format": "Format de langue",
    "Country Currency": "Devise du pays",
    "Switch to light mode": "Passer au mode clair",
    "Switch to dark mode": "Passer au mode sombre",
    "Exit full screen": "Quitter le plein écran",
    "Enter full screen": "Plein écran",
    "Messages": "Messages",
    "Notifications": "Notifications",
    "unread": "non lus",
    "No messages found": "Aucun message trouvé",
    "No notifications found": "Aucune notification trouvée",
    "No message body": "Aucun message",
    "No details": "Aucun détail",
    "View all messages": "Voir tous les messages",
    "View all notifications": "Voir toutes les notifications",
    "Settings": "Paramètres",
    "General Setting": "Paramètre général",
    "Website Settings": "Paramètres du site",
    "App Settings": "Paramètres de l'application",
    "Profile": "Profil",
    "Logout": "Déconnexion",
    "Select Date Range": "Sélectionner une période",
    "Dashboard": "Tableau de bord",
    "Products": "Produits",
    "Search product, SKU, brand": "Rechercher produit, SKU, marque",
    "All Categories": "Toutes les catégories",
    "All Brands": "Toutes les marques",
    "Category": "Catégorie",
    "Brand": "Marque",
    "Filters": "Filtres",
    "Export": "Exporter",
    "CSV this page": "CSV de cette page",
    "Excel this page": "Excel de cette page",
    "PDF this page": "PDF de cette page",
    "SKU": "SKU",
    "Product Name": "Nom du produit",
    "Price": "Prix",
    "Unit": "Unité",
    "Qty": "Qté",
    "Created By": "Créé par",
    "Actions": "Actions",
    "Loading products...": "Chargement des produits...",
    "No products found": "Aucun produit trouvé",
    "Add Product": "Ajouter un produit",
    "Import Product": "Importer un produit",
    "Refresh": "Actualiser",
    "View": "Voir",
    "Edit": "Modifier",
    "Delete": "Supprimer",
    "Deleting...": "Suppression...",
    "Row per page:": "Lignes par page :",
    "Prev": "Préc.",
    "Next": "Suiv.",
    "Product details": "Détails du produit",
    "Quick view of the product information.": "Aperçu rapide des informations du produit.",
    "Edit product": "Modifier le produit",
    "Update the product information.": "Mettre à jour les informations du produit.",
    "Main": "Principal",
    "Admin Dashboard": "Tableau de bord admin",
    "Admin Dashboard 2": "Tableau de bord admin 2",
    "Sales Dashboard": "Tableau de bord ventes",
    "Super Admin": "Super administrateur",
    "Companies": "Entreprises",
    "Subscriptions": "Abonnements",
    "Packages": "Forfaits",
    "Domain": "Domaine",
    "Purchase Transaction": "Transaction d'achat",
    "System Overview": "Vue système",
    "Activity Log": "Journal d'activité",
    "Inventory": "Inventaire",
    "Create Product": "Créer un produit",
    "Expired Products": "Produits expirés",
    "Low Stocks": "Stock faible",
    "Sub Category": "Sous-catégorie",
    "Brands": "Marques",
    "Units": "Unités",
    "Warranties": "Garanties",
    "Print Barcode": "Imprimer code-barres",
    "Print QR Code": "Imprimer QR code",
    "Bulk Upload": "Import en masse",
    "Stock": "Stock",
    "Manage Stock": "Gérer le stock",
    "Stock Adjustment": "Ajustement du stock",
    "Stock Transfer": "Transfert de stock",
    "Stock Alert Settings": "Alertes de stock",
    "Stock Valuation Report": "Rapport de valorisation",
    "Sales": "Ventes",
    "Online Orders": "Commandes en ligne",
    "POS Orders": "Commandes POS",
    "Invoice": "Facture",
    "Sales Return": "Retour vente",
    "Quotation": "Devis",
    "Split/Hold Bill": "Diviser/mettre en attente",
    "Return/Exchange": "Retour/échange",
    "Multi payment Support": "Paiement multiple",
    "Reports": "Rapports",
    "Sales Report": "Rapport des ventes",
    "Purchase Report": "Rapport d'achat",
    "Inventory Report": "Rapport d'inventaire",
    "Invoice Report": "Rapport de facture",
    "Supplier Report": "Rapport fournisseur",
    "Customer Report": "Rapport client",
    "Product Report": "Rapport produit",
    "Expense Report": "Rapport de dépenses",
    "Income Report": "Rapport de revenus",
    "Tax Report": "Rapport de taxe",
    "Profit & Loss": "Profit et perte",
    "Annual Report": "Rapport annuel",
    "Peoples": "Personnes",
    "Customers": "Clients",
    "Billers": "Facturateurs",
    "Suppliers": "Fournisseurs",
    "Stores": "Magasins",
    "Warehouses": "Entrepôts",
    "Purchases": "Achats",
    "Purchases Order": "Commande d'achat",
    "Purchases Return": "Retour d'achat",
    "Promo": "Promo",
    "Coupons": "Coupons",
    "Gift Card": "Carte cadeau",
    "Discount": "Remise",
    "Finance & Accounts": "Finance et comptes",
    "Expenses": "Dépenses",
    "Income": "Revenus",
    "Bank Accounts": "Comptes bancaires",
    "Money Transfer": "Transfert d'argent",
    "Balance Sheet": "Bilan",
    "Trial Balance": "Balance de vérification",
    "Cash Flow": "Flux de trésorerie",
    "Account Statement": "Relevé de compte",
    "HRM": "RH",
    "Employees": "Employés",
    "Departments": "Départements",
    "Designation": "Désignation",
    "Shifts": "Quarts",
    "Attendance": "Présence",
    "Leaves": "Congés",
    "Holidays": "Jours fériés",
    "Payroll": "Paie",
    "User Management": "Gestion des utilisateurs",
    "Users": "Utilisateurs",
    "Roles & Permissions": "Rôles et permissions",
    "Delete Account Request": "Demande de suppression",
    "General Settings": "Paramètres généraux",
    "Company Profile": "Profil de l'entreprise",
    "Localization": "Localisation",
    "Business Hours": "Heures d'ouverture",
    "Invoice & Receipt": "Facture et reçu",
    "Website Theme": "Thème du site",
    "Homepage Content": "Contenu d'accueil",
    "Social Links": "Liens sociaux",
    "Footer Settings": "Paramètres du pied de page",
    "App Basic": "Base de l'application",
    "App Appearance": "Apparence",
    "Push Notifications": "Notifications push",
    "POS Settings": "Paramètres POS",
    "Mobile App": "Application mobile",
    "System Settings": "Paramètres système",
    "Security Settings": "Paramètres de sécurité",
    "Backup Settings": "Paramètres de sauvegarde",
    "Maintenance Mode": "Mode maintenance",
    "Email Settings": "Paramètres email",
    "Audit Log": "Journal d'audit",
    "Financial Settings": "Paramètres financiers",
    "Tax Settings": "Paramètres fiscaux",
    "Currency Settings": "Paramètres de devise",
    "Payment Methods": "Modes de paiement",
    "Expense Settings": "Paramètres de dépenses",
    "Invoice Payment": "Paiement de facture",
    "Other Settings": "Autres paramètres",
    "Printer Settings": "Paramètres imprimante",
    "Barcode Settings": "Paramètres code-barres",
    "Terms & Conditions": "Conditions générales",
    "Custom Fields": "Champs personnalisés",
    "Integrations": "Intégrations",
    "Bangladesh": "Bangladesh",
    "United States": "États-Unis",
    "United Kingdom": "Royaume-Uni",
    "European Union": "Union européenne",
    "India": "Inde",
    "United Arab Emirates": "Émirats arabes unis",
    "Russia": "Russie",
  },
  "hi-IN": {
    "Search": "खोजें",
    "Add New": "नया जोड़ें",
    "Select language and currency": "भाषा और मुद्रा चुनें",
    "Language Format": "भाषा प्रारूप",
    "Country Currency": "देश की मुद्रा",
    "Switch to light mode": "लाइट मोड करें",
    "Switch to dark mode": "डार्क मोड करें",
    "Exit full screen": "फुल स्क्रीन से बाहर",
    "Enter full screen": "फुल स्क्रीन",
    "Messages": "संदेश",
    "Notifications": "सूचनाएं",
    "unread": "अपठित",
    "No messages found": "कोई संदेश नहीं मिला",
    "No notifications found": "कोई सूचना नहीं मिली",
    "No message body": "कोई संदेश नहीं",
    "No details": "कोई विवरण नहीं",
    "View all messages": "सभी संदेश देखें",
    "View all notifications": "सभी सूचनाएं देखें",
    "Settings": "सेटिंग्स",
    "General Setting": "सामान्य सेटिंग",
    "Website Settings": "वेबसाइट सेटिंग्स",
    "App Settings": "ऐप सेटिंग्स",
    "Profile": "प्रोफ़ाइल",
    "Logout": "लॉगआउट",
    "Select Date Range": "तिथि सीमा चुनें",
    "Dashboard": "डैशबोर्ड",
    "Products": "उत्पाद",
    "Search product, SKU, brand": "उत्पाद, SKU, ब्रांड खोजें",
    "All Categories": "सभी श्रेणियां",
    "All Brands": "सभी ब्रांड",
    "Category": "श्रेणी",
    "Brand": "ब्रांड",
    "Filters": "फ़िल्टर",
    "Export": "एक्सपोर्ट",
    "CSV this page": "इस पेज का CSV",
    "Excel this page": "इस पेज का Excel",
    "PDF this page": "इस पेज का PDF",
    "SKU": "SKU",
    "Product Name": "उत्पाद का नाम",
    "Price": "मूल्य",
    "Unit": "यूनिट",
    "Qty": "मात्रा",
    "Created By": "बनाया गया",
    "Actions": "क्रियाएं",
    "Loading products...": "उत्पाद लोड हो रहे हैं...",
    "No products found": "कोई उत्पाद नहीं मिला",
    "Add Product": "उत्पाद जोड़ें",
    "Import Product": "उत्पाद आयात करें",
    "Refresh": "रीफ़्रेश",
    "View": "देखें",
    "Edit": "संपादित करें",
    "Delete": "हटाएं",
    "Deleting...": "हटाया जा रहा है...",
    "Row per page:": "प्रति पेज पंक्ति:",
    "Prev": "पिछला",
    "Next": "अगला",
    "Product details": "उत्पाद विवरण",
    "Quick view of the product information.": "उत्पाद जानकारी का त्वरित दृश्य।",
    "Edit product": "उत्पाद संपादित करें",
    "Update the product information.": "उत्पाद जानकारी अपडेट करें।",
    "Main": "मुख्य",
    "Admin Dashboard": "एडमिन डैशबोर्ड",
    "Admin Dashboard 2": "एडमिन डैशबोर्ड 2",
    "Sales Dashboard": "सेल्स डैशबोर्ड",
    "Super Admin": "सुपर एडमिन",
    "Companies": "कंपनियां",
    "Subscriptions": "सब्सक्रिप्शन",
    "Packages": "पैकेज",
    "Domain": "डोमेन",
    "Purchase Transaction": "खरीद लेनदेन",
    "System Overview": "सिस्टम ओवरव्यू",
    "Activity Log": "गतिविधि लॉग",
    "Inventory": "इन्वेंटरी",
    "Create Product": "उत्पाद बनाएं",
    "Expired Products": "समाप्त उत्पाद",
    "Low Stocks": "कम स्टॉक",
    "Sub Category": "उप श्रेणी",
    "Brands": "ब्रांड्स",
    "Units": "यूनिट्स",
    "Warranties": "वारंटी",
    "Print Barcode": "बारकोड प्रिंट",
    "Print QR Code": "QR कोड प्रिंट",
    "Bulk Upload": "बल्क अपलोड",
    "Stock": "स्टॉक",
    "Manage Stock": "स्टॉक प्रबंधित करें",
    "Stock Adjustment": "स्टॉक समायोजन",
    "Stock Transfer": "स्टॉक ट्रांसफर",
    "Stock Alert Settings": "स्टॉक अलर्ट सेटिंग्स",
    "Stock Valuation Report": "स्टॉक मूल्यांकन रिपोर्ट",
    "Sales": "बिक्री",
    "Online Orders": "ऑनलाइन ऑर्डर",
    "POS Orders": "POS ऑर्डर",
    "Invoice": "इनवॉइस",
    "Sales Return": "बिक्री वापसी",
    "Quotation": "कोटेशन",
    "Split/Hold Bill": "बिल विभाजित/होल्ड",
    "Return/Exchange": "रिटर्न/एक्सचेंज",
    "Multi payment Support": "मल्टी पेमेंट सपोर्ट",
    "Reports": "रिपोर्ट्स",
    "Sales Report": "सेल्स रिपोर्ट",
    "Purchase Report": "खरीद रिपोर्ट",
    "Inventory Report": "इन्वेंटरी रिपोर्ट",
    "Invoice Report": "इनवॉइस रिपोर्ट",
    "Supplier Report": "सप्लायर रिपोर्ट",
    "Customer Report": "ग्राहक रिपोर्ट",
    "Product Report": "उत्पाद रिपोर्ट",
    "Expense Report": "खर्च रिपोर्ट",
    "Income Report": "आय रिपोर्ट",
    "Tax Report": "टैक्स रिपोर्ट",
    "Profit & Loss": "लाभ और हानि",
    "Annual Report": "वार्षिक रिपोर्ट",
    "Peoples": "लोग",
    "Customers": "ग्राहक",
    "Billers": "बिलर",
    "Suppliers": "सप्लायर",
    "Stores": "स्टोर",
    "Warehouses": "वेयरहाउस",
    "Purchases": "खरीद",
    "Purchases Order": "खरीद ऑर्डर",
    "Purchases Return": "खरीद वापसी",
    "Promo": "प्रोमो",
    "Coupons": "कूपन",
    "Gift Card": "गिफ्ट कार्ड",
    "Discount": "डिस्काउंट",
    "Finance & Accounts": "वित्त और खाते",
    "Expenses": "खर्च",
    "Income": "आय",
    "Bank Accounts": "बैंक खाते",
    "Money Transfer": "मनी ट्रांसफर",
    "Balance Sheet": "बैलेंस शीट",
    "Trial Balance": "ट्रायल बैलेंस",
    "Cash Flow": "कैश फ्लो",
    "Account Statement": "खाता विवरण",
    "HRM": "HRM",
    "Employees": "कर्मचारी",
    "Departments": "विभाग",
    "Designation": "पदनाम",
    "Shifts": "शिफ्ट",
    "Attendance": "उपस्थिति",
    "Leaves": "छुट्टियां",
    "Holidays": "अवकाश",
    "Payroll": "पेरोल",
    "User Management": "यूज़र मैनेजमेंट",
    "Users": "यूज़र्स",
    "Roles & Permissions": "भूमिकाएं और अनुमतियां",
    "Delete Account Request": "खाता हटाने का अनुरोध",
    "General Settings": "सामान्य सेटिंग्स",
    "Company Profile": "कंपनी प्रोफ़ाइल",
    "Localization": "लोकलाइज़ेशन",
    "Business Hours": "व्यापार समय",
    "Invoice & Receipt": "इनवॉइस और रसीद",
    "Website Theme": "वेबसाइट थीम",
    "Homepage Content": "होमपेज कंटेंट",
    "Social Links": "सोशल लिंक",
    "Footer Settings": "फुटर सेटिंग्स",
    "App Basic": "ऐप बेसिक",
    "App Appearance": "ऐप अपीयरेंस",
    "Push Notifications": "पुश नोटिफिकेशन",
    "POS Settings": "POS सेटिंग्स",
    "Mobile App": "मोबाइल ऐप",
    "System Settings": "सिस्टम सेटिंग्स",
    "Security Settings": "सिक्योरिटी सेटिंग्स",
    "Backup Settings": "बैकअप सेटिंग्स",
    "Maintenance Mode": "मेंटेनेंस मोड",
    "Email Settings": "ईमेल सेटिंग्स",
    "Audit Log": "ऑडिट लॉग",
    "Financial Settings": "फाइनेंशियल सेटिंग्स",
    "Tax Settings": "टैक्स सेटिंग्स",
    "Currency Settings": "करेंसी सेटिंग्स",
    "Payment Methods": "पेमेंट मेथड्स",
    "Expense Settings": "खर्च सेटिंग्स",
    "Invoice Payment": "इनवॉइस पेमेंट",
    "Other Settings": "अन्य सेटिंग्स",
    "Printer Settings": "प्रिंटर सेटिंग्स",
    "Barcode Settings": "बारकोड सेटिंग्स",
    "Terms & Conditions": "नियम और शर्तें",
    "Custom Fields": "कस्टम फ़ील्ड",
    "Integrations": "इंटीग्रेशन",
    "Bangladesh": "बांग्लादेश",
    "United States": "संयुक्त राज्य",
    "United Kingdom": "यूनाइटेड किंगडम",
    "European Union": "यूरोपीय संघ",
    "India": "भारत",
    "United Arab Emirates": "संयुक्त अरब अमीरात",
    "Russia": "रूस",
  },
  "ar-AE": {
    "Search": "بحث",
    "Add New": "إضافة جديد",
    "Select language and currency": "اختر اللغة والعملة",
    "Language Format": "تنسيق اللغة",
    "Country Currency": "عملة الدولة",
    "Switch to light mode": "تبديل إلى الوضع الفاتح",
    "Switch to dark mode": "تبديل إلى الوضع الداكن",
    "Exit full screen": "الخروج من ملء الشاشة",
    "Enter full screen": "ملء الشاشة",
    "Messages": "الرسائل",
    "Notifications": "الإشعارات",
    "unread": "غير مقروء",
    "No messages found": "لا توجد رسائل",
    "No notifications found": "لا توجد إشعارات",
    "No message body": "لا توجد رسالة",
    "No details": "لا توجد تفاصيل",
    "View all messages": "عرض كل الرسائل",
    "View all notifications": "عرض كل الإشعارات",
    "Settings": "الإعدادات",
    "General Setting": "الإعداد العام",
    "Website Settings": "إعدادات الموقع",
    "App Settings": "إعدادات التطبيق",
    "Profile": "الملف الشخصي",
    "Logout": "تسجيل الخروج",
    "Select Date Range": "حدد نطاق التاريخ",
    "Dashboard": "لوحة التحكم",
    "Products": "المنتجات",
    "Search product, SKU, brand": "ابحث عن منتج أو SKU أو علامة",
    "All Categories": "كل الفئات",
    "All Brands": "كل العلامات",
    "Category": "الفئة",
    "Brand": "العلامة",
    "Filters": "الفلاتر",
    "Export": "تصدير",
    "CSV this page": "CSV لهذه الصفحة",
    "Excel this page": "Excel لهذه الصفحة",
    "PDF this page": "PDF لهذه الصفحة",
    "SKU": "SKU",
    "Product Name": "اسم المنتج",
    "Price": "السعر",
    "Unit": "الوحدة",
    "Qty": "الكمية",
    "Created By": "أنشأ بواسطة",
    "Actions": "الإجراءات",
    "Loading products...": "جاري تحميل المنتجات...",
    "No products found": "لم يتم العثور على منتجات",
    "Add Product": "إضافة منتج",
    "Import Product": "استيراد منتج",
    "Refresh": "تحديث",
    "View": "عرض",
    "Edit": "تعديل",
    "Delete": "حذف",
    "Deleting...": "جاري الحذف...",
    "Row per page:": "صفوف لكل صفحة:",
    "Prev": "السابق",
    "Next": "التالي",
    "Product details": "تفاصيل المنتج",
    "Quick view of the product information.": "عرض سريع لمعلومات المنتج.",
    "Edit product": "تعديل المنتج",
    "Update the product information.": "تحديث معلومات المنتج.",
    "Main": "الرئيسية",
    "Admin Dashboard": "لوحة تحكم المدير",
    "Admin Dashboard 2": "لوحة تحكم المدير 2",
    "Sales Dashboard": "لوحة تحكم المبيعات",
    "Super Admin": "المشرف العام",
    "Companies": "الشركات",
    "Subscriptions": "الاشتراكات",
    "Packages": "الباقات",
    "Domain": "النطاق",
    "Purchase Transaction": "معاملة الشراء",
    "System Overview": "نظرة عامة على النظام",
    "Activity Log": "سجل النشاط",
    "Inventory": "المخزون",
    "Create Product": "إنشاء منتج",
    "Expired Products": "منتجات منتهية",
    "Low Stocks": "مخزون منخفض",
    "Sub Category": "فئة فرعية",
    "Brands": "العلامات",
    "Units": "الوحدات",
    "Warranties": "الضمانات",
    "Print Barcode": "طباعة الباركود",
    "Print QR Code": "طباعة رمز QR",
    "Bulk Upload": "رفع جماعي",
    "Stock": "المخزون",
    "Manage Stock": "إدارة المخزون",
    "Stock Adjustment": "تعديل المخزون",
    "Stock Transfer": "نقل المخزون",
    "Stock Alert Settings": "إعدادات تنبيه المخزون",
    "Stock Valuation Report": "تقرير تقييم المخزون",
    "Sales": "المبيعات",
    "Online Orders": "طلبات الإنترنت",
    "POS Orders": "طلبات POS",
    "Invoice": "الفاتورة",
    "Sales Return": "مرتجع المبيعات",
    "Quotation": "عرض سعر",
    "Split/Hold Bill": "تقسيم/تعليق الفاتورة",
    "Return/Exchange": "إرجاع/استبدال",
    "Multi payment Support": "دعم الدفع المتعدد",
    "Reports": "التقارير",
    "Sales Report": "تقرير المبيعات",
    "Purchase Report": "تقرير الشراء",
    "Inventory Report": "تقرير المخزون",
    "Invoice Report": "تقرير الفواتير",
    "Supplier Report": "تقرير المورد",
    "Customer Report": "تقرير العميل",
    "Product Report": "تقرير المنتج",
    "Expense Report": "تقرير المصروفات",
    "Income Report": "تقرير الدخل",
    "Tax Report": "تقرير الضريبة",
    "Profit & Loss": "الأرباح والخسائر",
    "Annual Report": "التقرير السنوي",
    "Peoples": "الأشخاص",
    "Customers": "العملاء",
    "Billers": "المحررون",
    "Suppliers": "الموردون",
    "Stores": "المتاجر",
    "Warehouses": "المستودعات",
    "Purchases": "المشتريات",
    "Purchases Order": "طلب شراء",
    "Purchases Return": "مرتجع شراء",
    "Promo": "العروض",
    "Coupons": "الكوبونات",
    "Gift Card": "بطاقة هدية",
    "Discount": "خصم",
    "Finance & Accounts": "المالية والحسابات",
    "Expenses": "المصروفات",
    "Income": "الدخل",
    "Bank Accounts": "الحسابات البنكية",
    "Money Transfer": "تحويل الأموال",
    "Balance Sheet": "الميزانية العمومية",
    "Trial Balance": "ميزان المراجعة",
    "Cash Flow": "التدفق النقدي",
    "Account Statement": "كشف الحساب",
    "HRM": "الموارد البشرية",
    "Employees": "الموظفون",
    "Departments": "الأقسام",
    "Designation": "المسمى الوظيفي",
    "Shifts": "المناوبات",
    "Attendance": "الحضور",
    "Leaves": "الإجازات",
    "Holidays": "العطلات",
    "Payroll": "كشوف الرواتب",
    "User Management": "إدارة المستخدمين",
    "Users": "المستخدمون",
    "Roles & Permissions": "الأدوار والصلاحيات",
    "Delete Account Request": "طلب حذف الحساب",
    "General Settings": "الإعدادات العامة",
    "Company Profile": "ملف الشركة",
    "Localization": "الترجمة والمنطقة",
    "Business Hours": "ساعات العمل",
    "Invoice & Receipt": "الفاتورة والإيصال",
    "Website Theme": "سمة الموقع",
    "Homepage Content": "محتوى الصفحة الرئيسية",
    "Social Links": "روابط التواصل",
    "Footer Settings": "إعدادات التذييل",
    "App Basic": "أساسيات التطبيق",
    "App Appearance": "مظهر التطبيق",
    "Push Notifications": "إشعارات الدفع",
    "POS Settings": "إعدادات POS",
    "Mobile App": "تطبيق الجوال",
    "System Settings": "إعدادات النظام",
    "Security Settings": "إعدادات الأمان",
    "Backup Settings": "إعدادات النسخ الاحتياطي",
    "Maintenance Mode": "وضع الصيانة",
    "Email Settings": "إعدادات البريد",
    "Audit Log": "سجل التدقيق",
    "Financial Settings": "الإعدادات المالية",
    "Tax Settings": "إعدادات الضريبة",
    "Currency Settings": "إعدادات العملة",
    "Payment Methods": "طرق الدفع",
    "Expense Settings": "إعدادات المصروفات",
    "Invoice Payment": "دفع الفاتورة",
    "Other Settings": "إعدادات أخرى",
    "Printer Settings": "إعدادات الطابعة",
    "Barcode Settings": "إعدادات الباركود",
    "Terms & Conditions": "الشروط والأحكام",
    "Custom Fields": "حقول مخصصة",
    "Integrations": "التكاملات",
    "Bangladesh": "بنغلاديش",
    "United States": "الولايات المتحدة",
    "United Kingdom": "المملكة المتحدة",
    "European Union": "الاتحاد الأوروبي",
    "India": "الهند",
    "United Arab Emirates": "الإمارات العربية المتحدة",
    "Russia": "روسيا",
  },
  "ru-RU": {
    "Search": "Поиск",
    "Add New": "Добавить",
    "Select language and currency": "Выбрать язык и валюту",
    "Language Format": "Формат языка",
    "Country Currency": "Валюта страны",
    "Switch to light mode": "Переключить на светлую тему",
    "Switch to dark mode": "Переключить на тёмную тему",
    "Exit full screen": "Выйти из полноэкранного режима",
    "Enter full screen": "Полный экран",
    "Messages": "Сообщения",
    "Notifications": "Уведомления",
    "unread": "непрочитано",
    "No messages found": "Сообщения не найдены",
    "No notifications found": "Уведомления не найдены",
    "No message body": "Нет текста сообщения",
    "No details": "Нет деталей",
    "View all messages": "Посмотреть все сообщения",
    "View all notifications": "Посмотреть все уведомления",
    "Settings": "Настройки",
    "General Setting": "Общие настройки",
    "Website Settings": "Настройки сайта",
    "App Settings": "Настройки приложения",
    "Profile": "Профиль",
    "Logout": "Выйти",
    "Select Date Range": "Выберите диапазон дат",
    "Dashboard": "Панель управления",
    "Products": "Товары",
    "Search product, SKU, brand": "Поиск товара, SKU, бренда",
    "All Categories": "Все категории",
    "All Brands": "Все бренды",
    "Category": "Категория",
    "Brand": "Бренд",
    "Filters": "Фильтры",
    "Export": "Экспорт",
    "CSV this page": "CSV этой страницы",
    "Excel this page": "Excel этой страницы",
    "PDF this page": "PDF этой страницы",
    "SKU": "SKU",
    "Product Name": "Название товара",
    "Price": "Цена",
    "Unit": "Единица",
    "Qty": "Кол-во",
    "Created By": "Создано",
    "Actions": "Действия",
    "Loading products...": "Загрузка товаров...",
    "No products found": "Товары не найдены",
    "Add Product": "Добавить товар",
    "Import Product": "Импортировать товар",
    "Refresh": "Обновить",
    "View": "Просмотр",
    "Edit": "Редактировать",
    "Delete": "Удалить",
    "Deleting...": "Удаление...",
    "Row per page:": "Строк на странице:",
    "Prev": "Назад",
    "Next": "Далее",
    "Product details": "Детали товара",
    "Quick view of the product information.": "Быстрый просмотр информации о товаре.",
    "Edit product": "Редактировать товар",
    "Update the product information.": "Обновить информацию о товаре.",
    "Main": "Главная",
    "Admin Dashboard": "Панель администратора",
    "Admin Dashboard 2": "Панель администратора 2",
    "Sales Dashboard": "Панель продаж",
    "Super Admin": "Супер администратор",
    "Companies": "Компании",
    "Subscriptions": "Подписки",
    "Packages": "Пакеты",
    "Domain": "Домен",
    "Purchase Transaction": "Транзакция покупки",
    "System Overview": "Обзор системы",
    "Activity Log": "Журнал активности",
    "Inventory": "Инвентарь",
    "Create Product": "Создать товар",
    "Expired Products": "Просроченные товары",
    "Low Stocks": "Низкие остатки",
    "Sub Category": "Подкатегория",
    "Brands": "Бренды",
    "Units": "Единицы",
    "Warranties": "Гарантии",
    "Print Barcode": "Печать штрихкода",
    "Print QR Code": "Печать QR-кода",
    "Bulk Upload": "Массовая загрузка",
    "Stock": "Склад",
    "Manage Stock": "Управление складом",
    "Stock Adjustment": "Корректировка склада",
    "Stock Transfer": "Перемещение склада",
    "Stock Alert Settings": "Настройки уведомлений склада",
    "Stock Valuation Report": "Отчёт оценки склада",
    "Sales": "Продажи",
    "Online Orders": "Онлайн-заказы",
    "POS Orders": "POS-заказы",
    "Invoice": "Счёт",
    "Sales Return": "Возврат продаж",
    "Quotation": "Коммерческое предложение",
    "Split/Hold Bill": "Разделить/удержать счёт",
    "Return/Exchange": "Возврат/обмен",
    "Multi payment Support": "Поддержка нескольких платежей",
    "Reports": "Отчёты",
    "Sales Report": "Отчёт по продажам",
    "Purchase Report": "Отчёт по покупкам",
    "Inventory Report": "Отчёт по инвентарю",
    "Invoice Report": "Отчёт по счетам",
    "Supplier Report": "Отчёт поставщиков",
    "Customer Report": "Отчёт клиентов",
    "Product Report": "Отчёт по товарам",
    "Expense Report": "Отчёт расходов",
    "Income Report": "Отчёт доходов",
    "Tax Report": "Налоговый отчёт",
    "Profit & Loss": "Прибыль и убытки",
    "Annual Report": "Годовой отчёт",
    "Peoples": "Люди",
    "Customers": "Клиенты",
    "Billers": "Биллеры",
    "Suppliers": "Поставщики",
    "Stores": "Магазины",
    "Warehouses": "Склады",
    "Purchases": "Покупки",
    "Purchases Order": "Заказ на покупку",
    "Purchases Return": "Возврат покупки",
    "Promo": "Промо",
    "Coupons": "Купоны",
    "Gift Card": "Подарочная карта",
    "Discount": "Скидка",
    "Finance & Accounts": "Финансы и счета",
    "Expenses": "Расходы",
    "Income": "Доход",
    "Bank Accounts": "Банковские счета",
    "Money Transfer": "Денежный перевод",
    "Balance Sheet": "Балансовый отчёт",
    "Trial Balance": "Оборотно-сальдовая ведомость",
    "Cash Flow": "Денежный поток",
    "Account Statement": "Выписка по счёту",
    "HRM": "HRM",
    "Employees": "Сотрудники",
    "Departments": "Отделы",
    "Designation": "Должность",
    "Shifts": "Смены",
    "Attendance": "Посещаемость",
    "Leaves": "Отпуска",
    "Holidays": "Праздники",
    "Payroll": "Зарплата",
    "User Management": "Управление пользователями",
    "Users": "Пользователи",
    "Roles & Permissions": "Роли и разрешения",
    "Delete Account Request": "Запрос на удаление аккаунта",
    "General Settings": "Общие настройки",
    "Company Profile": "Профиль компании",
    "Localization": "Локализация",
    "Business Hours": "Рабочее время",
    "Invoice & Receipt": "Счёт и чек",
    "Website Theme": "Тема сайта",
    "Homepage Content": "Контент главной страницы",
    "Social Links": "Социальные ссылки",
    "Footer Settings": "Настройки футера",
    "App Basic": "Основы приложения",
    "App Appearance": "Внешний вид приложения",
    "Push Notifications": "Push-уведомления",
    "POS Settings": "Настройки POS",
    "Mobile App": "Мобильное приложение",
    "System Settings": "Системные настройки",
    "Security Settings": "Настройки безопасности",
    "Backup Settings": "Настройки резервного копирования",
    "Maintenance Mode": "Режим обслуживания",
    "Email Settings": "Настройки email",
    "Audit Log": "Журнал аудита",
    "Financial Settings": "Финансовые настройки",
    "Tax Settings": "Налоговые настройки",
    "Currency Settings": "Настройки валюты",
    "Payment Methods": "Способы оплаты",
    "Expense Settings": "Настройки расходов",
    "Invoice Payment": "Оплата счёта",
    "Other Settings": "Другие настройки",
    "Printer Settings": "Настройки принтера",
    "Barcode Settings": "Настройки штрихкода",
    "Terms & Conditions": "Условия и положения",
    "Custom Fields": "Пользовательские поля",
    "Integrations": "Интеграции",
    "Bangladesh": "Бангладеш",
    "United States": "США",
    "United Kingdom": "Великобритания",
    "European Union": "Европейский союз",
    "India": "Индия",
    "United Arab Emirates": "Объединённые Арабские Эмираты",
    "Russia": "Россия"
  }
};


const LOOSE_TRANSLATIONS = {
  "fr-EU": {
    "account": "compte", "accounts": "comptes", "action": "action", "actions": "actions", "active": "actif", "add": "ajouter", "address": "adresse", "admin": "admin", "alert": "alerte", "all": "tous", "amount": "montant", "annual": "annuel", "app": "application", "appearance": "apparence", "approval": "approbation", "approved": "approuvé", "attendance": "présence", "audit": "audit", "backup": "sauvegarde", "balance": "solde", "bank": "banque", "barcode": "code-barres", "basic": "basique", "biller": "facturateur", "billers": "facturateurs", "billing": "facturation", "brand": "marque", "branding": "marque", "brands": "marques", "business": "entreprise", "button": "bouton", "cancel": "annuler", "cancelled": "annulé", "card": "carte", "cash": "espèces", "category": "catégorie", "categories": "catégories", "change": "modifier", "check": "vérifier", "city": "ville", "clear": "effacer", "close": "fermer", "code": "code", "color": "couleur", "compact": "compact", "companies": "entreprises", "company": "entreprise", "completed": "terminé", "config": "config", "configure": "configurer", "contact": "contact", "content": "contenu", "control": "contrôle", "cost": "coût", "country": "pays", "coupon": "coupon", "create": "créer", "created": "créé", "currency": "devise", "current": "actuel", "customer": "client", "customers": "clients", "custom": "personnalisé", "dashboard": "tableau de bord", "data": "données", "date": "date", "daily": "quotidien", "dark": "sombre", "default": "par défaut", "delete": "supprimer", "delivery": "livraison", "department": "département", "departments": "départements", "description": "description", "details": "détails", "discount": "remise", "domain": "domaine", "due": "dû", "edit": "modifier", "editable": "modifiable", "email": "email", "employee": "employé", "employees": "employés", "enable": "activer", "enabled": "activé", "end": "fin", "enter": "entrer", "expense": "dépense", "expenses": "dépenses", "expired": "expiré", "export": "exporter", "field": "champ", "fields": "champs", "filter": "filtre", "filters": "filtres", "finance": "finance", "financial": "financier", "flow": "flux", "footer": "pied de page", "full": "plein", "general": "général", "gift": "cadeau", "grand": "grand", "growth": "croissance", "header": "en-tête", "hero": "héros", "holiday": "jour férié", "holidays": "jours fériés", "homepage": "page d'accueil", "hours": "heures", "hrm": "RH", "image": "image", "import": "importer", "inactive": "inactif", "income": "revenu", "information": "information", "insert": "insérer", "integrations": "intégrations", "inventory": "inventaire", "invoice": "facture", "item": "article", "items": "articles", "language": "langue", "last": "dernier", "leave": "congé", "leaves": "congés", "light": "clair", "links": "liens", "loading": "chargement", "localization": "localisation", "login": "connexion", "logout": "déconnexion", "low": "faible", "manage": "gérer", "maintenance": "maintenance", "method": "méthode", "methods": "méthodes", "mobile": "mobile", "mode": "mode", "money": "argent", "monthly": "mensuel", "name": "nom", "new": "nouveau", "next": "suivant", "no": "aucun", "note": "note", "notification": "notification", "notifications": "notifications", "number": "numéro", "on": "activé", "opening": "ouverture", "order": "commande", "orders": "commandes", "other": "autre", "overview": "aperçu", "page": "page", "paid": "payé", "password": "mot de passe", "payment": "paiement", "payments": "paiements", "payroll": "paie", "pending": "en attente", "permission": "permission", "permissions": "permissions", "phone": "téléphone", "plan": "forfait", "position": "poste", "prev": "précédent", "price": "prix", "print": "imprimer", "printer": "imprimante", "product": "produit", "products": "produits", "profile": "profil", "profit": "profit", "purchase": "achat", "purchases": "achats", "push": "push", "qty": "qté", "quantity": "quantité", "quotation": "devis", "range": "période", "receipt": "reçu", "received": "reçu", "recipient": "destinataire", "reference": "référence", "refresh": "actualiser", "refund": "remboursement", "refunded": "remboursé", "registered": "enregistré", "reject": "rejeter", "rejected": "rejeté", "report": "rapport", "reports": "rapports", "request": "demande", "reset": "réinitialiser", "return": "retour", "returned": "retourné", "revenue": "revenu", "role": "rôle", "roles": "rôles", "row": "ligne", "rows": "lignes", "sale": "vente", "sales": "ventes", "save": "enregistrer", "scan": "scanner", "scanner": "scanner", "search": "rechercher", "section": "section", "security": "sécurité", "select": "sélectionner", "selected": "sélectionné", "send": "envoyer", "settings": "paramètres", "shipping": "expédition", "show": "afficher", "sidebar": "barre latérale", "slug": "slug", "social": "social", "start": "début", "state": "état", "statement": "relevé", "status": "statut", "stock": "stock", "store": "magasin", "stores": "magasins", "sub": "sous", "subscription": "abonnement", "subscriptions": "abonnements", "subtotal": "sous-total", "supplier": "fournisseur", "suppliers": "fournisseurs", "symbol": "symbole", "system": "système", "tax": "taxe", "terms": "conditions", "text": "texte", "theme": "thème", "time": "temps", "timezone": "fuseau horaire", "title": "titre", "to": "vers", "today": "aujourd'hui", "total": "total", "transaction": "transaction", "transactions": "transactions", "transfer": "transfert", "type": "type", "unit": "unité", "units": "unités", "unread": "non lus", "update": "mettre à jour", "upload": "téléverser", "user": "utilisateur", "users": "utilisateurs", "value": "valeur", "vat": "TVA", "view": "voir", "void": "annuler", "warehouse": "entrepôt", "warehouses": "entrepôts", "warranty": "garantie", "warranties": "garanties", "website": "site web", "weekly": "hebdomadaire", "work": "travail", "year": "année", "zip": "code postal"
  },
  "hi-IN": {
    "account": "खाता", "accounts": "खाते", "action": "क्रिया", "actions": "क्रियाएं", "active": "सक्रिय", "add": "जोड़ें", "address": "पता", "admin": "एडमिन", "alert": "अलर्ट", "all": "सभी", "amount": "राशि", "annual": "वार्षिक", "app": "ऐप", "appearance": "दिखावट", "approval": "स्वीकृति", "approved": "स्वीकृत", "attendance": "उपस्थिति", "audit": "ऑडिट", "backup": "बैकअप", "balance": "बैलेंस", "bank": "बैंक", "barcode": "बारकोड", "basic": "बेसिक", "biller": "बिलर", "billers": "बिलर", "billing": "बिलिंग", "brand": "ब्रांड", "branding": "ब्रांडिंग", "brands": "ब्रांड", "business": "व्यापार", "button": "बटन", "cancel": "रद्द", "cancelled": "रद्द", "card": "कार्ड", "cash": "कैश", "category": "श्रेणी", "categories": "श्रेणियां", "change": "बदलें", "check": "चेक", "city": "शहर", "clear": "साफ़", "close": "बंद", "code": "कोड", "color": "रंग", "compact": "कॉम्पैक्ट", "companies": "कंपनियां", "company": "कंपनी", "completed": "पूर्ण", "config": "कॉन्फ़िग", "configure": "कॉन्फ़िगर", "contact": "संपर्क", "content": "सामग्री", "control": "नियंत्रण", "cost": "लागत", "country": "देश", "coupon": "कूपन", "create": "बनाएं", "created": "बनाया गया", "currency": "मुद्रा", "current": "वर्तमान", "customer": "ग्राहक", "customers": "ग्राहक", "custom": "कस्टम", "dashboard": "डैशबोर्ड", "data": "डेटा", "date": "तारीख", "daily": "दैनिक", "dark": "डार्क", "default": "डिफ़ॉल्ट", "delete": "हटाएं", "delivery": "डिलीवरी", "department": "विभाग", "departments": "विभाग", "description": "विवरण", "details": "विवरण", "discount": "छूट", "domain": "डोमेन", "due": "देय", "edit": "संपादित", "editable": "संपादन योग्य", "email": "ईमेल", "employee": "कर्मचारी", "employees": "कर्मचारी", "enable": "सक्षम करें", "enabled": "सक्षम", "end": "समाप्ति", "enter": "दर्ज करें", "expense": "खर्च", "expenses": "खर्च", "expired": "समाप्त", "export": "एक्सपोर्ट", "field": "फ़ील्ड", "fields": "फ़ील्ड", "filter": "फ़िल्टर", "filters": "फ़िल्टर", "finance": "वित्त", "financial": "वित्तीय", "flow": "फ्लो", "footer": "फुटर", "full": "पूर्ण", "general": "सामान्य", "gift": "उपहार", "grand": "कुल", "growth": "वृद्धि", "header": "हेडर", "hero": "हीरो", "holiday": "अवकाश", "holidays": "अवकाश", "homepage": "होमपेज", "hours": "घंटे", "hrm": "HRM", "image": "छवि", "import": "आयात", "inactive": "निष्क्रिय", "income": "आय", "information": "जानकारी", "insert": "डालें", "integrations": "इंटीग्रेशन", "inventory": "इन्वेंटरी", "invoice": "इनवॉइस", "item": "आइटम", "items": "आइटम", "language": "भाषा", "last": "अंतिम", "leave": "छुट्टी", "leaves": "छुट्टियां", "light": "लाइट", "links": "लिंक", "loading": "लोड हो रहा", "localization": "लोकलाइज़ेशन", "login": "लॉगिन", "logout": "लॉगआउट", "low": "कम", "manage": "प्रबंधित करें", "maintenance": "मेंटेनेंस", "method": "तरीका", "methods": "तरीके", "mobile": "मोबाइल", "mode": "मोड", "money": "धन", "monthly": "मासिक", "name": "नाम", "new": "नया", "next": "अगला", "no": "कोई नहीं", "note": "नोट", "notification": "सूचना", "notifications": "सूचनाएं", "number": "संख्या", "on": "चालू", "opening": "खुलने", "order": "ऑर्डर", "orders": "ऑर्डर", "other": "अन्य", "overview": "ओवरव्यू", "page": "पेज", "paid": "भुगतान", "password": "पासवर्ड", "payment": "भुगतान", "payments": "भुगतान", "payroll": "पेरोल", "pending": "लंबित", "permission": "अनुमति", "permissions": "अनुमतियां", "phone": "फोन", "plan": "प्लान", "position": "पद", "prev": "पिछला", "price": "मूल्य", "print": "प्रिंट", "printer": "प्रिंटर", "product": "उत्पाद", "products": "उत्पाद", "profile": "प्रोफ़ाइल", "profit": "लाभ", "purchase": "खरीद", "purchases": "खरीद", "push": "पुश", "qty": "मात्रा", "quantity": "मात्रा", "quotation": "कोटेशन", "range": "रेंज", "receipt": "रसीद", "received": "प्राप्त", "recipient": "प्राप्तकर्ता", "reference": "रेफरेंस", "refresh": "रीफ़्रेश", "refund": "रिफंड", "refunded": "रिफंडेड", "registered": "पंजीकृत", "reject": "अस्वीकार", "rejected": "अस्वीकृत", "report": "रिपोर्ट", "reports": "रिपोर्ट", "request": "अनुरोध", "reset": "रीसेट", "return": "वापसी", "returned": "वापस", "revenue": "रेवेन्यू", "role": "भूमिका", "roles": "भूमिकाएं", "row": "पंक्ति", "rows": "पंक्तियां", "sale": "बिक्री", "sales": "बिक्री", "save": "सेव", "scan": "स्कैन", "scanner": "स्कैनर", "search": "खोजें", "section": "सेक्शन", "security": "सुरक्षा", "select": "चुनें", "selected": "चयनित", "send": "भेजें", "settings": "सेटिंग्स", "shipping": "शिपिंग", "show": "दिखाएं", "sidebar": "साइडबार", "slug": "स्लग", "social": "सोशल", "start": "शुरू", "state": "राज्य", "statement": "स्टेटमेंट", "status": "स्थिति", "stock": "स्टॉक", "store": "स्टोर", "stores": "स्टोर", "sub": "उप", "subscription": "सब्सक्रिप्शन", "subscriptions": "सब्सक्रिप्शन", "subtotal": "सबटोटल", "supplier": "सप्लायर", "suppliers": "सप्लायर", "symbol": "सिंबल", "system": "सिस्टम", "tax": "टैक्स", "terms": "नियम", "text": "टेक्स्ट", "theme": "थीम", "time": "समय", "timezone": "टाइमज़ोन", "title": "शीर्षक", "to": "से", "today": "आज", "total": "कुल", "transaction": "लेनदेन", "transactions": "लेनदेन", "transfer": "ट्रांसफर", "type": "प्रकार", "unit": "यूनिट", "units": "यूनिट", "unread": "अपठित", "update": "अपडेट", "upload": "अपलोड", "user": "यूज़र", "users": "यूज़र्स", "value": "मूल्य", "vat": "VAT", "view": "देखें", "void": "वॉइड", "warehouse": "वेयरहाउस", "warehouses": "वेयरहाउस", "warranty": "वारंटी", "warranties": "वारंटी", "website": "वेबसाइट", "weekly": "साप्ताहिक", "work": "काम", "year": "वर्ष", "zip": "ज़िप"
  },
  "ar-AE": {
    "account": "الحساب", "accounts": "الحسابات", "action": "إجراء", "actions": "الإجراءات", "active": "نشط", "add": "إضافة", "address": "العنوان", "admin": "المدير", "alert": "تنبيه", "all": "كل", "amount": "المبلغ", "annual": "سنوي", "app": "التطبيق", "appearance": "المظهر", "approval": "الموافقة", "approved": "موافق عليه", "attendance": "الحضور", "audit": "التدقيق", "backup": "النسخ الاحتياطي", "balance": "الرصيد", "bank": "البنك", "barcode": "الباركود", "basic": "أساسي", "biller": "المحرر", "billers": "المحررون", "billing": "الفوترة", "brand": "العلامة", "branding": "الهوية", "brands": "العلامات", "business": "الأعمال", "button": "الزر", "cancel": "إلغاء", "cancelled": "ملغي", "card": "بطاقة", "cash": "نقد", "category": "الفئة", "categories": "الفئات", "change": "تغيير", "check": "فحص", "city": "المدينة", "clear": "مسح", "close": "إغلاق", "code": "الرمز", "color": "اللون", "compact": "مضغوط", "companies": "الشركات", "company": "الشركة", "completed": "مكتمل", "config": "الإعداد", "configure": "تكوين", "contact": "التواصل", "content": "المحتوى", "control": "التحكم", "cost": "التكلفة", "country": "الدولة", "coupon": "الكوبون", "create": "إنشاء", "created": "تم الإنشاء", "currency": "العملة", "current": "الحالي", "customer": "العميل", "customers": "العملاء", "custom": "مخصص", "dashboard": "لوحة التحكم", "data": "البيانات", "date": "التاريخ", "daily": "يومي", "dark": "داكن", "default": "افتراضي", "delete": "حذف", "delivery": "التسليم", "department": "القسم", "departments": "الأقسام", "description": "الوصف", "details": "التفاصيل", "discount": "الخصم", "domain": "النطاق", "due": "المستحق", "edit": "تعديل", "editable": "قابل للتعديل", "email": "البريد", "employee": "الموظف", "employees": "الموظفون", "enable": "تفعيل", "enabled": "مفعل", "end": "النهاية", "enter": "أدخل", "expense": "المصروف", "expenses": "المصروفات", "expired": "منتهي", "export": "تصدير", "field": "الحقل", "fields": "الحقول", "filter": "فلتر", "filters": "الفلاتر", "finance": "المالية", "financial": "مالي", "flow": "التدفق", "footer": "التذييل", "full": "كامل", "general": "عام", "gift": "هدية", "grand": "الإجمالي", "growth": "النمو", "header": "الرأس", "hero": "الرئيسي", "holiday": "عطلة", "holidays": "العطلات", "homepage": "الصفحة الرئيسية", "hours": "الساعات", "hrm": "الموارد البشرية", "image": "الصورة", "import": "استيراد", "inactive": "غير نشط", "income": "الدخل", "information": "المعلومات", "insert": "إدراج", "integrations": "التكاملات", "inventory": "المخزون", "invoice": "الفاتورة", "item": "الصنف", "items": "الأصناف", "language": "اللغة", "last": "الأخير", "leave": "إجازة", "leaves": "الإجازات", "light": "فاتح", "links": "الروابط", "loading": "جاري التحميل", "localization": "التوطين", "login": "تسجيل الدخول", "logout": "تسجيل الخروج", "low": "منخفض", "manage": "إدارة", "maintenance": "الصيانة", "method": "الطريقة", "methods": "الطرق", "mobile": "الجوال", "mode": "الوضع", "money": "المال", "monthly": "شهري", "name": "الاسم", "new": "جديد", "next": "التالي", "no": "لا يوجد", "note": "ملاحظة", "notification": "الإشعار", "notifications": "الإشعارات", "number": "الرقم", "on": "تشغيل", "opening": "الفتح", "order": "الطلب", "orders": "الطلبات", "other": "أخرى", "overview": "نظرة عامة", "page": "الصفحة", "paid": "مدفوع", "password": "كلمة المرور", "payment": "الدفع", "payments": "المدفوعات", "payroll": "الرواتب", "pending": "معلق", "permission": "الصلاحية", "permissions": "الصلاحيات", "phone": "الهاتف", "plan": "الخطة", "position": "المنصب", "prev": "السابق", "price": "السعر", "print": "طباعة", "printer": "الطابعة", "product": "المنتج", "products": "المنتجات", "profile": "الملف", "profit": "الربح", "purchase": "الشراء", "purchases": "المشتريات", "push": "دفع", "qty": "الكمية", "quantity": "الكمية", "quotation": "عرض السعر", "range": "النطاق", "receipt": "الإيصال", "received": "المستلم", "recipient": "المستلم", "reference": "المرجع", "refresh": "تحديث", "refund": "استرداد", "refunded": "تم الاسترداد", "registered": "مسجل", "reject": "رفض", "rejected": "مرفوض", "report": "تقرير", "reports": "التقارير", "request": "الطلب", "reset": "إعادة ضبط", "return": "إرجاع", "returned": "مرتجع", "revenue": "الإيراد", "role": "الدور", "roles": "الأدوار", "row": "صف", "rows": "صفوف", "sale": "بيع", "sales": "المبيعات", "save": "حفظ", "scan": "مسح", "scanner": "الماسح", "search": "بحث", "section": "القسم", "security": "الأمان", "select": "اختر", "selected": "محدد", "send": "إرسال", "settings": "الإعدادات", "shipping": "الشحن", "show": "إظهار", "sidebar": "الشريط الجانبي", "slug": "الرابط", "social": "اجتماعي", "start": "البداية", "state": "الولاية", "statement": "الكشف", "status": "الحالة", "stock": "المخزون", "store": "المتجر", "stores": "المتاجر", "sub": "فرعي", "subscription": "الاشتراك", "subscriptions": "الاشتراكات", "subtotal": "المجموع الفرعي", "supplier": "المورد", "suppliers": "الموردون", "symbol": "الرمز", "system": "النظام", "tax": "الضريبة", "terms": "الشروط", "text": "النص", "theme": "السمة", "time": "الوقت", "timezone": "المنطقة الزمنية", "title": "العنوان", "to": "إلى", "today": "اليوم", "total": "الإجمالي", "transaction": "المعاملة", "transactions": "المعاملات", "transfer": "النقل", "type": "النوع", "unit": "الوحدة", "units": "الوحدات", "unread": "غير مقروء", "update": "تحديث", "upload": "رفع", "user": "المستخدم", "users": "المستخدمون", "value": "القيمة", "vat": "VAT", "view": "عرض", "void": "إبطال", "warehouse": "المستودع", "warehouses": "المستودعات", "warranty": "الضمان", "warranties": "الضمانات", "website": "الموقع", "weekly": "أسبوعي", "work": "العمل", "year": "السنة", "zip": "الرمز البريدي"
  },
  "ru-RU": {
    "account": "счёт",
    "accounts": "счета",
    "action": "действие",
    "actions": "действия",
    "active": "активно",
    "add": "добавить",
    "address": "адрес",
    "admin": "админ",
    "alert": "уведомление",
    "all": "все",
    "amount": "сумма",
    "annual": "годовой",
    "app": "приложение",
    "appearance": "внешний вид",
    "approval": "одобрение",
    "approved": "одобрено",
    "attendance": "посещаемость",
    "audit": "аудит",
    "backup": "резервная копия",
    "balance": "баланс",
    "bank": "банк",
    "barcode": "штрихкод",
    "basic": "основной",
    "biller": "биллер",
    "billers": "биллеры",
    "billing": "биллинг",
    "brand": "бренд",
    "branding": "брендинг",
    "brands": "бренды",
    "business": "бизнес",
    "button": "кнопка",
    "cancel": "отмена",
    "cancelled": "отменено",
    "card": "карта",
    "cash": "наличные",
    "category": "категория",
    "categories": "категории",
    "change": "изменить",
    "check": "проверить",
    "city": "город",
    "clear": "очистить",
    "close": "закрыть",
    "code": "код",
    "color": "цвет",
    "compact": "компактный",
    "companies": "компании",
    "company": "компания",
    "completed": "завершено",
    "config": "конфиг",
    "configure": "настроить",
    "contact": "контакт",
    "content": "контент",
    "control": "управление",
    "cost": "стоимость",
    "country": "страна",
    "coupon": "купон",
    "create": "создать",
    "created": "создано",
    "currency": "валюта",
    "current": "текущий",
    "customer": "клиент",
    "customers": "клиенты",
    "custom": "пользовательский",
    "dashboard": "панель",
    "data": "данные",
    "date": "дата",
    "daily": "ежедневно",
    "dark": "тёмный",
    "default": "по умолчанию",
    "delete": "удалить",
    "delivery": "доставка",
    "department": "отдел",
    "departments": "отделы",
    "description": "описание",
    "details": "детали",
    "discount": "скидка",
    "domain": "домен",
    "due": "к оплате",
    "edit": "редактировать",
    "editable": "редактируемый",
    "email": "email",
    "employee": "сотрудник",
    "employees": "сотрудники",
    "enable": "включить",
    "enabled": "включено",
    "end": "конец",
    "enter": "ввести",
    "expense": "расход",
    "expenses": "расходы",
    "expired": "истёкший",
    "export": "экспорт",
    "field": "поле",
    "fields": "поля",
    "filter": "фильтр",
    "filters": "фильтры",
    "finance": "финансы",
    "financial": "финансовый",
    "flow": "поток",
    "footer": "футер",
    "full": "полный",
    "general": "общий",
    "gift": "подарок",
    "grand": "крупный",
    "growth": "рост",
    "header": "хедер",
    "hero": "герой",
    "holiday": "праздник",
    "holidays": "праздники",
    "homepage": "главная",
    "hours": "часы",
    "hrm": "HRM",
    "image": "изображение",
    "import": "импорт",
    "inactive": "неактивно",
    "income": "доход",
    "information": "информация",
    "insert": "вставить",
    "integrations": "интеграции",
    "inventory": "инвентарь",
    "invoice": "счёт",
    "item": "товар",
    "items": "товары",
    "language": "язык",
    "last": "последний",
    "leave": "отпуск",
    "leaves": "отпуска",
    "light": "светлый",
    "links": "ссылки",
    "loading": "загрузка",
    "localization": "локализация",
    "login": "вход",
    "logout": "выход",
    "low": "низкий",
    "manage": "управлять",
    "maintenance": "обслуживание",
    "method": "метод",
    "methods": "методы",
    "mobile": "мобильный",
    "mode": "режим",
    "money": "деньги",
    "monthly": "ежемесячный",
    "name": "название",
    "new": "новый",
    "next": "далее",
    "no": "нет",
    "note": "заметка",
    "notification": "уведомление",
    "notifications": "уведомления",
    "number": "номер",
    "on": "вкл",
    "opening": "открытие",
    "order": "заказ",
    "orders": "заказы",
    "other": "другой",
    "overview": "обзор",
    "page": "страница",
    "paid": "оплачено",
    "password": "пароль",
    "payment": "платёж",
    "payments": "платежи",
    "payroll": "зарплата",
    "pending": "ожидает",
    "permission": "разрешение",
    "permissions": "разрешения",
    "phone": "телефон",
    "plan": "план",
    "position": "позиция",
    "prev": "назад",
    "price": "цена",
    "print": "печать",
    "printer": "принтер",
    "product": "товар",
    "products": "товары",
    "profile": "профиль",
    "profit": "прибыль",
    "purchase": "покупка",
    "purchases": "покупки",
    "push": "push",
    "qty": "кол-во",
    "quantity": "количество",
    "quotation": "предложение",
    "range": "диапазон",
    "receipt": "чек",
    "received": "получено",
    "recipient": "получатель",
    "reference": "ссылка",
    "refresh": "обновить",
    "refund": "возврат",
    "refunded": "возвращено",
    "registered": "зарегистрировано",
    "reject": "отклонить",
    "rejected": "отклонено",
    "report": "отчёт",
    "reports": "отчёты",
    "request": "запрос",
    "reset": "сброс",
    "return": "возврат",
    "returned": "возвращено",
    "revenue": "выручка",
    "role": "роль",
    "roles": "роли",
    "row": "строка",
    "rows": "строки",
    "sale": "продажа",
    "sales": "продажи",
    "save": "сохранить",
    "scan": "сканировать",
    "scanner": "сканер",
    "search": "поиск",
    "section": "раздел",
    "security": "безопасность",
    "select": "выбрать",
    "selected": "выбрано",
    "send": "отправить",
    "settings": "настройки",
    "shipping": "доставка",
    "show": "показать",
    "sidebar": "сайдбар",
    "slug": "слаг",
    "social": "социальный",
    "start": "начало",
    "state": "состояние",
    "statement": "выписка",
    "status": "статус",
    "stock": "склад",
    "store": "магазин",
    "stores": "магазины",
    "sub": "под",
    "subscription": "подписка",
    "subscriptions": "подписки",
    "subtotal": "подытог",
    "supplier": "поставщик",
    "suppliers": "поставщики",
    "symbol": "символ",
    "system": "система",
    "tax": "налог",
    "terms": "условия",
    "text": "текст",
    "theme": "тема",
    "time": "время",
    "timezone": "часовой пояс",
    "title": "заголовок",
    "to": "к",
    "today": "сегодня",
    "total": "итого",
    "transaction": "транзакция",
    "transactions": "транзакции",
    "transfer": "перевод",
    "type": "тип",
    "unit": "единица",
    "units": "единицы",
    "unread": "непрочитано",
    "update": "обновить",
    "upload": "загрузить",
    "user": "пользователь",
    "users": "пользователи",
    "value": "значение",
    "vat": "НДС",
    "view": "просмотр",
    "void": "аннулировать",
    "warehouse": "склад",
    "warehouses": "склады",
    "warranty": "гарантия",
    "warranties": "гарантии",
    "website": "сайт",
    "weekly": "еженедельный",
    "work": "работа",
    "year": "год",
    "zip": "индекс"
  }
};

const EXTRA_TRANSLATIONS = {
  "fr-EU": {
    "Save Settings": "Enregistrer les paramètres",
    "Saving...": "Enregistrement...",
    "Settings Menu": "Menu des paramètres",
    "Current Section": "Section actuelle",
    "Config Fields": "Champs de configuration",
    "View Only": "Lecture seule",
    "Business Information": "Informations de l'entreprise",
    "Basic business details shown across invoices, receipts and reports.": "Détails de l'entreprise affichés sur les factures, reçus et rapports.",
    "Control company profile, localization, billing and notification defaults.": "Contrôler le profil, la localisation, la facturation et les notifications.",
    "Company Name": "Nom de l'entreprise",
    "Business Email": "Email professionnel",
    "Business Phone": "Téléphone professionnel",
    "Business Address": "Adresse professionnelle",
    "Primary Color": "Couleur principale",
    "Invoice Footer Text": "Texte de pied de facture",
    "Footer Text": "Texte du pied de page",
    "All Status": "Tous les statuts",
    "Loading categories…": "Chargement des catégories…",
    "No categories found": "Aucune catégorie trouvée",
    "Quick view of the category information.": "Aperçu rapide des informations de catégorie.",
    "Create a new category entry.": "Créer une nouvelle catégorie.",
    "Update the category information.": "Mettre à jour les informations de catégorie.",
    "Category details": "Détails de la catégorie",
    "Edit category": "Modifier la catégorie",
    "Add category": "Ajouter une catégorie",
    "Barcode Generator": "Générateur de code-barres",
    "Print Barcode Generator": "Générateur d'impression de code-barres",
    "Choose Store": "Choisir un magasin",
    "Search product by code / SKU / name": "Rechercher un produit par code / SKU / nom",
    "Add": "Ajouter",
    "Store": "Magasin",
    "Product": "Produit",
    "Item Code": "Code article"
  },
  "hi-IN": {
    "Save Settings": "सेटिंग्स सेव करें",
    "Saving...": "सेव हो रहा है...",
    "Settings Menu": "सेटिंग्स मेनू",
    "Current Section": "वर्तमान सेक्शन",
    "Config Fields": "कॉन्फ़िग फ़ील्ड",
    "View Only": "केवल देखें",
    "Business Information": "व्यापार जानकारी",
    "Basic business details shown across invoices, receipts and reports.": "इनवॉइस, रसीद और रिपोर्ट में दिखाई जाने वाली बेसिक व्यापार जानकारी।",
    "Control company profile, localization, billing and notification defaults.": "कंपनी प्रोफ़ाइल, लोकलाइज़ेशन, बिलिंग और नोटिफिकेशन डिफ़ॉल्ट नियंत्रित करें।",
    "Company Name": "कंपनी नाम",
    "Business Email": "व्यापार ईमेल",
    "Business Phone": "व्यापार फोन",
    "Business Address": "व्यापार पता",
    "Primary Color": "मुख्य रंग",
    "Invoice Footer Text": "इनवॉइस फुटर टेक्स्ट",
    "Footer Text": "फुटर टेक्स्ट",
    "All Status": "सभी स्थिति",
    "Loading categories…": "श्रेणियां लोड हो रही हैं…",
    "No categories found": "कोई श्रेणी नहीं मिली",
    "Quick view of the category information.": "श्रेणी जानकारी का त्वरित दृश्य।",
    "Create a new category entry.": "नई श्रेणी एंट्री बनाएं।",
    "Update the category information.": "श्रेणी जानकारी अपडेट करें।",
    "Category details": "श्रेणी विवरण",
    "Edit category": "श्रेणी संपादित करें",
    "Add category": "श्रेणी जोड़ें",
    "Barcode Generator": "बारकोड जनरेटर",
    "Print Barcode Generator": "बारकोड प्रिंट जनरेटर",
    "Choose Store": "स्टोर चुनें",
    "Search product by code / SKU / name": "कोड / SKU / नाम से उत्पाद खोजें",
    "Add": "जोड़ें",
    "Store": "स्टोर",
    "Product": "उत्पाद",
    "Item Code": "आइटम कोड"
  },
  "ar-AE": {
    "Save Settings": "حفظ الإعدادات",
    "Saving...": "جاري الحفظ...",
    "Settings Menu": "قائمة الإعدادات",
    "Current Section": "القسم الحالي",
    "Config Fields": "حقول الإعداد",
    "View Only": "عرض فقط",
    "Business Information": "معلومات الأعمال",
    "Basic business details shown across invoices, receipts and reports.": "تفاصيل الأعمال الأساسية المعروضة في الفواتير والإيصالات والتقارير.",
    "Control company profile, localization, billing and notification defaults.": "التحكم في ملف الشركة والتوطين والفوترة وإعدادات الإشعارات الافتراضية.",
    "Company Name": "اسم الشركة",
    "Business Email": "بريد العمل",
    "Business Phone": "هاتف العمل",
    "Business Address": "عنوان العمل",
    "Primary Color": "اللون الأساسي",
    "Invoice Footer Text": "نص تذييل الفاتورة",
    "Footer Text": "نص التذييل",
    "All Status": "كل الحالات",
    "Loading categories…": "جاري تحميل الفئات…",
    "No categories found": "لم يتم العثور على فئات",
    "Quick view of the category information.": "عرض سريع لمعلومات الفئة.",
    "Create a new category entry.": "إنشاء إدخال فئة جديد.",
    "Update the category information.": "تحديث معلومات الفئة.",
    "Category details": "تفاصيل الفئة",
    "Edit category": "تعديل الفئة",
    "Add category": "إضافة فئة",
    "Barcode Generator": "مولد الباركود",
    "Print Barcode Generator": "مولد طباعة الباركود",
    "Choose Store": "اختر المتجر",
    "Search product by code / SKU / name": "ابحث عن المنتج بالكود / SKU / الاسم",
    "Add": "إضافة",
    "Store": "المتجر",
    "Product": "المنتج",
    "Item Code": "رمز الصنف"
  },
  "ru-RU": {
    "Save Settings": "Сохранить настройки",
    "Saving...": "Сохранение...",
    "Settings Menu": "Меню настроек",
    "Current Section": "Текущий раздел",
    "Config Fields": "Поля конфигурации",
    "View Only": "Только просмотр",
    "Business Information": "Информация о бизнесе",
    "Basic business details shown across invoices, receipts and reports.": "Основные данные бизнеса, отображаемые в счетах, чеках и отчётах.",
    "Control company profile, localization, billing and notification defaults.": "Управление профилем компании, локализацией, биллингом и настройками уведомлений.",
    "Company Name": "Название компании",
    "Business Email": "Рабочий email",
    "Business Phone": "Рабочий телефон",
    "Business Address": "Адрес бизнеса",
    "Primary Color": "Основной цвет",
    "Invoice Footer Text": "Текст футера счёта",
    "Footer Text": "Текст футера",
    "All Status": "Все статусы",
    "Loading categories…": "Загрузка категорий…",
    "No categories found": "Категории не найдены",
    "Quick view of the category information.": "Быстрый просмотр информации о категории.",
    "Create a new category entry.": "Создать новую категорию.",
    "Update the category information.": "Обновить информацию о категории.",
    "Category details": "Детали категории",
    "Edit category": "Редактировать категорию",
    "Add category": "Добавить категорию",
    "Barcode Generator": "Генератор штрихкода",
    "Print Barcode Generator": "Генератор печати штрихкода",
    "Choose Store": "Выберите магазин",
    "Search product by code / SKU / name": "Поиск товара по коду / SKU / названию",
    "Add": "Добавить",
    "Store": "Магазин",
    "Product": "Товар",
    "Item Code": "Код товара"
  }
};

const STABLE_PAGE_TRANSLATIONS = {
  "fr-EU": {
    "My Profile": "Mon profil",
    "Update your account information, avatar and password.": "Mettez à jour les informations de votre compte, votre avatar et votre mot de passe.",
    "Profile Information": "Informations du profil",
    "Full Name": "Nom complet",
    "Full Name *": "Nom complet *",
    "Email *": "Email *",
    "Phone": "Téléphone",
    "Role": "Rôle",
    "User ID": "ID utilisateur",
    "Company": "Entreprise",
    "Status": "Statut",
    "Save Profile": "Enregistrer le profil",
    "Change Password": "Changer le mot de passe",
    "Current Password": "Mot de passe actuel",
    "New Password": "Nouveau mot de passe",
    "Confirm Password": "Confirmer le mot de passe",
    "Update Password": "Mettre à jour le mot de passe",
    "Cancel": "Annuler",
    "Save": "Enregistrer",
    "Select": "Sélectionner",
    "Permission": "Permission",
    "Editable": "Modifiable",
    "Settings saved successfully": "Paramètres enregistrés avec succès",
    "Settings reset successfully": "Paramètres réinitialisés avec succès",
    "Failed to load settings": "Échec du chargement des paramètres",
    "Failed to save settings": "Échec de l'enregistrement des paramètres",
    "Failed to reset settings": "Échec de la réinitialisation des paramètres",
    "You do not have permission to update settings": "Vous n'avez pas l'autorisation de modifier les paramètres",
    "You do not have permission to reset settings": "Vous n'avez pas l'autorisation de réinitialiser les paramètres",
    "Reset this settings page to default values?": "Réinitialiser cette page de paramètres aux valeurs par défaut ?"
  },
  "hi-IN": {
    "My Profile": "मेरा प्रोफ़ाइल",
    "Update your account information, avatar and password.": "अपनी अकाउंट जानकारी, अवतार और पासवर्ड अपडेट करें।",
    "Profile Information": "प्रोफ़ाइल जानकारी",
    "Full Name": "पूरा नाम",
    "Full Name *": "पूरा नाम *",
    "Email *": "ईमेल *",
    "Phone": "फोन",
    "Role": "भूमिका",
    "User ID": "यूज़र ID",
    "Company": "कंपनी",
    "Status": "स्थिति",
    "Save Profile": "प्रोफ़ाइल सेव करें",
    "Change Password": "पासवर्ड बदलें",
    "Current Password": "वर्तमान पासवर्ड",
    "New Password": "नया पासवर्ड",
    "Confirm Password": "पासवर्ड पुष्टि करें",
    "Update Password": "पासवर्ड अपडेट करें",
    "Cancel": "रद्द करें",
    "Save": "सेव करें",
    "Select": "चुनें",
    "Permission": "अनुमति",
    "Editable": "संपादन योग्य",
    "Settings saved successfully": "सेटिंग्स सफलतापूर्वक सेव हुईं",
    "Settings reset successfully": "सेटिंग्स सफलतापूर्वक रीसेट हुईं",
    "Failed to load settings": "सेटिंग्स लोड करने में विफल",
    "Failed to save settings": "सेटिंग्स सेव करने में विफल",
    "Failed to reset settings": "सेटिंग्स रीसेट करने में विफल",
    "You do not have permission to update settings": "आपके पास सेटिंग्स अपडेट करने की अनुमति नहीं है",
    "You do not have permission to reset settings": "आपके पास सेटिंग्स रीसेट करने की अनुमति नहीं है",
    "Reset this settings page to default values?": "क्या इस सेटिंग पेज को डिफ़ॉल्ट मानों पर रीसेट करना है?"
  },
  "ar-AE": {
    "My Profile": "ملفي الشخصي",
    "Update your account information, avatar and password.": "حدّث معلومات حسابك والصورة وكلمة المرور.",
    "Profile Information": "معلومات الملف الشخصي",
    "Full Name": "الاسم الكامل",
    "Full Name *": "الاسم الكامل *",
    "Email *": "البريد الإلكتروني *",
    "Phone": "الهاتف",
    "Role": "الدور",
    "User ID": "معرّف المستخدم",
    "Company": "الشركة",
    "Status": "الحالة",
    "Save Profile": "حفظ الملف الشخصي",
    "Change Password": "تغيير كلمة المرور",
    "Current Password": "كلمة المرور الحالية",
    "New Password": "كلمة المرور الجديدة",
    "Confirm Password": "تأكيد كلمة المرور",
    "Update Password": "تحديث كلمة المرور",
    "Cancel": "إلغاء",
    "Save": "حفظ",
    "Select": "اختر",
    "Permission": "الصلاحية",
    "Editable": "قابل للتعديل",
    "Settings saved successfully": "تم حفظ الإعدادات بنجاح",
    "Settings reset successfully": "تمت إعادة ضبط الإعدادات بنجاح",
    "Failed to load settings": "فشل تحميل الإعدادات",
    "Failed to save settings": "فشل حفظ الإعدادات",
    "Failed to reset settings": "فشل إعادة ضبط الإعدادات",
    "You do not have permission to update settings": "ليس لديك صلاحية تحديث الإعدادات",
    "You do not have permission to reset settings": "ليس لديك صلاحية إعادة ضبط الإعدادات",
    "Reset this settings page to default values?": "هل تريد إعادة ضبط صفحة الإعدادات إلى القيم الافتراضية؟"
  },
  "ru-RU": {
    "My Profile": "Мой профиль",
    "Update your account information, avatar and password.": "Обновите информацию аккаунта, аватар и пароль.",
    "Profile Information": "Информация профиля",
    "Full Name": "Полное имя",
    "Full Name *": "Полное имя *",
    "Email *": "Email *",
    "Phone": "Телефон",
    "Role": "Роль",
    "User ID": "ID пользователя",
    "Company": "Компания",
    "Status": "Статус",
    "Save Profile": "Сохранить профиль",
    "Change Password": "Изменить пароль",
    "Current Password": "Текущий пароль",
    "New Password": "Новый пароль",
    "Confirm Password": "Подтвердить пароль",
    "Update Password": "Обновить пароль",
    "Cancel": "Отмена",
    "Save": "Сохранить",
    "Select": "Выбрать",
    "Permission": "Разрешение",
    "Editable": "Можно редактировать",
    "Settings saved successfully": "Настройки успешно сохранены",
    "Settings reset successfully": "Настройки успешно сброшены",
    "Failed to load settings": "Не удалось загрузить настройки",
    "Failed to save settings": "Не удалось сохранить настройки",
    "Failed to reset settings": "Не удалось сбросить настройки",
    "You do not have permission to update settings": "У вас нет разрешения обновлять настройки",
    "You do not have permission to reset settings": "У вас нет разрешения сбрасывать настройки",
    "Reset this settings page to default values?": "Сбросить эту страницу настроек к значениям по умолчанию?"
  }
};

const escapeRegExp = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildReverseTranslations = () => {
  const exact = new Map();
  const phrases = [];

  const addPair = (source, translated) => {
    const sourceText = String(source || "").trim();
    const translatedText = String(translated || "").trim();
    if (!sourceText) return;
    exact.set(sourceText, sourceText);
    if (translatedText) {
      exact.set(translatedText, sourceText);
      const sourceLower = sourceText.toLowerCase();
      const translatedLower = translatedText.toLowerCase();
      const createsSubstringLoop = sourceLower.includes(translatedLower) || translatedLower.includes(sourceLower);
      if (translatedText !== sourceText && translatedText.length >= 2 && !createsSubstringLoop) {
        phrases.push([translatedText, sourceText]);
      }
    }
  };

  [TRANSLATIONS, EXTRA_TRANSLATIONS, STABLE_PAGE_TRANSLATIONS].forEach((group) => {
    Object.values(group || {}).forEach((map) => {
      Object.entries(map || {}).forEach(([source, translated]) => addPair(source, translated));
    });
  });

  Object.values(LOOSE_TRANSLATIONS || {}).forEach((map) => {
    Object.entries(map || {}).forEach(([source, translated]) => addPair(source, translated));
  });

  phrases.sort((a, b) => b[0].length - a[0].length);
  return { exact, phrases };
};

const REVERSE_TRANSLATIONS = buildReverseTranslations();

const canonicalizeDomCore = (value = "") => {
  const core = String(value || "").trim();
  if (!core) return core;

  const exact = REVERSE_TRANSLATIONS.exact.get(core);
  if (exact) return exact;

  const recoveredProfileLoop = core.replace(/\bProfilee{2,}\b/g, "Profile");
  if (recoveredProfileLoop !== core) return recoveredProfileLoop;

  let canonical = core;
  let changed = false;

  REVERSE_TRANSLATIONS.phrases.forEach(([translated, source]) => {
    if (!translated || translated === source || !canonical.includes(translated)) return;
    canonical = canonical.replace(new RegExp(escapeRegExp(translated), "g"), source);
    changed = true;
  });

  return changed ? canonical : core;
};

const hasKnownTranslationSource = (value = "") => {
  const core = String(value || "").trim();
  if (!core) return false;
  if (REVERSE_TRANSLATIONS.exact.has(core)) return true;
  return canonicalizeDomCore(core) !== core;
};


const skipTranslationCandidate = (value = "") => {
  const text = String(value || "").trim();
  if (!text) return true;
  if (!/[A-Za-z]/.test(text) && !hasKnownTranslationSource(text)) return true;
  if (text.length > 160) return true;
  if (/@|https?:\/\/|www\.|^\+?\d[\d\s().-]+$/.test(text)) return true;
  if (/^#[0-9a-f]{3,8}$/i.test(text)) return true;
  return false;
};

const translateLooseText = (value, language) => {
  const code = language?.languageCode;
  const wordMap = LOOSE_TRANSLATIONS[code];
  if (!wordMap || skipTranslationCandidate(value)) return value;

  let changed = false;
  const replaced = String(value).replace(/\b[A-Za-z][A-Za-z0-9]*\b/g, (token) => {
    const lookup = wordMap[token] || wordMap[token.toLowerCase()];
    if (!lookup) return token;
    changed = true;
    return lookup;
  });

  return changed ? replaced : value;
};

const translateDomString = (value, language) => {
  if (value === null || value === undefined) return value;
  const raw = String(value);
  const prefix = raw.match(/^\s*/)?.[0] || "";
  const suffix = raw.match(/\s*$/)?.[0] || "";
  const core = raw.trim();
  if (!core) return raw;
  const sourceCore = canonicalizeDomCore(core);
  return `${prefix}${translateText(sourceCore, language)}${suffix}`;
};

const SKIP_DOM_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "TEXTAREA"]);

const shouldSkipElement = (element) => {
  if (!element || SKIP_DOM_TAGS.has(element.tagName)) return true;
  if (element.closest?.("[data-no-translate], .notranslate, script, style, noscript, code, pre")) return true;
  return false;
};

const translateElementAttribute = (element, attr, language) => {
  if (!element.hasAttribute(attr)) return;
  const originalAttr = `data-zensoft-i18n-original-${attr}`;
  const translatedAttr = `data-zensoft-i18n-translated-${attr}`;
  const current = element.getAttribute(attr) || "";
  const previousTranslated = element.getAttribute(translatedAttr) || "";
  let original = element.getAttribute(originalAttr) || "";

  const canonicalStored = original ? canonicalizeDomCore(original) : "";
  const canonicalCurrent = canonicalizeDomCore(current);

  if (!original || canonicalStored !== original || (current !== original && current !== previousTranslated)) {
    original = canonicalCurrent || canonicalStored || current;
    element.setAttribute(originalAttr, original);
  } else {
    original = canonicalStored || original;
    element.setAttribute(originalAttr, original);
  }

  const translated = translateDomString(original, language);
  if (current !== translated) element.setAttribute(attr, translated);
  element.setAttribute(translatedAttr, translated);
};

const translateTextNode = (node, language) => {
  const parent = node.parentElement;
  if (!parent || shouldSkipElement(parent)) return;
  const current = node.nodeValue || "";
  if (!current.trim()) return;

  const previousTranslated = node.__zensoftI18nTranslated || "";
  let original = node.__zensoftI18nOriginal || "";
  const canonicalStored = original ? canonicalizeDomCore(original) : "";
  const canonicalCurrent = canonicalizeDomCore(current);

  if (skipTranslationCandidate(current) && !canonicalStored) return;

  if (!original || canonicalStored !== original || (current !== original && current !== previousTranslated)) {
    original = canonicalCurrent || canonicalStored || current;
    node.__zensoftI18nOriginal = original;
  } else {
    original = canonicalStored || original;
    node.__zensoftI18nOriginal = original;
  }

  const translated = translateDomString(original, language);
  if (current !== translated) node.nodeValue = translated;
  node.__zensoftI18nTranslated = translated;
};

const translateElementTree = (root, language) => {
  if (typeof document === "undefined" || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.parentElement && !shouldSkipElement(node.parentElement)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  textNodes.forEach((node) => translateTextNode(node, language));

  const elements = root.querySelectorAll?.("[placeholder], [title], [aria-label]") || [];
  elements.forEach((element) => {
    if (shouldSkipElement(element)) return;
    ["placeholder", "title", "aria-label"].forEach((attr) => translateElementAttribute(element, attr, language));
  });
};

const LanguageContext = createContext(null);

const normalizeLanguageValue = (value = "") => String(value || "").trim();

const getStoredLanguageCode = () => {
  if (typeof window === "undefined") return "";
  return normalizeLanguageValue(window.localStorage.getItem(STORAGE_KEY));
};

export const findLanguage = (languages = DEFAULT_LANGUAGES, value = "") => {
  const target = normalizeLanguageValue(value).toLowerCase();
  if (!target) return languages[0] || DEFAULT_LANGUAGES[0];

  return (
    languages.find((language) => language.languageCode.toLowerCase() === target) ||
    languages.find((language) => language.settingsLabel.toLowerCase() === target) ||
    languages.find((language) => language.languageName.toLowerCase() === target) ||
    languages.find((language) => language.countryCode.toLowerCase() === target) ||
    languages.find((language) => (language.aliases || []).some((alias) => alias.toLowerCase() === target)) ||
    languages[0] ||
    DEFAULT_LANGUAGES[0]
  );
};

const getTranslationMap = (language) => ({
  ...(TRANSLATIONS[language?.languageCode] || TRANSLATIONS[language?.locale] || {}),
  ...(EXTRA_TRANSLATIONS[language?.languageCode] || EXTRA_TRANSLATIONS[language?.locale] || {}),
  ...(STABLE_PAGE_TRANSLATIONS[language?.languageCode] || STABLE_PAGE_TRANSLATIONS[language?.locale] || {}),
});

export const translateText = (text, language) => {
  if (text === null || text === undefined) return text;
  const value = String(text);
  const sourceValue = canonicalizeDomCore(value);
  const map = getTranslationMap(language);
  return map[sourceValue] || translateLooseText(sourceValue, language);
};

export function LanguageProvider({ children }) {
  const [languages] = useState(DEFAULT_LANGUAGES);
  const [selectedLanguageCode, setSelectedLanguageCode] = useState(() => getStoredLanguageCode() || "en-BD");
  const [loading, setLoading] = useState(false);

  const selectedLanguage = useMemo(
    () => findLanguage(languages, selectedLanguageCode),
    [languages, selectedLanguageCode]
  );

  const t = useCallback((text) => translateText(text, selectedLanguage), [selectedLanguage]);

  const applyLanguage = useCallback((value) => {
    const language = findLanguage(languages, value);
    setSelectedLanguageCode(language.languageCode);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, language.languageCode);
      document.documentElement.lang = language.locale || language.languageCode;
      document.documentElement.dir = language.direction || "ltr";
      window.dispatchEvent(
        new CustomEvent("zensoft:language-changed", {
          detail: { languageCode: language.languageCode, language },
        })
      );
    }

    return language;
  }, [languages]);

  useEffect(() => {
    let isActive = true;

    const loadLanguageState = async () => {
      try {
        setLoading(true);
        const storedCode = getStoredLanguageCode();
        let backendLanguage = "";

        if (isAuthenticated()) {
          backendLanguage = await getLanguagePreference();
        }

        if (isActive) applyLanguage(storedCode || backendLanguage || "en-BD");
      } catch (_error) {
        if (isActive) applyLanguage(getStoredLanguageCode() || selectedLanguageCode || "en-BD");
      } finally {
        if (isActive) setLoading(false);
      }
    };

    loadLanguageState();

    return () => {
      isActive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLanguage = useCallback(async (value) => {
    const language = applyLanguage(value);

    try {
      if (isAuthenticated()) {
        await saveLanguagePreference(language.settingsLabel);
      }
    } catch (_error) {
      // Keep the local selection even if the backend preference save is unavailable.
    }

    return language;
  }, [applyLanguage]);

  const setLanguageByCountry = useCallback(async (countryCode) => {
    const language = languages.find((item) => item.countryCode === String(countryCode || "").toUpperCase()) || languages[0];
    return setLanguage(language.languageCode);
  }, [languages, setLanguage]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__zensoftLanguageState = {
      selectedLanguage,
      selectedLanguageCode: selectedLanguage.languageCode,
      languages,
      t,
    };
  }, [languages, selectedLanguage, t]);


  // Stable i18n mode: do not mutate the whole DOM.
  // Components/pages should use t("English source text") directly.
  // This avoids old translated text being translated again when switching languages.

  const value = useMemo(
    () => ({
      languages,
      selectedLanguage,
      selectedLanguageCode: selectedLanguage.languageCode,
      loading,
      setLanguage,
      setLanguageByCountry,
      t,
    }),
    [languages, selectedLanguage, loading, setLanguage, setLanguageByCountry, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}
