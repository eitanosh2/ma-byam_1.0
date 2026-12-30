-- Every table, column, rule, function and permission the app's migrations define, one line each.
-- Permissions of service_role are left out: the server key bypasses the rules anyway, and setup.mjs widens it (see there).
with roles(role) as (values ('anon'), ('authenticated')),
tables as (select c.oid, c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p')),
funcs as (select p.*, p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public')
select 'table ' || relname || ' rls=' || relrowsecurity as line from tables
union all select 'column ' || t.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || case when a.attnotnull then ' not null' else '' end || coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), '')
  from tables t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped left join pg_attrdef d on d.adrelid = t.oid and d.adnum = a.attnum
union all select 'constraint ' || t.relname || '.' || c.conname || ' ' || pg_get_constraintdef(c.oid) from tables t join pg_constraint c on c.conrelid = t.oid where c.contype in ('c', 'f', 'p', 'u', 'x')
union all select 'index ' || replace(pg_get_indexdef(i.indexrelid), 'public.', '') from tables t join pg_index i on i.indrelid = t.oid
union all select 'trigger ' || c.relname || ' ' || replace(pg_get_triggerdef(g.oid), 'public.', '') || ' enabled=' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_namespace n on n.oid = c.relnamespace
  where not g.tgisinternal and (n.nspname = 'public' or (n.nspname = 'auth' and g.tgname = 'on_auth_user_created'))
union all select 'policy ' || p.tablename || '.' || p.policyname || ' ' || p.permissive || ' ' || p.cmd || ' to ' || p.roles::text || ' using ' || coalesce(p.qual, '-') || ' check ' || coalesce(p.with_check, '-') from pg_policies p
  where p.schemaname = 'public' or (p.schemaname = 'storage' and p.policyname like 'avatar\_%')
union all select 'enum ' || t.typname || ' ' || string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_type t join pg_namespace n on n.oid = t.typnamespace join pg_enum e on e.enumtypid = t.oid where n.nspname = 'public' group by t.typname
union all select 'function ' || sig || ' returns ' || pg_get_function_result(oid) || ' body=' || md5(replace(prosrc, E'\r', '')) || ' definer=' || prosecdef || ' ' || provolatile::text || ' ' || coalesce(proconfig::text, '') from funcs
union all select 'may run ' || f.sig || ': ' || r.role from funcs f cross join roles r where has_function_privilege(r.role, f.oid, 'execute')
union all select 'may ' || x.priv || ' ' || t.relname || ': ' || r.role from tables t cross join roles r cross join (values ('select'), ('insert'), ('update'), ('delete')) x(priv) where has_table_privilege(r.role, t.oid, x.priv)
union all select 'may update ' || t.relname || '.' || a.attname || ': ' || r.role from tables t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped cross join roles r
  where not has_table_privilege(r.role, t.oid, 'update') and has_column_privilege(r.role, t.oid, a.attnum, 'update')
union all select 'bucket ' || id || ' public=' || public from storage.buckets where id in ('avatars', 'listing-images')
union all select 'realtime ' || tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
