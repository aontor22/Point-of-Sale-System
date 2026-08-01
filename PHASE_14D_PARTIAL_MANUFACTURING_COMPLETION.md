# Phase 14D — Partial Manufacturing Completion

Release target: `v1.2.0`

## Scope

Phase 14D extends the existing BOM and manufacturing module so a released order can be produced and posted in multiple controlled runs. Existing one-step full completion remains supported by posting the entire remaining quantity.

## Lifecycle

```text
DRAFT -> RELEASED -> IN_PROGRESS -> COMPLETED
                  \-> COMPLETED
```

- A partial run moves a released order to `IN_PROGRESS`.
- Additional runs remain `IN_PROGRESS` until cumulative output equals the planned quantity.
- The final run moves the order to `COMPLETED`.
- Draft and released orders can still be cancelled.
- Once any production is posted, cancellation is blocked so stock and accounting history cannot be silently reversed.

## Cumulative material calculation

For every component, each run calculates the cumulative quantity required for the new cumulative output:

```text
ceil(component quantity × cumulative output × (1 + wastage %) ÷ BOM yield)
```

Only the difference between that cumulative requirement and material already consumed is posted in the current run. Released FEFO/FIFO batch order is preserved, and no run can consume more than the originally allocated quantity.

This avoids per-run rounding drift and guarantees that the final cumulative consumption equals the original full-order material plan.

## Atomic production run

Every run executes inside one retryable Serializable transaction:

1. Validate the company, order lifecycle and remaining output.
2. Detect duplicate completion requests using a company-scoped idempotency key.
3. Block posting while a physical stock count is open at the location.
4. Calculate incremental component requirements from cumulative output.
5. Revalidate exact component batches and aggregate product stock.
6. Decrease component batches and products.
7. Write `MANUFACTURING_OUT` movements for the run.
8. Create or increment the fixed output batch.
9. Increase finished-product batch and aggregate stock.
10. Write the `MANUFACTURING_IN` movement.
11. Update cumulative manufacturing output and weighted cost.
12. Store immutable run and per-material cost records.
13. Post a balanced, run-specific inventory reclassification journal.
14. Update order status, totals, lifecycle events and audit logs.

Any failure rolls back the entire run.

## Audit models

`ManufacturingCompletion` stores:

- immutable request ID and request hash
- run sequence and output quantity
- run material cost and unit cost
- output batch and status after posting
- manufactured/expiry dates, actor and timestamp

`ManufacturingCompletionMaterial` stores the exact material allocation, quantity and cost used by each run.

## API

The existing endpoint remains backward compatible:

```text
POST /api/manufacturing/orders/:id/complete
```

Payload:

```json
{
  "completedQuantity": 25,
  "outputBatchNo": "MFG-MO-1001",
  "manufacturedDate": "2026-08-01",
  "expiryDate": "2027-08-01",
  "requestId": "MANUFACTURING-COMPLETE:unique-request"
}
```

`completedQuantity` is the output quantity for this run. If omitted, the server posts all remaining planned units.

## Frontend

The manufacturing order action is now **Post Production** for both `RELEASED` and `IN_PROGRESS` orders. The dialog shows planned, already posted and remaining quantities and allows any positive whole-number output up to the remaining amount.

Order details include:

- cumulative material consumption
- remaining output
- immutable production-run history
- run quantity, batch, material cost, status and actor

## Database migration

```text
20260801090000_add_partial_manufacturing_completions
```

No new environment variables or permissions are required.

## Deployment order

1. Deploy backend and run `prisma migrate deploy`.
2. Confirm migration and backend health.
3. Deploy frontend.
4. Release a controlled manufacturing order.
5. Post less than the remaining quantity and verify `IN_PROGRESS`.
6. Post the balance and verify `COMPLETED`, stock movements, batch costs and journals.

## Rollback note

Do not remove the migration or edit/delete posted production runs. Operational correction requires a dedicated manufacturing reversal workflow; it must not mutate the immutable Phase 14D history.
