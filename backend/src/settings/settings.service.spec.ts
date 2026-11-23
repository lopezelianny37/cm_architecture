import { SettingsService } from './settings.service';
import { DatabaseService } from '@/database/database.service';

const GLOBAL_SETTINGS_ID = '00000000-0000-0000-0000-000000000001';

describe('SettingsService.getSettings', () => {
  function makeService(result: { data: any; error: any }) {
    const fromMock = jest.fn().mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue(result),
    });
    const client = { from: fromMock };
    const db = {
      getUserClient: jest.fn().mockReturnValue(client),
    } as unknown as DatabaseService;
    const service = new SettingsService(db);
    return { service, fromMock };
  }

  it('returns the shared target_scope when the row exists', async () => {
    const { service } = makeService({ data: { target_scope: 12 }, error: null });
    const result = await service.getSettings('token');
    expect(result).toEqual({ targetScope: 12 });
  });

  it('defaults to 5 when the shared row does not exist yet', async () => {
    const { service } = makeService({ data: null, error: null });
    const result = await service.getSettings('token');
    expect(result).toEqual({ targetScope: 5 });
  });

  it('always queries the single fixed global id, not a per-user filter', async () => {
    const { service, fromMock } = makeService({ data: { target_scope: 5 }, error: null });
    await service.getSettings('token');

    const query = fromMock.mock.results[0].value;
    expect(query.eq).toHaveBeenCalledWith('id', GLOBAL_SETTINGS_ID);
  });
});

describe('SettingsService.upsertTargetScope', () => {
  function makeService(result: { data: any; error: any }) {
    const upsertMock = jest.fn().mockReturnThis();
    const fromMock = jest.fn().mockReturnValue({
      upsert: upsertMock,
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue(result),
    });
    const client = { from: fromMock };
    const db = {
      getUserClient: jest.fn().mockReturnValue(client),
    } as unknown as DatabaseService;
    const service = new SettingsService(db);
    return { service, fromMock, upsertMock };
  }

  it('upserts the single global row by its fixed id, not by user_id', async () => {
    const { service, upsertMock } = makeService({ data: { target_scope: 20 }, error: null });

    const result = await service.upsertTargetScope('token', 'user-1', 20);

    expect(result).toEqual({ targetScope: 20 });
    expect(upsertMock).toHaveBeenCalledWith(
      { id: GLOBAL_SETTINGS_ID, target_scope: 20, last_edited_by: 'user-1' },
      { onConflict: 'id' },
    );
  });

  it('records who last edited it (last_edited_by), for audit only — not used to scope reads', async () => {
    const { service, upsertMock } = makeService({ data: { target_scope: 7 }, error: null });

    await service.upsertTargetScope('token', 'user-2', 7);

    expect(upsertMock.mock.calls[0][0]).toMatchObject({ last_edited_by: 'user-2' });
  });
});
