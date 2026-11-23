-- "Alcance propuesto" (gemba_settings.target_scope) becomes ONE shared
-- target across the whole team instead of one per user — otherwise
-- "Avance del ciclo" shows a different % per user now that the numerator
-- (completionSum, see 20261123_shared_roster_select.sql) is global but the
-- denominator stayed per-user. The table collapses to a single known row.

-- user_id no longer identifies/scopes the row (there's going to be exactly
-- one row, always read/written by its fixed id — see settings.service.ts).
-- Renamed to last_edited_by and repurposed as an audit-only field: who
-- last changed the shared target. Must be nullable and must NOT cascade-
-- delete the shared row if that person's account is later removed. Done
-- BEFORE collapsing the data below, since dropping NOT NULL first is what
-- lets the collapsed row omit it.
ALTER TABLE public.gemba_settings
  RENAME COLUMN user_id TO last_edited_by;

ALTER TABLE public.gemba_settings
  DROP CONSTRAINT gemba_settings_user_id_key,
  DROP CONSTRAINT gemba_settings_user_id_fkey,
  ALTER COLUMN last_edited_by DROP NOT NULL,
  ADD CONSTRAINT gemba_settings_last_edited_by_fkey
    FOREIGN KEY (last_edited_by) REFERENCES auth.users(id) ON DELETE SET NULL;

DROP INDEX IF EXISTS idx_gemba_settings_user_id;

-- Collapse any existing per-user rows into one. Not a critical migration
-- (dev/test data only) — keeps the most recently updated row's value, or
-- falls back to the column default (5) if the table was empty.
DO $$
DECLARE
  chosen_target INT;
BEGIN
  SELECT target_scope INTO chosen_target
  FROM gemba_settings
  ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
  LIMIT 1;

  DELETE FROM gemba_settings;

  INSERT INTO gemba_settings (id, target_scope)
  VALUES ('00000000-0000-0000-0000-000000000001', COALESCE(chosen_target, 5));
END $$;

-- RLS: any authenticated user can read and write the shared target — it's
-- a collaborative goal, not owned data. No DELETE policy is added (the
-- app only ever upserts the single row); RLS denies deletes by default
-- when no policy grants them.
DROP POLICY "Users see own settings" ON gemba_settings;
DROP POLICY "Users insert own settings" ON gemba_settings;
DROP POLICY "Users update own settings" ON gemba_settings;
DROP POLICY "Users delete own settings" ON gemba_settings;

CREATE POLICY "Any authenticated user can read the shared settings"
  ON gemba_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Any authenticated user can write the shared settings"
  ON gemba_settings FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Any authenticated user can update the shared settings"
  ON gemba_settings FOR UPDATE
  TO authenticated
  USING (true);
