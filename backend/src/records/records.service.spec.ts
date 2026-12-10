import { RecordsService } from './records.service';
import { DatabaseService } from '@/database/database.service';
import { MotivatorsService } from '@/motivators/motivators.service';

function buildQueryMock(result: { data: any[]; error: any; count: number }) {
  const query: any = {
    select: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue(result),
  };
  // Make the query itself thenable to resolve with the result
  query.then = (resolve: any) => resolve(result);
  return query;
}

describe('RecordsService.findAll', () => {
  function makeService(records: any[], count?: number) {
    const queryResult = { data: records, error: null, count: count ?? records.length };
    const fromMock = jest.fn().mockReturnValue(buildQueryMock(queryResult));
    const client = { from: fromMock };
    const db = {
      getUserClient: jest.fn().mockReturnValue(client),
    } as unknown as DatabaseService;
    const motivatorsService = {
      seedForRecord: jest.fn().mockResolvedValue(undefined),
    } as unknown as MotivatorsService;
    const service = new RecordsService(db, motivatorsService);
    return { service, fromMock, client, motivatorsService };
  }

  it('returns empty records with total 0 when no rows', async () => {
    const { service } = makeService([]);
    const result = await service.findAll('token', 'user-1', {});
    expect(result.records).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.hasMore).toBe(false);
  });

  it('marks isComplete=true only when behaviors+gaps+flow criteria met', async () => {
    const completeRecord = {
      id: '1',
      user_id: 'user-1',
      behaviors: [{ state: 'si' }],
      gaps: [{ text: 'brecha' }],
      flow_steps: [{ objective: 'algo' }],
    };
    const incompleteRecord = {
      id: '2',
      user_id: 'user-1',
      behaviors: [{ state: 'na' }],
      gaps: [],
      flow_steps: [],
    };

    const { service } = makeService([completeRecord, incompleteRecord]);
    const result = await service.findAll('token', 'user-1', {});

    expect(result.records.find((r: any) => r.id === '1').isComplete).toBe(true);
    expect(result.records.find((r: any) => r.id === '2').isComplete).toBe(false);
  });

  it('filters by status=complete only returning complete records', async () => {
    const completeRecord = {
      id: '1',
      user_id: 'user-1',
      behaviors: [{ state: 'si' }],
      gaps: [{ text: 'brecha' }],
      flow_steps: [{ objective: 'algo' }],
    };
    const incompleteRecord = {
      id: '2',
      user_id: 'user-1',
      behaviors: [{ state: 'na' }],
      gaps: [],
      flow_steps: [],
    };

    const { service } = makeService([completeRecord, incompleteRecord]);
    const result = await service.findAll('token', 'user-1', { status: 'complete' });

    expect(result.records).toHaveLength(1);
    expect(result.records[0].id).toBe('1');
    expect(result.total).toBe(1);
  });

  it('paginates with limit/offset', async () => {
    const records = Array.from({ length: 5 }, (_, i) => ({
      id: String(i),
      user_id: 'user-1',
      behaviors: [],
      gaps: [],
      flow_steps: [],
    }));

    const { service } = makeService(records);
    const result = await service.findAll('token', 'user-1', { limit: 2, offset: 2 });

    expect(result.records).toHaveLength(2);
    expect(result.records[0].id).toBe('2');
    expect(result.hasMore).toBe(true);
  });

  it('marks isOwner:true for the caller\'s own records and isOwner:false for everyone else\'s (shared roster)', async () => {
    const mine = { id: '1', user_id: 'user-1', behaviors: [], gaps: [], flow_steps: [] };
    const someoneElses = { id: '2', user_id: 'user-2', behaviors: [], gaps: [], flow_steps: [] };

    const { service } = makeService([mine, someoneElses]);
    const result = await service.findAll('token', 'user-1', {});

    expect(result.records.find((r: any) => r.id === '1').isOwner).toBe(true);
    expect(result.records.find((r: any) => r.id === '2').isOwner).toBe(false);
  });
});

describe('RecordsService.findOne — explicit app-level ownership check', () => {
  function makeService(recordResult: { data: any; error: any }) {
    const fromMock = jest.fn().mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue(recordResult),
    });
    const client = { from: fromMock };
    const db = {
      getUserClient: jest.fn().mockReturnValue(client),
    } as unknown as DatabaseService;
    const motivatorsService = {} as unknown as MotivatorsService;
    const service = new RecordsService(db, motivatorsService);
    return { service };
  }

  it('returns the record when it belongs to the caller', async () => {
    const { service } = makeService({
      data: { id: 'r1', user_id: 'user-1', behaviors: [], gaps: [], flow_steps: [] },
      error: null,
    });

    const result = await service.findOne('token', 'user-1', 'r1');
    expect(result.id).toBe('r1');
  });

  it('throws NotFoundException when the id does not exist at all', async () => {
    const { service } = makeService({ data: null, error: null });

    await expect(service.findOne('token', 'user-1', 'missing')).rejects.toThrow(
      'Record not found',
    );
  });

  it('throws NotFoundException (not the record) when the record exists but belongs to a different user — this is the security-critical case: SELECT RLS is open to all authenticated users, so only this explicit check stops user A from reading user B\'s record detail', async () => {
    const { service } = makeService({
      data: { id: 'r1', user_id: 'user-2', behaviors: [], gaps: [], flow_steps: [] },
      error: null,
    });

    await expect(service.findOne('token', 'user-1', 'r1')).rejects.toThrow('Record not found');
  });
});

describe('RecordsService.getMotivatorResult', () => {
  function makeGetMotivatorResultService(
    recordResult: { data: any; error: any },
    submissionResult: { data: any; error: any } = { data: null, error: null },
  ) {
    const userClient = {
      from: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        maybeSingle: jest.fn().mockResolvedValue(recordResult),
      }),
    };
    const serviceRoleFrom = jest.fn().mockReturnValue({
      select: jest.fn().mockReturnThis(),
      ilike: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue(submissionResult),
    });
    const serviceClient = { from: serviceRoleFrom };

    const db = {
      getUserClient: jest.fn().mockReturnValue(userClient),
      getServiceRoleClient: jest.fn().mockReturnValue(serviceClient),
    } as unknown as DatabaseService;
    const motivatorsService = {
      seedForRecord: jest.fn(),
    } as unknown as MotivatorsService;

    const service = new RecordsService(db, motivatorsService);
    return { service, userClient, serviceRoleFrom };
  }

  it('returns found:false when the record has no architect_email', async () => {
    const { service, serviceRoleFrom } = makeGetMotivatorResultService({
      data: { user_id: 'user-1', architect_email: null },
      error: null,
    });

    const result = await service.getMotivatorResult('token', 'user-1', 'record-1');

    expect(result).toEqual({ found: false });
    expect(serviceRoleFrom).not.toHaveBeenCalled();
  });

  it('returns found:false when architect_email is set but no submission matches', async () => {
    const { service } = makeGetMotivatorResultService(
      { data: { user_id: 'user-1', architect_email: 'ana@example.com' }, error: null },
      { data: null, error: null },
    );

    const result = await service.getMotivatorResult('token', 'user-1', 'record-1');

    expect(result).toEqual({ found: false });
  });

  it('returns found:true with the shaped result when a submission matches', async () => {
    const { service } = makeGetMotivatorResultService(
      { data: { user_id: 'user-1', architect_email: 'ana@example.com' }, error: null },
      {
        data: {
          name: 'Ana Pérez',
          email: 'ana@example.com',
          macrodomain: 'Business Line',
          submitted_at: '2026-11-18T00:00:00.000Z',
          priorities: [{ motivator: 'Curiosidad', priorityOrder: 1 }],
          impacts: [{ motivator: 'Curiosidad', impact: 2 }],
        },
        error: null,
      },
    );

    const result = await service.getMotivatorResult('token', 'user-1', 'record-1');

    expect(result).toEqual({
      found: true,
      result: {
        name: 'Ana Pérez',
        email: 'ana@example.com',
        macrodomain: 'Business Line',
        submittedAt: '2026-11-18T00:00:00.000Z',
        priorities: [{ motivator: 'Curiosidad', priorityOrder: 1 }],
        impacts: [{ motivator: 'Curiosidad', impact: 2 }],
      },
    });
  });

  it('throws NotFoundException when the record id does not exist at all', async () => {
    const { service } = makeGetMotivatorResultService({ data: null, error: null });

    await expect(service.getMotivatorResult('token', 'user-1', 'not-mine')).rejects.toThrow(
      'Record not found',
    );
  });

  it('throws NotFoundException when the record exists but belongs to a different user (explicit app-level check, SELECT RLS no longer filters this)', async () => {
    const { service } = makeGetMotivatorResultService({
      data: { user_id: 'user-2', architect_email: 'ana@example.com' },
      error: null,
    });

    await expect(service.getMotivatorResult('token', 'user-1', 'record-1')).rejects.toThrow(
      'Record not found',
    );
  });

  it('matches the submission case-insensitively via .ilike(), not .eq()', async () => {
    const { service, serviceRoleFrom } = makeGetMotivatorResultService(
      { data: { user_id: 'user-1', architect_email: '  Ana@Example.com  ' }, error: null },
      { data: null, error: null },
    );

    await service.getMotivatorResult('token', 'user-1', 'record-1');

    const queryBuilder = serviceRoleFrom.mock.results[0].value;
    expect(queryBuilder.ilike).toHaveBeenCalledWith('email', 'Ana@Example.com');
  });
});

describe('RecordsService.create/update — architect-name uniqueness (app-level, not a DB constraint)', () => {
  /** Queues one result per `client.from(...)` call, in order: the
   * duplicate-name pre-check first, then the actual insert/update. */
  function makeService(...queuedResults: Array<{ data: any; error: any }>) {
    let callIndex = 0;
    const fromMock = jest.fn().mockImplementation(() => {
      const result = queuedResults[callIndex++];
      const query: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        neq: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        insert: jest.fn().mockReturnThis(),
        update: jest.fn().mockReturnThis(),
        maybeSingle: jest.fn().mockResolvedValue(result),
        single: jest.fn().mockResolvedValue(result),
      };
      // The duplicate-name pre-check awaits the query directly (ends in
      // .limit(1), no .maybeSingle()/.single() call) — make it thenable.
      query.then = (resolve: any) => resolve(result);
      return query;
    });
    const client = { from: fromMock };
    const db = {
      getUserClient: jest.fn().mockReturnValue(client),
    } as unknown as DatabaseService;
    const motivatorsService = {
      seedForRecord: jest.fn().mockResolvedValue(undefined),
    } as unknown as MotivatorsService;
    const service = new RecordsService(db, motivatorsService);
    return { service, fromMock };
  }

  it('create() throws ConflictException when an architect with that name already exists', async () => {
    const { service } = makeService({ data: [{ id: 'existing-1' }], error: null });

    await expect(
      service.create('token', 'user-1', { architectName: 'Ana Pérez' } as any),
    ).rejects.toThrow('Architect already exists');
  });

  it('create() succeeds when no name collision exists', async () => {
    const { service } = makeService(
      { data: [], error: null },
      { data: { id: 'new-1', architect_name: 'Ana Pérez' }, error: null },
    );

    const result = await service.create('token', 'user-1', { architectName: 'Ana Pérez' } as any);
    expect(result.id).toBe('new-1');
  });

  it('the duplicate-name pre-check is scoped to the caller\'s own user_id, not global (shared roster: another user may legitimately have an architect with the same name)', async () => {
    const { service, fromMock } = makeService(
      { data: [], error: null },
      { data: { id: 'new-1', architect_name: 'Ana Pérez' }, error: null },
    );

    await service.create('token', 'user-1', { architectName: 'Ana Pérez' } as any);

    const preCheckQuery = fromMock.mock.results[0].value;
    expect(preCheckQuery.eq).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('update() throws ConflictException when renaming to a name another of the caller\'s own records already has', async () => {
    const { service } = makeService({ data: [{ id: 'other-record' }], error: null });

    await expect(
      service.update('token', 'user-1', 'record-1', { architectName: 'Ana Pérez' } as any),
    ).rejects.toThrow('Architect already exists');
  });

  it('update() excludes the record itself from the collision check (renaming to its own current name is fine)', async () => {
    const { service, fromMock } = makeService(
      { data: [], error: null },
      { data: { id: 'record-1', architect_name: 'Ana Pérez' }, error: null },
    );

    await service.update('token', 'user-1', 'record-1', { architectName: 'Ana Pérez' } as any);

    const preCheckQuery = fromMock.mock.results[0].value;
    expect(preCheckQuery.neq).toHaveBeenCalledWith('id', 'record-1');
  });

  it('does not throw a false positive when 2+ existing records already share a name (e.g. from an earlier import)', async () => {
    const { service } = makeService({
      data: [{ id: 'dup-1' }, { id: 'dup-2' }],
      error: null,
    });

    await expect(
      service.create('token', 'user-1', { architectName: 'Imported Architect' } as any),
    ).rejects.toThrow('Architect already exists');
  });

  it('update() skips the duplicate-name check entirely when architectName is not part of the patch', async () => {
    const { service, fromMock } = makeService({
      data: { id: 'record-1', prep_value: 'nuevo valor' },
      error: null,
    });

    await service.update('token', 'user-1', 'record-1', { prepValue: 'nuevo valor' } as any);

    // Only one client.from() call (the update itself) — no pre-check call.
    expect(fromMock).toHaveBeenCalledTimes(1);
  });

  it('update()\'s write itself is also explicitly scoped to the caller\'s own user_id (defense in depth alongside RLS\'s UPDATE policy)', async () => {
    const { service, fromMock } = makeService({
      data: { id: 'record-1', prep_value: 'nuevo valor' },
      error: null,
    });

    await service.update('token', 'user-1', 'record-1', { prepValue: 'nuevo valor' } as any);

    const updateQuery = fromMock.mock.results[0].value;
    expect(updateQuery.eq).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('update() returns NotFoundException when the record belongs to a different user — the explicit .eq(user_id) makes the write match 0 rows, same as if RLS alone had blocked it', async () => {
    const { service } = makeService({ data: null, error: null });

    await expect(
      service.update('token', 'user-1', 'someone-elses-record', { prepValue: 'x' } as any),
    ).rejects.toThrow('Record not found');
  });
});

describe('RecordsService.remove', () => {
  function makeService(result: { data: any; error: any }) {
    const deleteMock = jest.fn().mockReturnThis();
    const eqMock = jest.fn().mockReturnThis();
    const fromMock = jest.fn().mockReturnValue({
      delete: deleteMock,
      eq: eqMock,
      select: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue(result),
    });
    const client = { from: fromMock };
    const db = {
      getUserClient: jest.fn().mockReturnValue(client),
    } as unknown as DatabaseService;
    const motivatorsService = {} as unknown as MotivatorsService;
    const service = new RecordsService(db, motivatorsService);
    return { service, fromMock, deleteMock, eqMock };
  }

  it('deletes the record and returns its id when the caller owns it', async () => {
    const { service } = makeService({ data: { id: 'record-1' }, error: null });

    const result = await service.remove('token', 'user-1', 'record-1');

    expect(result).toEqual({ id: 'record-1' });
  });

  it("the delete query is explicitly scoped to the caller's own user_id (defense in depth alongside RLS's DELETE policy)", async () => {
    const { service, eqMock } = makeService({ data: { id: 'record-1' }, error: null });

    await service.remove('token', 'user-1', 'record-1');

    expect(eqMock).toHaveBeenCalledWith('id', 'record-1');
    expect(eqMock).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('throws NotFoundException when the id does not exist at all', async () => {
    const { service } = makeService({ data: null, error: null });

    await expect(service.remove('token', 'user-1', 'missing')).rejects.toThrow('Record not found');
  });

  it("throws NotFoundException when the record belongs to a different user — the explicit .eq(user_id) makes the delete match 0 rows, same as if RLS alone had blocked it", async () => {
    const { service } = makeService({ data: null, error: null });

    await expect(
      service.remove('token', 'user-1', 'someone-elses-record'),
    ).rejects.toThrow('Record not found');
  });
});
