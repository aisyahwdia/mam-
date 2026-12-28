-- Migration v2: Profile Picture (avatar_url) & Social Hub (follows / mutuals)
-- Jalankan SQL ini 1x di Supabase Dashboard -> SQL Editor

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;

CREATE TABLE IF NOT EXISTS public.follows (
  follower_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CONSTRAINT follows_no_self CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS idx_follows_following ON public.follows(following_id);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'follows' AND policyname = 'follows_manage_own'
  ) THEN
    CREATE POLICY follows_manage_own ON public.follows
      FOR ALL USING (auth.uid() = follower_id) WITH CHECK (auth.uid() = follower_id);
  END IF;
END $$;

GRANT ALL ON TABLE public.follows TO service_role;
