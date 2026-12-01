BEGIN;

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

DO $$
DECLARE
    r RECORD;
    old_oid regclass;
    keep_oid regclass;
BEGIN
    FOR r IN
        SELECT * FROM (
            VALUES
            (
                'UserMessage_company_to_idx',
                'UserMessage_companyId_toUserId_idx'
            ),
            (
                'UserNotification_company_user_idx',
                'UserNotification_companyId_userId_idx'
            )
        ) AS v(old_name, keep_name)
    LOOP
        old_oid := to_regclass(
            format('public.%I', r.old_name)
        );

        keep_oid := to_regclass(
            format('public.%I', r.keep_name)
        );

        IF old_oid IS NULL THEN
            CONTINUE;
        END IF;

        IF keep_oid IS NULL THEN
            RAISE EXCEPTION
                'Replacement index missing: %',
                r.keep_name;
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM pg_index o
            JOIN pg_index k
                ON k.indrelid = o.indrelid
            WHERE o.indexrelid = old_oid
              AND k.indexrelid = keep_oid
              AND o.indisvalid
              AND o.indisready
              AND o.indislive
              AND k.indisvalid
              AND k.indisready
              AND k.indislive
              AND NOT o.indisprimary
              AND NOT o.indisunique
              AND NOT o.indisreplident
              AND NOT o.indisclustered
              AND NOT EXISTS (
                  SELECT 1
                  FROM pg_constraint c
                  WHERE c.conindid = old_oid
              )
              AND replace(
                  pg_get_indexdef(old_oid),
                  r.old_name,
                  r.keep_name
              ) = pg_get_indexdef(keep_oid)
        ) THEN
            RAISE EXCEPTION
                'Unsafe index removal: %',
                r.old_name;
        END IF;

        EXECUTE format(
            'DROP INDEX public.%I RESTRICT',
            r.old_name
        );

        RAISE NOTICE 'Removed duplicate: %',
            r.old_name;
    END LOOP;
END $$;

COMMIT;
