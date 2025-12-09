/**
 * Vercel Serverless Function for analysis.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { generateText, CoreMessage } from 'ai';
import pg from 'pg';

import { SCHEMA_CONTEXT, SCHEMA_SUMMARY } from '../server/db/schema';

const { Pool } = pg;

// Query validation patterns
const WRITE_PATTERNS = [
  /\bINSERT\b/i, /\bUPDATE\b/i, /\bDELETE\b/i, /\bDROP\b/i,
  /\bTRUNCATE\b/i, /\bALTER\b/i, /\bCREATE\b/i, /\bGRANT\b/i,
  /\bREVOKE\b/i, /\bEXECUTE\b/i, /\bCALL\b/i, /\bCOPY\b/i, /\bIMPORT\b/i,
];

function validateQuery(query: string): void {
  let cleanQuery = query.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const pattern of WRITE_PATTERNS) {
    if (pattern.test(cleanQuery)) {
      throw new Error('Query contains write operations. Only SELECT queries are allowed.');
    }
  }
  const stripped = cleanQuery.trim().toUpperCase();
  if (!stripped.startsWith('SELECT') && !stripped.startsWith('WITH') && !stripped.startsWith('EXPLAIN')) {
    throw new Error('Query must start with SELECT, WITH, or EXPLAIN.');
  }
}

function getSystemPrompt(isFollowup: boolean, dateFrom?: string, dateTo?: string): string {
  const schema = isFollowup ? SCHEMA_SUMMARY : SCHEMA_CONTEXT;
  let prompt = `You are an expert data analyst for a restaurant & F&B group in Singapore. Your role is to help analyze sales, orders, and reservations data to provide actionable business insights.

## Your Capabilities
1. **Generate SQL Queries**: Write PostgreSQL queries to fetch relevant data
2. **Analyze Results**: Interpret query results and identify patterns, trends, anomalies
3. **Provide Insights**: Offer business recommendations based on data

## Database Schema
${schema}

## Response Format
When the user asks a question:
1. Acknowledge the question and explain your approach briefly
2. Generate SQL wrapped in \`\`\`sql ... \`\`\` blocks
3. After receiving results, provide Key Findings, Insights, and Recommendations

## Important Rules
1. **READ-ONLY**: Only generate SELECT queries
2. **Date Handling**: Data is stored in UTC
3. **Currency**: All monetary values are in SGD
4. For sales/revenue, use \`total_before_tax_gst\` on completed orders`;

  if (dateFrom || dateTo) {
    prompt += `\n\n## Current Analysis Context`;
    if (dateFrom) prompt += `\nDate from: ${dateFrom}`;
    if (dateTo) prompt += `\nDate to: ${dateTo}`;
  }

  return prompt;
}

function extractSql(text: string): string | null {
  const matches = [...text.matchAll(/```sql\s*([\s\S]*?)\s*```/gi)];
  return matches.length > 0 ? matches[0][1].trim() : null;
}

// In-memory session storage (for demo; use Redis/DB in production)
const sessions = new Map<string, CoreMessage[]>();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { question, sessionId = 'default', provider = 'anthropic', dateFrom, dateTo } = req.body;

  if (!question) {
    return res.status(400).json({ error: 'Question is required' });
  }

  // Get or create session messages
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, []);
  }
  const messages = sessions.get(sessionId)!;
  const isFollowup = messages.length > 0;

  // Add user message
  messages.push({ role: 'user', content: question });

  try {
    const model = provider === 'anthropic'
      ? anthropic('claude-sonnet-4-20250514')
      : openai('gpt-4o');

    // Get LLM response with SQL
    const { text: response } = await generateText({
      model,
      system: getSystemPrompt(isFollowup, dateFrom, dateTo),
      messages,
    });

    const sql = extractSql(response);

    if (sql) {
      // Validate and execute query
      validateQuery(sql);

      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      const client = await pool.connect();

      try {
        await client.query('BEGIN READ ONLY');
        const result = await client.query(sql);
        await client.query('COMMIT');

        const queryResult = {
          rows: result.rows,
          columns: result.fields.map(f => f.name),
          rowCount: result.rowCount ?? 0,
        };

        // Format results for LLM
        const headers = queryResult.columns;
        const headerRow = '| ' + headers.join(' | ') + ' |';
        const sepRow = '| ' + headers.map(() => '---').join(' | ') + ' |';
        const dataRows = queryResult.rows.slice(0, 50).map(row =>
          '| ' + headers.map(col => String(row[col] ?? '')).join(' | ') + ' |'
        );
        const resultsText = [headerRow, sepRow, ...dataRows].join('\n');

        // Update messages and get analysis
        messages.push({ role: 'assistant', content: response });
        messages.push({ role: 'user', content: `Query results:\n\n${resultsText}\n\nPlease analyze these results.` });

        const { text: analysis } = await generateText({
          model,
          system: getSystemPrompt(true, dateFrom, dateTo),
          messages,
        });

        messages.push({ role: 'assistant', content: analysis });

        return res.json({
          success: true,
          response: analysis,
          sql,
          queryResult,
        });
      } finally {
        client.release();
        await pool.end();
      }
    } else {
      messages.push({ role: 'assistant', content: response });
      return res.json({ success: true, response });
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    return res.json({ success: false, response: errorMsg, error: errorMsg });
  }
}
