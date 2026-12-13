# Zensoft POS — RBAC handoff and correction audit

Source reconstructed from original two-branch archive plus six ordered release payloads. All 546 payload entries matched their prior file hashes and new payload hashes; remote Git/production not independently checked in this environment.

Catalog: 395 keys / 31 groups; 443 operations; 25 operations without static allOf/anyOf. 58 keys absent from all declared route predicates.

## Absent key reconciliation

- 1: Orphan candidate; no operational literal reference or route implication found
- 24: Legacy / no declared predicate; review dynamic and compatibility consumers
- 2: Frontend reference; effectiveness requires consumer review
- 1: Effective broad grant; do not deprecate as inactive
- 2: Client export grant; not server-side copying restriction
- 2: Conditional service-level grant
- 26: Controller-level notification category / legacy policy

The roles.manage singleton implies roles.assign, roles.clone, roles.create, roles.delete, roles.update, roles.view. Do not classify it as inactive. The 24 other legacy candidates and the two frontend-referenced legacy keys remain compatible; no unsupported claim of inactivity. auditLogs.export alone is blocked for new grants, retained on existing roles, explicitly omitted from clones.

## Current authorization closure scope

- 395 keys, 443 operations, 79 migrations. Eleven future opt-in presets; no existing role changed. Auditor only view grants. New Store Operations Manager, Sales Representative and Warehouse Staff are company-scoped, not location-scoped; see API_DOCUMENTATION.md for exact grants.
- SMTP tests use configured sender only; overrides rejected. Existing Gmail test already uses configured sender. Three attempts/actor and ten/company per five minutes per process; not a distributed quota. Existing audit event redacts request body/query; provider test failures sanitized. Normal scheduled email delivery unchanged. Production OAuth scopes and encryption key configuration require operator review; no key rotation.
- `POST /users`: service requires roles.assign when roleId is supplied or ADMIN type selected. `PUT /users/{id}`: service requires roles.assign on role/type change and users.status.activate or users.status.deactivate on status change. See user-security.service.js checkedAccountData; OpenAPI descriptions already document these. Route predicates alone do not represent all service decisions.
- Stock client-side export grants control the export feature, not copying already authorized data.
- Exact reviewed metadata is checked by mandatory backend test rbac-reviewed-drift.test.js; fresh route discovery, generated metadata, catalog, 25 non-static policies, preset contents and all route-file plus selected policy/UI source fingerprints must agree. Legitimate changes require explicit review and baseline updates. This is a change detection gate, not proof of semantic security. It does not establish every frontend action or valid-state runtime combination.
- Detailed companion files: RBAC-route-authorization-inventory.tsv (443 operations), RBAC-non-route-permissions.tsv (58 keys), RBAC-non-static-route-review.json (25 reviewed exceptions). Source locations include the updated settings route offsets.
- Prior acceptance evidence retained. No migration, schema, dependency, existing role, or existing session changes. Hardware, production capacity, real external mail delivery, exhaustive frontend/action coverage, encryption rotation and Context7 not certified.
