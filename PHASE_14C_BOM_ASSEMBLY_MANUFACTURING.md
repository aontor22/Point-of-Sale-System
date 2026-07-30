# Phase 14C — BOM, Assembly & Manufacturing

## Scope

Phase 14C introduces company-scoped bills of material and full-order assembly/manufacturing execution. It works on top of the existing Product, ProductBatch, StockMovement, Physical Stock Count, and accounting journal modules.

## Bill of Material lifecycle

- Draft BOM creation and editing
- Revision identified by company, code, and version
- Finished product and one or more component products
- Yield quantity and per-component wastage percentage
- One active revision per finished product
- Direct and indirect cycle prevention
- Active/inactive/archive lifecycle
- BOMs used by manufacturing orders cannot be deleted

## Manufacturing order lifecycle

`DRAFT → RELEASED → COMPLETED`

A draft order selects an active BOM, a single warehouse or store, planned output, and output-batch metadata. Release calculates requirements using:

`ceil(component quantity × planned output × (1 + wastage %) ÷ BOM yield)`

Release allocates exact component batches using FEFO for expiring batches and FIFO for non-expiring batches. It records the allocated quantity and batch snapshot but does not mutate stock.

## Atomic completion

Completion runs inside a Serializable transaction and supports full-order completion only in this phase. It:

1. Blocks posting during an open physical stock count at the same location.
2. Revalidates every allocated component batch, product, location, and available quantity.
3. Decreases component ProductBatch and Product aggregate quantities.
4. Writes `MANUFACTURING_OUT` movements.
5. Creates or increases the finished-product output batch.
6. Updates finished-product aggregate quantity and weighted cost.
7. Writes a `MANUFACTURING_IN` movement.
8. Records the immutable ManufacturingOutput.
9. Posts a balanced inventory reclassification journal.
10. Writes lifecycle and audit records.

Any failure rolls back the entire operation.

## Safety and audit controls

- Company isolation on every read and mutation
- Separate BOM, order, and completion permissions
- Create and complete idempotency keys
- Serializable retry for concurrency conflicts
- Exact warehouse/store constraint
- Positive quantity and non-negative cost database checks
- Duplicate order number and request protection
- Completed orders are immutable
- Draft-only deletion
- Cancellation before completion
- CSV/XLSX material export
- Company backup coverage

## Permissions

- `manufacturing.view`
- `manufacturing.bom.manage`
- `manufacturing.order.manage`
- `manufacturing.complete`

## API base

`/api/manufacturing`

## Frontend route

`/manufacturing`

## Migration

`20260730220000_add_bom_and_manufacturing`
