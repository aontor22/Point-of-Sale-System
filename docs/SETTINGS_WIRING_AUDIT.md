# Settings Wiring Audit — Zensoft POS

Audit date: 2026-07-26
Source reviewed: `settings-wiring-guide(1).md` and the complete Phase 7 project archive

## Executive result

Claude-এর guide-এ settings page count (`31`) ঠিক ছিল, কিন্তু implementation-state এবং কিছু suggested code ঠিক ছিল না। Baseline project audit-এ কয়েকটি page আগে থেকেই operational ছিল, কয়েকটি setting database-এ save হলেও normalized lowercase key-এর কারণে runtime consumer fallback value ব্যবহার করছিল, এবং কিছু sample production-এ unsafe বা incomplete ছিল।

এই update-এর পর:

| Status | Count | Meaning |
|---|---:|---|
| Fully wired | 25 | Saved setting সংশ্লিষ্ট runtime feature-এ প্রয়োগ হয় |
| Partially wired / platform-dependent | 6 | Safe অংশ wired; আলাদা engine/provider/platform capability দরকার |
| UI-only / unwired | 0 | Guide-এ উল্লিখিত কোনো page এখন সম্পূর্ণ inert নয় |
| Total | 31 | Settings UI-এর সব page audited |

Project-এর existing `src/`, `backend/src/`, `backend/scripts/`, `backend/prisma/migrations/` এবং `backend/tests/` layout অক্ষত রাখা হয়েছে। Existing feature models/routes ভাঙা হয়নি; custom-field data-এর জন্য শুধু additive nullable columns যোগ হয়েছে।

## Claude guide-এ যেগুলো ভুল বা unsafe ছিল

1. Actual POS controller হলো `backend/src/modules/pos/pos.controller.js`; guide-এর `sales/sales.controller.js` path project-এ নেই।
2. Existing Super Admin controller-এ Nodemailer/SMTP implementation ছিল না। Guide-এর sample `From` address হিসেবে recipient ব্যবহার করত, যা ভুল।
3. Settings keys database-এ normalized lowercase হয়ে save হয় (`defaultTheme` → `defaulttheme`)। Direct camelCase readers অনেক setting silently ignore করছিল। Shared normalized readers দিয়ে এটি ঠিক করা হয়েছে।
4. Public landing page authenticated `getSettingsPage()` ব্যবহার করতে পারে না। শুধু allowlisted website/analytics data ফেরত দেয় এমন public endpoint যোগ হয়েছে; SMTP, webhook বা অন্য private setting expose হয় না।
5. Guide-এর business-hours comparison server-local timezone, weekly holiday এবং overnight schedule ভুলভাবে handle করত। Runtime check এখন configured timezone ব্যবহার করে এবং overnight window support করে।
6. Maintenance check authentication-এর পরে হতে হয়। এটি existing auth middleware-এর successful user resolution-এর পরে enforce করা হয়েছে।
7. Guide-এর webhook code private/local endpoint-এ request পাঠাতে পারত। Implementation public HTTP(S), DNS-resolved public address, timeout, response-size limit এবং optional HMAC signature ব্যবহার করে।
8. `twoFactorLogin` শুধু boolean save করে real 2FA পাওয়া যায় না। Provider/OTP flow ছাড়া enable request এখন explicit `422 TWO_FACTOR_PROVIDER_REQUIRED` দেয়।
9. Custom fields “small wiring” নয়; data রাখার জন্য schema migration দরকার। Nullable JSON columns, strict payload limits এবং configured-label enforcement যোগ হয়েছে।
10. Standard browser printing শুধু print dialog খোলে; browser JavaScript নির্দিষ্ট physical printer silently select করতে পারে না। তাই `defaultPrinter`-কে মিথ্যা auto-selection হিসেবে implement করা হয়নি। [MDN `window.print()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/print)

## 31-page wiring matrix

| Section | Page | Status | Runtime effect |
|---|---|---|---|
| General | Company Profile | Fully wired | Invoice/receipt brand, contact, color ও footer |
| General | Localization | Partial | Language, timezone, core date/time, POS এবং print wired; legacy screens ধাপে ধাপে shared formatter-এ migrate করতে হবে |
| General | Business Hours | Fully wired | Timezone, weekly holiday, overnight schedule এবং after-hours sale policy backend-enforced |
| General | Invoice & Receipt | Fully wired | Invoice/receipt prefix, tax visibility ও receipt note |
| General | Notifications | Fully wired | Sale, purchase, stock alerts এবং reminder admin email preference |
| Website | SEO | Fully wired | Title, description, keywords ও robots indexing |
| Website | Theme | Fully wired | Colors, header ও homepage layout |
| Website | Homepage | Fully wired | Hero, subtitle, CTA ও demo visibility |
| Website | Social Links | Fully wired | Validated Facebook, LinkedIn, YouTube ও WhatsApp links |
| Website | Footer | Fully wired | Text, contact ও powered-by visibility |
| App | App Basic | Fully wired | App name/title, default landing, idle timeout ও dashboard refresh |
| App | App Appearance | Fully wired | Theme, sidebar default, compact tables ও animation preference |
| App | Push Notifications | Fully wired | Master toggle এবং order/payment/stock notification gates |
| App | POS Settings | Fully wired | Default POS route, hold, discount ও required-customer UI/backend enforcement |
| App | Mobile App | Fully wired | Mobile login backend gate, camera scanner, mobile receipt এবং runtime version |
| System | Security | Partial | Lockout ও password policy enforced; fake 2FA enable blocked until an OTP provider/verification flow exists |
| System | Backup | Fully wired | Existing scheduler/preferences retained and verified |
| System | Cloudinary Usage | Fully wired | Existing scoped usage/backup/image reporting retained and verified |
| System | Maintenance | Fully wired | Authenticated user gate, admin bypass policy, message/end-time response ও frontend page |
| System | Email | Fully wired | Company SMTP, encrypted stored password, correct From identity, timeout/verify এবং Save & Test |
| System | Audit Log | Fully wired | Enable/disable, action/data gates, security-event override ও retention default |
| Financial | Tax | Fully wired | Backend source of truth, inclusive/exclusive calculation এবং POS preview; old hardcoded 7.5% removed |
| Financial | Currency | Fully wired | Existing currency selection, rates, conversion ও formatting retained and verified |
| Financial | Payment Methods | Fully wired | Enabled POS methods only; backend rejects disabled methods |
| Financial | Expense | Partial | Default category, approval limit/status এবং recurring toggle gate wired; recurring-expense generation scheduler/model is not fabricated |
| Financial | Invoice Payment | Partial | Due date, overdue/late-fee display and reminder runner wired; deployment cron is required and late fee is not auto-posted as an accounting ledger charge |
| Other | Printer | Partial | Paper size/template/copies/logo/QR/auto-print wired; physical `defaultPrinter` selection remains browser/OS controlled |
| Other | Barcode | Fully wired | Symbology, prefix, SKU label ও QR toggle |
| Other | Terms & Conditions | Partial | Sale terms print on sale invoice; project has no purchase/return document renderer to apply the other two texts safely |
| Other | Custom Fields | Fully wired | Product, customer ও invoice fields persist, display and print with strict configured-label validation |
| Other | Integrations | Fully wired | Validated public GA/Meta injection; SSRF-safe signed sale/purchase/PO webhooks |

## Important implementation details

### Backend source of truth

Financial, authorization, stock-scanner and checkout restrictions are checked again on the backend. A hidden frontend control cannot bypass:

- tax calculation
- disabled payment methods
- business hours
- POS discount/hold/customer requirements
- mobile login
- camera scanner operations
- password policy
- maintenance mode
- custom-field schema/label limits

### Secrets and public data

- SMTP password is encrypted at rest with AES-256-GCM and is returned to the UI only as `********`.
- Set `SETTINGS_ENCRYPTION_KEY` before saving production SMTP credentials. Changing this key later makes existing encrypted SMTP secrets unreadable.
- Public website endpoint returns only company identity, five website pages and GA/Meta IDs.
- Webhook URL is never included in the public payload.
- `WEBHOOK_SIGNING_SECRET` is recommended so receivers can verify `X-Zensoft-Signature`.

### Custom-fields migration

Migration:

```text
20260726220000_add_settings_custom_fields
```

It adds nullable JSONB fields only:

```text
Product.customFields
Customer.customFields
Sale.customFields
```

No table, relation, primary key or existing column is deleted or renamed.

## Deployment order

### 1. Backend branch

Set these production environment variables first:

```text
SETTINGS_ENCRYPTION_KEY=<stable-long-random-secret>
WEBHOOK_SIGNING_SECRET=<stable-random-secret>
PUBLIC_WEBSITE_COMPANY_ID=<company-id>
```

Then verify and deploy:

```bash
cd backend
npm ci
npx prisma validate
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
npm test
```

Run `migrate deploy` only once for the same production database. Prisma recommends `migrate deploy` for pending production migrations. [Prisma production migration guide](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production)

### 2. Frontend/main branch

Set:

```text
VITE_PUBLIC_COMPANY_ID=<same-company-id>
```

Then:

```bash
npm ci
npm run ci:verify
```

### 3. Payment reminder schedule

The runner exits after one pass and must be scheduled externally:

```bash
# When the Render service root is repository root
npm --prefix backend run payments:remind

# When the Render service root is backend/
npm run payments:remind
```

Render Cron schedules use UTC and can share the backend environment variables. [Render Cron Jobs](https://render.com/docs/cronjobs)

### 4. Post-deploy smoke test

1. Change tax to a non-default value and complete a test sale.
2. Disable one payment method and confirm both UI removal and backend rejection.
3. Test business-hours closed/open behavior in the configured timezone.
4. Save SMTP and run **Save & Test**.
5. Enable maintenance and confirm a normal user receives the maintenance screen while the allowed admin can enter.
6. Configure one product/customer/invoice custom field, save records and print an invoice.
7. Configure a public website title/theme and verify the landing page metadata/content.
8. Trigger one signed webhook against a public HTTPS receiver.

## Explicitly not claimed as complete

- OTP/email/SMS-based 2FA
- recurring-expense generation engine
- accounting-ledger posting of late fees
- silent browser selection of a named physical printer
- purchase/return terms rendering where no corresponding document renderer exists
- conversion of every legacy screen to the shared date/time formatter

These are separate features or migrations. Treating their settings toggles as if those engines already existed would create misleading or unsafe behavior.
