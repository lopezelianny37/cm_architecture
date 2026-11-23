-- Shared roster: any authenticated user can now SEE every gemba_records
-- row (not just their own), so Home/RosterTable, dashboard metrics,
-- radars, and "Avance del ciclo" aggregate across the whole team instead
-- of per-user. INSERT/UPDATE/DELETE stay strictly owner-only — only SELECT
-- opens up.
--
-- IMPORTANT: opening SELECT means RecordsController's single-record
-- endpoints (GET /api/records/:id, GET /api/records/:id/motivator-result,
-- PATCH /api/records/:id) can no longer rely on RLS to keep a user from
-- reading or editing someone else's record by id — RecordsService now
-- checks record.user_id against the authenticated user explicitly for
-- those. See records.service.ts.
DROP POLICY "Users see own records" ON gemba_records;

CREATE POLICY "Any authenticated user can read all records"
  ON gemba_records FOR SELECT
  TO authenticated
  USING (true);

-- gemba_moving_motivators is frozen (see 20261117_moving_motivators_addendum.sql)
-- and not read by any shared/team-wide view, so its SELECT policy is left
-- owner-scoped on purpose.
