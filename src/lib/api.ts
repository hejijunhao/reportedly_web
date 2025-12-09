import type { AnalysisResponse, LLMProvider } from '../types';

const API_BASE = '/api';

export async function analyze(
  question: string,
  options?: {
    sessionId?: string;
    provider?: LLMProvider;
    dateFrom?: Date;
    dateTo?: Date;
  }
): Promise<AnalysisResponse> {
  const response = await fetch(`${API_BASE}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      sessionId: options?.sessionId,
      provider: options?.provider,
      dateFrom: options?.dateFrom?.toISOString(),
      dateTo: options?.dateTo?.toISOString(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Analysis request failed: ${response.statusText}`);
  }

  return response.json();
}

export async function generateReport(sessionId?: string): Promise<string> {
  const response = await fetch(`${API_BASE}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });

  if (!response.ok) {
    throw new Error(`Report generation failed: ${response.statusText}`);
  }

  const data = await response.json();
  return data.report;
}

export async function resetSession(sessionId?: string): Promise<void> {
  await fetch(`${API_BASE}/session/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
}

export async function getVenues(): Promise<string[]> {
  const response = await fetch(`${API_BASE}/venues`);

  if (!response.ok) {
    throw new Error(`Failed to fetch venues: ${response.statusText}`);
  }

  const data = await response.json();
  return data.venues;
}

export async function checkHealth(): Promise<{
  status: string;
  database: string;
}> {
  const response = await fetch(`${API_BASE}/health`);
  return response.json();
}
