export interface RecordRow {
  id: string;
  architect_name: string | null;
  macrodomain: string | null;
  initiative_name: string | null;
  initiative_status: string | null;
  gaps: Array<{ text?: string; type?: string }> | null;
  csat_score: number | null;
  isComplete: boolean;
  /** Shared roster: true only for records the current user owns — the
   * backend computes this (record.user_id === caller), the frontend never
   * compares raw ids. Controls whether "Abrir" shows for this row. */
  isOwner: boolean;
}

export interface RecordsListResponse {
  records: RecordRow[];
  total: number;
  hasMore: boolean;
}

export interface DashboardMetricsResponse {
  totalArchitects: number;
  completeRecords: number;
  totalGaps: number;
  csatAverage: number | null;
  gapsByType: Record<string, number>;
}

export interface DashboardRadarsResponse {
  observationValues: number[];
  motivatorValues: number[];
}

export interface ScopeProgressResponse {
  completionSum: number;
}

export interface MotivatorsSummaryResponse {
  sampleSize: number;
  radar: Array<{ motivator: string; avgImpact: number }>;
  bars: Array<{ motivator: string; avgPriorityOrder: number }>;
}

export interface SettingsResponse {
  targetScope: number;
}

export type StatusFilter = 'all' | 'complete' | 'open';

export type BehaviorState = 'si' | 'par' | 'no' | 'na';

export interface BehaviorObservation {
  state: BehaviorState;
  fact: string;
  artifact: string;
}

export type WasteType = '' | 'Retrabajo' | 'Supuesto' | 'Espera' | 'Oportunidad';

export interface FlowStep {
  step: string;
  objective: string;
  with: string;
  out: string;
  waste: WasteType;
  observations: string;
}

export interface Gap {
  text: string;
  type: string;
  evidence: string;
  condition: string;
}

export type ConditionStatus = '' | 'si' | 'par' | 'no';

export interface ConditionEntry {
  status: ConditionStatus;
  evidence: string;
}

export interface RecordDetail {
  id: string;
  architect_name: string | null;
  macrodomain: string | null;
  initiative_name: string | null;
  initiative_status: string | null;
  business_referent: string | null;
  architect_email: string | null;
  prep_value: string | null;
  prep_barrier: string | null;
  behaviors: BehaviorObservation[] | null;
  flow_steps: FlowStep[] | null;
  debrief_strength: string | null;
  debrief_selfgap: string | null;
  debrief_block: string | null;
  debrief_try: string | null;
  flow_qa: string[] | null;
  gaps: Gap[] | null;
  conditions: ConditionEntry[] | null;
  csat_score: number | null;
  csat_comment: string | null;
  isComplete: boolean;
}

export interface UpdateRecordPayload {
  architectName?: string;
  macrodomain?: string;
  initiativeName?: string;
  initiativeStatus?: string;
  businessReferent?: string;
  architectEmail?: string;
  prepValue?: string;
  prepBarrier?: string;
  behaviors?: BehaviorObservation[];
  flowSteps?: FlowStep[];
  debriefStrength?: string;
  debriefSelfgap?: string;
  debriefBlock?: string;
  debriefTry?: string;
  flowQa?: string[];
  gaps?: Gap[];
  conditions?: ConditionEntry[];
  csatScore?: number | null;
  csatComment?: string;
}

export interface MotivatorItem {
  name: string;
  description: string;
  order: number;
  impact: number;
}

export interface MotivatorPriorityEntry {
  motivator: string;
  priorityOrder: number;
}

export interface MotivatorImpactEntry {
  motivator: string;
  impact: number;
}

export interface MotivatorResultData {
  name: string;
  email: string;
  macrodomain: string;
  submittedAt: string;
  priorities: MotivatorPriorityEntry[];
  impacts: MotivatorImpactEntry[];
}

export type MotivatorResultResponse =
  | { found: false }
  | { found: true; result: MotivatorResultData };
