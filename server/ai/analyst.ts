/**
 * AI Analyst - Orchestrates LLM interactions for data analysis.
 *
 * This module coordinates between:
 * - User questions
 * - LLM query generation
 * - Database execution
 * - Result interpretation
 */

import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { generateText, CoreMessage, LanguageModel } from 'ai';

import { DatabaseConnection, QueryResult, QueryValidationError } from '../db/connection.js';
import { getSystemPrompt, getReportPrompt } from './system-prompt.js';

export interface AnalysisContext {
  dateFrom?: Date;
  dateTo?: Date;
  messages: CoreMessage[];
  queriesExecuted: string[];
  resultsHistory: QueryResult[];
}

export interface AnalysisResult {
  response: string;
  sql?: string;
  queryResult?: QueryResult;
  error?: string;
}

function createContext(): AnalysisContext {
  return {
    messages: [],
    queriesExecuted: [],
    resultsHistory: [],
  };
}

/**
 * Extract SQL query from LLM response.
 */
function extractSql(text: string): string | null {
  const pattern = /```sql\s*([\s\S]*?)\s*```/gi;
  const matches = [...text.matchAll(pattern)];
  if (matches.length > 0) {
    return matches[0][1].trim();
  }
  return null;
}

/**
 * Format query results as markdown table for LLM context.
 */
function formatResultsForLLM(result: QueryResult, maxRows: number = 50): string {
  if (result.rows.length === 0) {
    return 'No results returned.';
  }

  const displayRows = result.rows.slice(0, maxRows);
  const truncated =
    result.rows.length > maxRows
      ? `\n... (${result.rows.length - maxRows} more rows)`
      : '';

  // Build markdown table
  const headers = result.columns;
  const headerRow = '| ' + headers.join(' | ') + ' |';
  const separatorRow = '| ' + headers.map(() => '---').join(' | ') + ' |';
  const dataRows = displayRows.map(
    (row) =>
      '| ' +
      headers.map((col) => String(row[col] ?? '')).join(' | ') +
      ' |'
  );

  return [headerRow, separatorRow, ...dataRows].join('\n') + truncated;
}

export type LLMProvider = 'anthropic' | 'openai';

function getModel(provider: LLMProvider): LanguageModel {
  if (provider === 'anthropic') {
    return anthropic('claude-sonnet-4-20250514');
  }
  return openai('gpt-4o');
}

export class Analyst {
  private db: DatabaseConnection;
  private provider: LLMProvider;
  private context: AnalysisContext;

  constructor(db: DatabaseConnection, provider: LLMProvider = 'anthropic') {
    this.db = db;
    this.provider = provider;
    this.context = createContext();
  }

  setContext(dateFrom?: Date, dateTo?: Date): void {
    if (dateFrom) this.context.dateFrom = dateFrom;
    if (dateTo) this.context.dateTo = dateTo;
  }

  private getSystemPromptWithContext(isFollowup: boolean = false): string {
    let basePrompt = getSystemPrompt(isFollowup);

    const contextInfo: string[] = [];
    if (this.context.dateFrom) {
      contextInfo.push(`Date from: ${this.context.dateFrom.toISOString()}`);
    }
    if (this.context.dateTo) {
      contextInfo.push(`Date to: ${this.context.dateTo.toISOString()}`);
    }

    if (contextInfo.length > 0) {
      basePrompt += `\n\n## Current Analysis Context\n${contextInfo.join('\n')}`;
    }

    return basePrompt;
  }

  /**
   * Analyze data based on user question.
   */
  async analyze(question: string): Promise<AnalysisResult> {
    const isFollowup = this.context.messages.length > 0;

    // Add user message to history
    this.context.messages.push({ role: 'user', content: question });

    try {
      // Get initial response with SQL query
      const model = getModel(this.provider);
      const { text: response } = await generateText({
        model,
        system: this.getSystemPromptWithContext(isFollowup),
        messages: this.context.messages,
      });

      // Extract SQL from response
      const sql = extractSql(response);

      if (sql) {
        try {
          // Execute query
          const queryResult = await this.db.executeQuery(sql);

          // Store for history
          this.context.queriesExecuted.push(sql);
          this.context.resultsHistory.push(queryResult);

          // Format results for LLM
          const resultsText = formatResultsForLLM(queryResult);

          // Add assistant response and results to history
          this.context.messages.push({ role: 'assistant', content: response });
          this.context.messages.push({
            role: 'user',
            content: `Query results:\n\n${resultsText}\n\nPlease analyze these results and provide insights.`,
          });

          // Get analysis of results
          const { text: analysis } = await generateText({
            model,
            system: this.getSystemPromptWithContext(true),
            messages: this.context.messages,
          });

          // Add final analysis to history
          this.context.messages.push({ role: 'assistant', content: analysis });

          return {
            response: analysis,
            sql,
            queryResult,
          };
        } catch (error) {
          const errorMsg =
            error instanceof QueryValidationError
              ? `Query validation failed: ${error.message}`
              : `Query execution failed: ${error}`;

          this.context.messages.push({
            role: 'assistant',
            content: `Error: ${errorMsg}`,
          });

          return {
            response: errorMsg,
            sql,
            error: errorMsg,
          };
        }
      } else {
        // No SQL in response - just return the response
        this.context.messages.push({ role: 'assistant', content: response });
        return { response };
      }
    } catch (error) {
      const errorMsg = `LLM request failed: ${error}`;
      return {
        response: errorMsg,
        error: errorMsg,
      };
    }
  }

  /**
   * Generate a markdown report from the conversation.
   */
  async generateReport(): Promise<string> {
    if (this.context.messages.length === 0) {
      return 'No analysis to report.';
    }

    const reportRequest = getReportPrompt().replace(
      '{date}',
      new Date().toISOString().split('T')[0]
    );

    this.context.messages.push({ role: 'user', content: reportRequest });

    const model = getModel(this.provider);
    const { text: report } = await generateText({
      model,
      system: this.getSystemPromptWithContext(true),
      messages: this.context.messages,
      maxTokens: 8000,
    });

    return report;
  }

  /**
   * Reset the analysis context for a new session.
   */
  resetContext(): void {
    this.context = createContext();
  }

  /**
   * Get current conversation history.
   */
  getMessages(): CoreMessage[] {
    return this.context.messages;
  }
}
