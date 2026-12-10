import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../lib/apiClient';
import type {
  DashboardMetricsResponse,
  DashboardRadarsResponse,
  MotivatorsSummaryResponse,
  RecordsListResponse,
  RecordRow,
  ScopeProgressResponse,
  SettingsResponse,
  StatusFilter,
} from '../types/api';

function buildQuery(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v != null && v !== '' && v !== 'all');
  if (entries.length === 0) return '';
  return '?' + entries.map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`).join('&');
}

export function useDashboardData() {
  const [macrodomain, setMacrodomain] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [macrodomainOptions, setMacrodomainOptions] = useState<string[]>([]);
  const [completionSum, setCompletionSum] = useState(0);
  const [metrics, setMetrics] = useState<DashboardMetricsResponse | null>(null);
  const [radars, setRadars] = useState<DashboardRadarsResponse | null>(null);
  const [motivatorsSummary, setMotivatorsSummary] = useState<MotivatorsSummaryResponse | null>(
    null,
  );
  const [settings, setSettings] = useState<SettingsResponse>({ targetScope: 5 });
  const [loading, setLoading] = useState(false);
  const [refetchIndex, setRefetchIndex] = useState(0);

  const refetch = useCallback(() => setRefetchIndex((i) => i + 1), []);

  // Macrodomain options + scope progress: derived from the full unfiltered
  // record set — never affected by the Home page's macrodomain/status
  // filter, since the scope target tracks the whole pilot.
  useEffect(() => {
    apiClient
      .get<RecordsListResponse>('/api/records?limit=200')
      .then((res) => {
        const unique = Array.from(
          new Set(
            res.records
              .map((r) => (r.macrodomain ?? '').trim())
              .filter((m) => m.length > 0),
          ),
        ).sort();
        setMacrodomainOptions(unique);
      })
      .catch(() => setMacrodomainOptions([]));

    apiClient
      .get<ScopeProgressResponse>('/api/dashboard/scope-progress')
      .then((res) => setCompletionSum(res.completionSum))
      .catch(() => setCompletionSum(0));
  }, [refetchIndex]);

  // Filtered records + metrics + radars.
  useEffect(() => {
    setLoading(true);
    const query = buildQuery({ macrodomain, status });

    Promise.all([
      apiClient.get<RecordsListResponse>(`/api/records${query}`),
      apiClient.get<DashboardMetricsResponse>(`/api/dashboard/metrics${buildQuery({ macrodomain })}`),
      apiClient.get<DashboardRadarsResponse>(`/api/dashboard/radars${buildQuery({ macrodomain })}`),
      apiClient.get<MotivatorsSummaryResponse>(
        `/api/dashboard/motivators-summary${buildQuery({ macrodomain })}`,
      ),
    ])
      .then(([recordsRes, metricsRes, radarsRes, motivatorsSummaryRes]) => {
        setRecords(recordsRes.records);
        setMetrics(metricsRes);
        setRadars(radarsRes);
        setMotivatorsSummary(motivatorsSummaryRes);
      })
      .finally(() => setLoading(false));
  }, [macrodomain, status, refetchIndex]);

  // Settings (scope tracker target).
  useEffect(() => {
    apiClient
      .get<SettingsResponse>('/api/settings')
      .then(setSettings)
      .catch(() => setSettings({ targetScope: 5 }));
  }, []);

  const updateTargetScope = useCallback((targetScope: number) => {
    setSettings({ targetScope });
    apiClient.patch<SettingsResponse>('/api/settings', { targetScope }).catch(() => {});
  }, []);

  const createRecord = useCallback(
    async (architectName: string, recordMacrodomain: string) => {
      const created = await apiClient.post<{ id: string }>('/api/records', {
        architectName,
        macrodomain: recordMacrodomain,
      });
      refetch();
      return created.id;
    },
    [refetch],
  );

  const deleteRecord = useCallback(
    async (id: string) => {
      await apiClient.delete(`/api/records/${id}`);
      // Re-fetches records/metrics/radars/scope-progress so the roster row
      // disappears and every count/chart recomputes without the deleted
      // record in one shot.
      refetch();
    },
    [refetch],
  );

  return {
    macrodomain,
    setMacrodomain,
    status,
    setStatus,
    records,
    macrodomainOptions,
    completionSum,
    metrics,
    radars,
    motivatorsSummary,
    settings,
    updateTargetScope,
    loading,
    refetch,
    createRecord,
    deleteRecord,
  };
}
