export interface QueryResult {
  rows: Record<string, unknown>[];
  columns: string[];
  rowCount: number;
}

export interface AnalysisResponse {
  success: boolean;
  response: string;
  sql?: string;
  queryResult?: QueryResult;
  error?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sql?: string;
  queryResult?: QueryResult;
  timestamp: Date;
}

export type LLMProvider = 'anthropic' | 'openai';

export interface DateRange {
  from?: Date;
  to?: Date;
  label: string;
}
