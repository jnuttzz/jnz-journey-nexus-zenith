-- JNZ: Journey Nexus Zenith — User Accounts Database Schema (Supabase / PostgreSQL)
-- วิธีใช้: เปิด Supabase Dashboard -> SQL Editor -> วางโค้ดนี้แล้วกด Run

CREATE TABLE IF NOT EXISTS public.jnz_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_key TEXT NOT NULL UNIQUE,               -- lowercase user_id สำหรับเช็กซ้ำแบบไม่สนตัวพิมพ์เล็ก/ใหญ่
  user_id TEXT NOT NULL,                       -- ชื่อ User ID ที่แสดงผลจริง (3-18 ตัวอักษร)
  password_hash TEXT NOT NULL,                 -- SHA-256 salted hash
  avatar TEXT NOT NULL DEFAULT '🧭',
  preset_deck JSONB NOT NULL DEFAULT '["C01","C07","C13","C16","C17","C23","C25","C28","C31","C19","R24","R28"]'::jsonb,
  stats JSONB NOT NULL DEFAULT '{"gamesPlayed":0,"wins":0,"demonKingKills":0,"battlesWon":0,"questsCompleted":0,"highestFame":0}'::jsonb,
  save_data JSONB,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_jnz_users_user_key ON public.jnz_users (user_key);

-- ให้สิทธิ์ role anon และ authenticated เข้าถึงตาราง jnz_users (จำเป็นสำหรับ Supabase รุ่นใหม่)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.jnz_users TO anon, authenticated;

-- เปิด Row Level Security (RLS)
ALTER TABLE public.jnz_users ENABLE ROW LEVEL SECURITY;

-- Policy ตัวอย่างสำหรับ Client-Side Anon Key (เหมาะสำหรับเกมอินดี้ / ต้นแบบออนไลน์)
-- หากใช้งานจริงในระดับ Production แนะนำย้ายไปใช้ Supabase Auth + JWT
DROP POLICY IF EXISTS "Allow read jnz_users" ON public.jnz_users;
CREATE POLICY "Allow read jnz_users"
  ON public.jnz_users
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow register jnz_users" ON public.jnz_users;
CREATE POLICY "Allow register jnz_users"
  ON public.jnz_users
  FOR INSERT
  WITH CHECK (char_length(user_id) >= 3 AND char_length(user_id) <= 18);

DROP POLICY IF EXISTS "Allow update own profile" ON public.jnz_users;
CREATE POLICY "Allow update own profile"
  ON public.jnz_users
  FOR UPDATE
  USING (true)
  WITH CHECK (true);
