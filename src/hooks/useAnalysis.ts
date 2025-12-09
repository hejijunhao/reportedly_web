import { useState, useCallback } from 'react';
import type { Message, LLMProvider, DateRange } from '../types';
import { analyze, generateReport, resetSession } from '../lib/api';

export function useAnalysis() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [provider, setProvider] = useState<LLMProvider>('anthropic');
  const [dateRange, setDateRange] = useState<DateRange>({ label: 'All time' });
  const [sessionId] = useState(() => crypto.randomUUID());

  const sendQuestion = useCallback(
    async (question: string) => {
      setIsLoading(true);

      // Add user message
      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content: question,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);

      try {
        const result = await analyze(question, {
          sessionId,
          provider,
          dateFrom: dateRange.from,
          dateTo: dateRange.to,
        });

        // Add assistant message
        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: result.response,
          sql: result.sql,
          queryResult: result.queryResult,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } catch (error) {
        const errorMessage: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, errorMessage]);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, provider, dateRange]
  );

  const exportReport = useCallback(async () => {
    setIsLoading(true);
    try {
      const report = await generateReport(sessionId);
      return report;
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  const reset = useCallback(async () => {
    await resetSession(sessionId);
    setMessages([]);
  }, [sessionId]);

  return {
    messages,
    isLoading,
    provider,
    setProvider,
    dateRange,
    setDateRange,
    sendQuestion,
    exportReport,
    reset,
  };
}
