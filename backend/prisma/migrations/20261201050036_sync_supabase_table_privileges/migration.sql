BEGIN;

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
    r RECORD;
    role_count INTEGER;
    privileges TEXT;
BEGIN
    SELECT COUNT(*)
    INTO role_count
    FROM pg_roles
    WHERE rolname IN (
        'anon',
        'authenticated',
        'service_role'
    );

    -- Allow ordinary PostgreSQL development
    -- and shadow databases without Supabase roles.
    IF role_count = 0 THEN
        RAISE NOTICE
            'Supabase roles absent. Skipping permission hardening.';
        RETURN;
    END IF;

    IF role_count <> 3 THEN
        RAISE EXCEPTION
            'Incomplete Supabase role configuration.';
    END IF;

    IF current_user <> 'postgres' THEN
        RAISE EXCEPTION
            'Permission migration requires postgres role.';
    END IF;

    privileges := 'TRUNCATE, TRIGGER, REFERENCES';

    -- MAINTAIN is supported from PostgreSQL 17.
    IF current_setting('server_version_num')::integer
        >= 170000 THEN
        privileges := privileges || ', MAINTAIN';
    END IF;

    FOR r IN
        SELECT n.nspname, c.relname
        FROM pg_class c
        JOIN pg_namespace n
            ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind IN ('r', 'p')
          AND pg_get_userbyid(c.relowner) = 'postgres'
    LOOP
        EXECUTE format(
            'REVOKE %s ON TABLE %I.%I
             FROM anon, authenticated, service_role',
            privileges,
            r.nspname,
            r.relname
        );
    END LOOP;

    EXECUTE format(
        'ALTER DEFAULT PRIVILEGES
         FOR ROLE postgres
         IN SCHEMA public
         REVOKE %s ON TABLES
         FROM anon, authenticated, service_role',
        privileges
    );

    RAISE NOTICE
        'Supabase table privilege hardening completed.';
END $$;

COMMIT;
