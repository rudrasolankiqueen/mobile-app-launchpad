ALTER TABLE public.skills ADD COLUMN is_public boolean NOT NULL DEFAULT false;
UPDATE public.skills SET is_public = true WHERE is_public = false;
DROP POLICY "Skills are public" ON public.skills;
CREATE POLICY "Published skills are readable" ON public.skills FOR SELECT TO anon, authenticated USING (is_public = true);
DROP POLICY "Profiles are public" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id);
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT ON public.profiles TO authenticated;
COMMENT ON COLUMN public.skills.is_public IS 'Only explicitly published catalog skills are readable by app visitors; new skills are private by default.';