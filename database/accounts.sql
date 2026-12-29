-- Accounts for the public site, in Supabase (PostgreSQL). Run once in the SQL Editor of a new project.
-- Supabase keeps names, email addresses and passwords in its own auth.users table. This adds one
-- saved profile per account, and rules so that nobody can read or change anyone else's.

CREATE TABLE public.profiles (
    id         uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
    saved      jsonb       NOT NULL CHECK (jsonb_typeof(saved) = 'object' AND pg_column_size(saved) < 200000),
    saved_at   bigint      NOT NULL,                       -- set by the browser, in milliseconds
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Visitors who aren't signed in get nothing at all.
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

CREATE POLICY "Read your own profile" ON public.profiles
    FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY "Create your own profile" ON public.profiles
    FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "Update your own profile" ON public.profiles
    FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);

-- Deleting an account removes the sign-in too, which needs more rights than a visitor has.
-- The function lends them those rights for this one statement, about their own row.
CREATE FUNCTION public.delete_account() RETURNS void
    LANGUAGE sql SECURITY DEFINER SET search_path = ''
    AS $$ DELETE FROM auth.users WHERE id = (SELECT auth.uid()) $$;
REVOKE EXECUTE ON FUNCTION public.delete_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_account() TO authenticated;

-- The member list, for the owner. The private schema can't be reached from the website.
CREATE SCHEMA IF NOT EXISTS private;
CREATE VIEW private.members AS
SELECT u.email,
       p.saved ->> 'name'                        AS display_name,
       u.raw_app_meta_data ->> 'provider'        AS signs_in_with,
       u.created_at                              AS joined,
       u.last_sign_in_at                         AS last_seen,
       (p.saved ->> 'coins')::numeric            AS coins,
       jsonb_array_length(COALESCE(NULLIF(p.saved -> 'f', 'null'), '[]')) AS teams_followed
FROM auth.users u
LEFT JOIN public.profiles p USING (id)
ORDER BY u.created_at DESC;
