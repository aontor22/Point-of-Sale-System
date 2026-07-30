# Phase 14B — Landed Cost Allocation

Release target: `v0.2.0`

## Scope

Phase 14B adds a company-scoped landed-cost workflow for received purchases. Freight, customs, insurance, transport, handling and other acquisition costs can be distributed by quantity, purchase value or exact manual amounts.

## Lifecycle

```text
DRAFT -> POSTED
DRAFT -> CANCELLED
```

Posted and cancelled records are immutable. Draft deletion is allowed only before posting or cancellation.

## Allocation rules

Each charge is independently allocated using one of these methods:

- `BY_QUANTITY`
- `BY_VALUE`
- `MANUAL`

Server-side cent distribution is deterministic and always reconciles to the exact charge amount. Manual allocations must reference valid purchase items and sum exactly to the charge amount.

Only `RECEIVED` and `PARTIALLY_RETURNED` purchases are eligible. Every remaining purchase item must be linked to a valid company-owned inventory batch.

## Inventory and expense treatment

At posting time the service revalidates the purchase, returned quantities, product links and batch links inside a Serializable transaction.

- The cost share belonging to stock still available is capitalized into the batch cost.
- The cost share belonging to units already consumed is recognized as operating expense.
- Two-decimal batch unit-cost rounding is recorded separately.
- Product cost is recalculated as the weighted average of active positive-quantity batches.
- A fully consumed batch can still be posted: the related landed cost is expensed instead of forcing an artificial inventory value.
- If stock was transferred out and the source batch no longer holds the full allocation basis, posting is blocked because the current schema cannot safely infer transfer lineage. Landed cost should be posted before transfer or handled by a future transfer-aware reallocation workflow.

The reconciliation invariant is:

```text
Total landed cost
= Inventory increase
+ Expense recognized
+ Unit-cost rounding difference
```

## Accounting

Posting creates one balanced source journal for `LANDED_COST`:

- Debit Inventory for the capitalized available-stock share
- Debit or credit Operating Expense for consumed stock and rounding
- Credit Cash on Hand or Bank for paid cost
- Credit Accounts Payable for unpaid cost

Closed accounting periods block posting.

## Safety

- Company isolation on all reads and mutations
- Separate view, manage and post permissions
- Idempotent draft creation and posting request IDs
- Serializable transactions with Prisma `P2034` retries
- Stale purchase/return/batch validation before posting
- Duplicate reference and request protection
- Immutable posted records
- Audit log entries for create, update, post, cancel and delete
- CSV and XLSX export limit of 10,000 allocation rows

## Permissions

```text
purchases.landed-cost.view
purchases.landed-cost.manage
purchases.landed-cost.post
```

## API

```text
GET    /api/purchases/landed-costs/options
GET    /api/purchases/landed-costs
POST   /api/purchases/landed-costs
GET    /api/purchases/landed-costs/:id
PUT    /api/purchases/landed-costs/:id
DELETE /api/purchases/landed-costs/:id
POST   /api/purchases/landed-costs/:id/post
POST   /api/purchases/landed-costs/:id/cancel
GET    /api/purchases/landed-costs/:id/export?format=xlsx|csv
```

## Frontend

```text
Purchases -> Landed Cost Allocation
/purchases/landed-costs
```

The page provides:

- purchase and supplier context
- multiple charge lines
- allocation preview
- manual allocation editor
- paid/due split
- draft editing
- posting and cancellation controls
- inventory, expense and rounding results
- CSV and Excel exports

## Database migration

```text
20260730120000_add_landed_cost_allocation
```

The migration adds:

- `LandedCost`
- `LandedCostCharge`
- `LandedCostAllocation`
- landed-cost enums, indexes, constraints and foreign keys
- landed-cost permissions and default role assignments

## Deployment order

1. Deploy backend and run `prisma migrate deploy`.
2. Confirm Render health and migration success.
3. Deploy frontend.
4. Log out and log in again to refresh permissions.
5. Create a draft against a received purchase and verify preview totals.
6. Post a controlled test record and verify batch cost, product weighted cost and journal balance.

## Rollback note

A posted landed cost must not be deleted or edited. Operational reversal should be implemented as a dedicated inventory/accounting reversal in a future corrective workflow rather than by mutating audit history.
