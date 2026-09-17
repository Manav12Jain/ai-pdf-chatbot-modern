export type RetrieverProvider = 'supabase';

export interface GraphConfig {
  queryModel: string;
  retrieverProvider: RetrieverProvider;
  k: number;
  threadId: string;
}

export const defaultGraphConfig: GraphConfig = {
  queryModel: 'gemini-3.5-flash-lite',
  retrieverProvider: 'supabase',
  k: 3,
  threadId: '',
};