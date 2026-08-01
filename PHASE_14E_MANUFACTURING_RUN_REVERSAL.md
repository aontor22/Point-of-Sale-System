# Phase 14E — Safe Manufacturing Run Reversal

## Purpose

Phase 14E adds a corrective workflow for an incorrectly posted manufacturing run. The original completion and material snapshots remain immutable; the system records a separate reversal instead of deleting or editing history.

## Controlled reversal rules

- Only the latest recorded production run on an order can be reversed.
- The latest run must not already be reversed.
- The output batch, finished-product aggregate and every consumed component batch must be unchanged since that run was posted.
- The produced output quantity must still be available in the exact output batch.
- An open physical stock count at the manufacturing location blocks reversal.
- A non-empty reason and an 8–120 character idempotency key are required.
- Reusing an idempotency key with different order, run or reason data is rejected.
- The dedicated `manufacturing.reverse` permission is assigned by default to Admin, Manager and Inventory Manager roles.

These restrictions prevent the reversal from silently changing later sales, transfers, adjustments, counts, landed costs or other manufacturing history.

New completions persist exact pre-run and post-run batch quantities, product quantities and weighted costs. Reversal first compares current inventory against the post-run snapshots, then restores the pre-run snapshots directly. It never reconstructs an old cost from a rounded weighted average.

Older runs without pre-run snapshots remain reversible only when both the output batch and finished-product aggregate had no pre-existing quantity. If pre-existing finished stock remains, reversal is blocked because its exact historical cost cannot be recovered safely. This preserves accounting accuracy instead of applying an estimated cost.

## Atomic transaction

The reversal runs with PostgreSQL serializable isolation and performs all steps together:

1. Validate company ownership, permission, order state, latest-run sequence and idempotency.
2. Revalidate the exact finished-product and component batches.
3. Restore the exact pre-run quantity and cost snapshots on `ProductBatch` and the finished-product aggregate.
4. Restore the exact component quantities from `ManufacturingCompletionMaterial` snapshots.
5. Recalculate cumulative material consumption, material cost, output quantity and weighted costs.
6. Update or remove the cumulative `ManufacturingOutput` row.
7. Write `MANUFACTURING_REVERSAL_OUT` and `MANUFACTURING_REVERSAL_IN` stock movements.
8. Post a `MANUFACTURING_REVERSAL` accounting entry with the original run journal lines reversed.
9. Mark the original completion with reversal request, reason, actor and timestamp.
10. Return the order to `IN_PROGRESS`, or `RELEASED` when no posted output remains.
11. Record manufacturing event and audit-log entries.

Any failure rolls back inventory, costs, accounting and history together.

## API

```text
POST /api/manufacturing/orders/:id/completions/:completionId/reverse
Permission: manufacturing.reverse
Required idempotency key: `Idempotency-Key` header or `requestId` JSON field
```

Example body:

```json
{
  "reason": "Wrong output quantity was posted",
  "requestId": "MANUFACTURING-REVERSE-EXAMPLE-001"
}
```

## Frontend

Open a manufacturing order and use **Reverse** beside its latest production run. The confirmation dialog shows the run number, output quantity and material cost, requires a reason, and explains the stock-safety restrictions. Reversed runs remain visible with their reason.

## Migration

```text
20260801130000_add_manufacturing_run_reversal
20260801150000_add_manufacturing_pre_run_snapshots
```

Deploy the backend migration before deploying the updated frontend.
