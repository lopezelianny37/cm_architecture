import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/database/database.service';

const DEFAULT_TARGET_SCOPE = 5;

// "Alcance propuesto" is one shared target across the whole team, not one
// per user — see supabase/migrations/20261124_shared_settings_target_scope.sql.
// The table only ever has this single row, always read/written by this
// fixed id (never scoped by the caller's user_id).
const GLOBAL_SETTINGS_ID = '00000000-0000-0000-0000-000000000001';

@Injectable()
export class SettingsService {
  constructor(private readonly db: DatabaseService) {}

  async getSettings(accessToken: string) {
    const client = this.db.getUserClient(accessToken);

    const { data, error } = await client
      .from('gemba_settings')
      .select('target_scope')
      .eq('id', GLOBAL_SETTINGS_ID)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    return {
      targetScope: data?.target_scope ?? DEFAULT_TARGET_SCOPE,
    };
  }

  /** userId is kept only to record who last changed the shared target
   * (last_edited_by, audit-only) — it no longer scopes which row is read
   * or written. */
  async upsertTargetScope(
    accessToken: string,
    userId: string,
    targetScope: number,
  ) {
    const client = this.db.getUserClient(accessToken);

    const { data, error } = await client
      .from('gemba_settings')
      .upsert(
        { id: GLOBAL_SETTINGS_ID, target_scope: targetScope, last_edited_by: userId },
        { onConflict: 'id' },
      )
      .select('target_scope')
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return { targetScope: data.target_scope };
  }
}
