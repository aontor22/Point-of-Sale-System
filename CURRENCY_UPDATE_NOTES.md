# Currency/Country Selector Update

## What was added
- Header country/currency selector next to the light/dark mode button.
- Frontend `CurrencyProvider` for app-wide currency state, localStorage persistence, and money formatting.
- Backend `/api/currency` endpoints for currency options, selected preference persistence, and conversion.
- Currency formatting applied to dashboard cards/charts, POS screens, reports, finance/HRM tables, promo pages, and key sales widgets.

## Base calculation logic
- Product/order/database values remain stored in the existing base currency: `BDT`.
- Display values are converted using: `display amount = base BDT amount * rateFromBase`.
- This keeps the old database/order structure safe while allowing the UI to show USD, EUR, GBP, INR, AED, or BDT.

## Backend endpoints
- `GET /api/currency` — returns available currencies and selected preference.
- `PUT /api/currency/preference` — saves selected currency for the current company/user scope.
- `POST /api/currency/convert` — converts a base BDT amount to a selected currency.

## Optional rate override
Add this to backend `.env` when you want to update rates without touching the frontend:

```env
CURRENCY_RATES_JSON={"USD":0.0082,"GBP":0.0064,"EUR":0.0075,"INR":0.68,"AED":0.030}
```

You can also override full currency objects if needed:

```env
CURRENCY_RATES_JSON={"USD":{"rateFromBase":0.0082,"decimalPlaces":2}}
```

## Test result
- Frontend production build completed successfully with `npm run build`.
- Backend currency files passed Node syntax checks.
