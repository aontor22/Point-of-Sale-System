# Phase 14F — Manufacturing Material Replanning & Shortage Recovery

## Purpose

Phase 14F lets a released or partially completed manufacturing order recover when its original component-batch plan is no longer usable. A user can rebuild only the unconsumed portion of the material plan from currently available batches without changing inventory, accounting entries or previously posted production history.

## Replanning rules

- Only `RELEASED` and `IN_PROGRESS` orders can be replanned.
- A non-empty reason and an 8–120 character caller-supplied idempotency key are required.
- Reusing an idempotency key with different order or reason data is rejected.
- Already consumed material quantities are immutable and remain tied to their original batches.
- Only the remaining BOM requirement is allocated again.
- Batch selection follows the order's existing FEFO or FIFO policy with a stable allocation position.
- Old allocation rows remain as inactive history; the new plan is written as the next revision.
- An open physical stock count at the manufacturing location blocks replanning.
- The new plan must be fully coverable by current location-level batch stock. Exact shortages are returned when it cannot be built.

## Stock-neutral transaction

Replanning runs with PostgreSQL serializable isolation and performs these steps atomically:

1. Validate company ownership, permission, order state, reason and idempotency.
2. Lock and re-read the order, BOM, material history and affected inventory.
3. Calculate each component's total BOM requirement and subtract all posted consumption.
4. Build a new FEFO/FIFO allocation for only the remaining requirement.
5. Preserve the current plan as an immutable before-snapshot.
6. Mark previous allocation rows inactive and create the next active allocation revision.
7. Persist before/after snapshots in `ManufacturingMaterialReplan`.
8. Record manufacturing-event and audit-log entries.

The transaction does not update product quantities, batch quantities, weighted costs, stock movements or accounting journals.

## API

```text
POST /api/manufacturing/orders/:id/replan-materials
Permission: manufacturing.order.manage
Required idempotency key: `Idempotency-Key` header or `requestId` JSON field
```

Example body:

```json
{
  "reason": "Original component batch is no longer available",
  "requestId": "MANUFACTURING-REPLAN-EXAMPLE-001"
}
```

If current batches cannot cover the remaining BOM requirement, the API rejects the operation with component-level `required`, `available` and `shortage` quantities. No partial plan is saved.

## Frontend

The manufacturing list and order detail show the active material-plan revision and any current shortage. Use **Replan Materials** on a released or in-progress order, review the shortage summary, enter a reason and submit. The detail view keeps inactive allocation rows and every replan revision visible for audit.

## Migration

```text
20260802090000_add_manufacturing_material_replanning
```

Deploy the backend migration before deploying the updated frontend.
