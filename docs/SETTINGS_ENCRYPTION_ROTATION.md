# Settings encryption: rotation-ready compatibility

This change does **not** rotate any production keys or rewrite existing settings. It preserves AES-256-GCM, SHA-256 derivation of `settings:<secret>`, 12-byte random IV, 16-byte authenticated tag and the `enc:v1` envelope. No schema or dependencies change. Existing valid v1 ciphertext and plaintext compatibility remain unchanged; malformed v1 values fail closed. The existing runtime unreadable-secret result is an empty string, so a successful health probe is not proof that SMTP credentials decrypt.

## Secret configuration

- `SETTINGS_ENCRYPTION_KEY`: primary secret for all new encrypted settings; if unset/empty, the existing `JWT_SECRET` fallback is used.
- `SETTINGS_ENCRYPTION_PREVIOUS_KEY`: optional explicit second secret for reads only. It is never used for encryption or JWT verification. A current key source must exist. No implicit fallback to JWT occurs if an explicit primary is set.
- Preserve the exact bytes of existing secret values, including spaces. Use secret management, not command arguments, source code, logs, or chat. Do not share key values. Leave both current production settings and JWT unchanged when deploying this compatibility release.

## Separate, operator-approved rotation (not performed by this release)

1. Confirm the compatibility release is deployed on all service instances and workers that read or write encrypted settings. Determine which current key source was used. Keep the old key securely stored; take a verified encrypted backup and retain it with its key material under separate authorized custody. If secrets were encrypted with multiple older keys, stop and establish an explicit recovery plan before proceeding.
2. On an isolated restored copy, inventory every normalized `smtppassword` setting (across all companies and sections). Run the offline checker with the existing primary and intended second key. Any unreadable rows block the rotation. Plaintext rows require separate migration review. A zero-row input is meaningful only when independently confirmed to be complete.
3. Generate a strong unique new dedicated key through an approved secret manager. In the existing dual-key-capable release, stage the new key in `SETTINGS_ENCRYPTION_PREVIOUS_KEY` while leaving the old primary (including JWT fallback if used) untouched. Verify all instances and workers have the staged configuration. Do not use an older single-key release during or after the transition.
4. In a separate approved configuration rollout, make the new dedicated key primary and the exact old primary the previous key. If old encryption used JWT fallback, store that exact old JWT value as the previous settings key; do not rotate JWT in this operation. Old-staged and new-staged dual-key instances can read each other's writes. New encryption uses the new primary. Confirm actual settings/SMTP functionality under controlled authorized tests; health alone is insufficient.
5. Existing encrypted settings still require the previous key. There is no automatic re-encryption, production database write, or retirement command in this release. Re-encryption must be separately designed, reviewed, backed up, tested with concurrency protection, and explicitly approved. Saving the mask or an empty value preserves the existing stored ciphertext, not a rewrite. Do not remove the previous key merely because a test message succeeds. Keep it available for backup restoration too.
6. Only retire the previous key after an independently complete inventory shows zero unreadable, zero previous-key and zero legacy plaintext values under the new-primary-only configuration, all workers use the new primary, a rollback plan is approved, and backup recovery requirements are satisfied. After any new-key write, rolling back to the original single-key application can cause failures. Prefer a dual-key-capable rollback with compatible configuration. Never change JWT and settings encryption together without separate review.

## Offline count-only check (no network or DB access)

`backend/scripts/check-settings-encryption.js` reads a JSON array of raw `AppSetting.value` strings/null from standard input. It parses JSON-serialized values as the runtime settings consumer does. It emits only counts: total, empty, plaintext, current, previous, unreadable. The caller is responsible for completeness and correct key configuration; it does not discover rows or validate an environment. Exit 1 means unreadable rows, or in `--current-only` mode also plaintext/previous rows. Exit 2 means invalid input. Do not treat success as authorization to remove a key automatically.

Use only an authorized isolated restored database. For example, the data custodian can export the result of the following **read-only query against that isolated copy** into a restricted temporary file (not to the terminal or chat):

```sql
SELECT COALESCE(json_agg("value"), '[]'::json)
FROM "AppSetting"
WHERE regexp_replace(lower(trim("key")), '[^a-z0-9]+', '', 'g') = 'smtppassword';
```

Run the checker locally with the key variables injected securely for that process and input redirected from the restricted file. Never put keys on the command line. Use `umask 077`; do not save decrypted values, upload the input, or leave the restricted file behind. The checker never prints secrets or ciphertext. No live SMTP delivery or production key change was performed by this compatibility release.

## QA and scope

Focused tests exercise legacy v1, JWT fallback, explicit previous-key reads, primary-only encryption, staged configuration interoperability, malformed/tampered values, unchanged masking, real settings consumer functions with a scoped database stub and count-only checker. Full release regression and integrity gates run on both branches with synthetic environment values. Actual external delivery, live secret inventory, database re-encryption and production key retirement remain separate tasks. No new endpoint, migration, dependency, permission, or role change is required.
