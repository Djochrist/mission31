-- ============================================================
-- Mission 31 — Espace Communauté (témoignages)
-- À exécuter dans le SQL Editor de votre projet Supabase
-- APRÈS avoir exécuté supabase-setup.sql (table mission31_users)
-- ============================================================

-- 1. Table des témoignages
-- ============================================================
CREATE TABLE IF NOT EXISTS mission31_shares (
  id            UUID PRIMARY KEY DEFAULT https://replit.com/@metanos/mission31gen_random_uuid(),
  client_id     UUID NOT NULL,
  author_name   TEXT NOT NULL DEFAULT 'Anonyme',
  message       TEXT NOT NULL,
  day_completed INT,
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mission31_shares_status ON mission31_shares (status);
CREATE INDEX IF NOT EXISTS idx_mission31_shares_created ON mission31_shares (created_at DESC);

-- 2. Row Level Security
-- ============================================================
ALTER TABLE mission31_shares ENABLE ROW LEVEL SECURITY;

-- Les visiteurs anonymes peuvent soumettre un témoignage
DROP POLICY IF EXISTS "shares_anon_insert" ON mission31_shares;
CREATE POLICY "shares_anon_insert" ON mission31_shares
  FOR INSERT TO anon WITH CHECK (true);

-- Les visiteurs anonymes peuvent lire tous les témoignages approuvés
DROP POLICY IF EXISTS "shares_anon_read_approved" ON mission31_shares;
CREATE POLICY "shares_anon_read_approved" ON mission31_shares
  FOR SELECT TO anon USING (status = 'approved');

-- NOTE DE SÉCURITÉ : UPDATE/DELETE sont réservés au service_role uniquement.
-- Pour modérer les témoignages (approuver / rejeter), utilisez directement
-- le Table Editor de votre dashboard Supabase, ou une Edge Function.
-- La clé anon (publique) ne peut pas modifier le statut.

-- Le service_role (backend / dashboard) peut tout faire
DROP POLICY IF EXISTS "shares_service_all" ON mission31_shares;
CREATE POLICY "shares_service_all" ON mission31_shares
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ============================================================
-- Pour modérer : allez dans Supabase > Table Editor > mission31_shares
-- Changez "status" de 'pending' à 'approved' ou 'rejected'
-- ============================================================

-- Vérification : SELECT * FROM mission31_shares LIMIT 5;
