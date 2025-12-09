/**
 * Analysis API routes.
 */

import { Router, Request, Response } from 'express';
import { getDatabase } from '../db/connection.js';
import { Analyst, LLMProvider } from '../ai/analyst.js';

const router = Router();

// Store analyst sessions by session ID
const sessions = new Map<string, Analyst>();

function getOrCreateSession(sessionId: string, provider: LLMProvider): Analyst {
  if (!sessions.has(sessionId)) {
    const db = getDatabase();
    sessions.set(sessionId, new Analyst(db, provider));
  }
  return sessions.get(sessionId)!;
}

/**
 * POST /api/analyze
 * Run an analysis query
 */
router.post('/analyze', async (req: Request, res: Response) => {
  try {
    const { question, sessionId, provider = 'anthropic', dateFrom, dateTo } = req.body;

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const analyst = getOrCreateSession(sessionId || 'default', provider);

    // Set date context if provided
    if (dateFrom || dateTo) {
      analyst.setContext(
        dateFrom ? new Date(dateFrom) : undefined,
        dateTo ? new Date(dateTo) : undefined
      );
    }

    const result = await analyst.analyze(question);

    return res.json({
      success: !result.error,
      response: result.response,
      sql: result.sql,
      queryResult: result.queryResult,
      error: result.error,
    });
  } catch (error) {
    console.error('Analysis error:', error);
    return res.status(500).json({ error: 'Analysis failed' });
  }
});

/**
 * POST /api/report
 * Generate a report from the current session
 */
router.post('/report', async (req: Request, res: Response) => {
  try {
    const { sessionId = 'default', provider = 'anthropic' } = req.body;

    const analyst = sessions.get(sessionId);
    if (!analyst) {
      return res.status(404).json({ error: 'No active session found' });
    }

    const report = await analyst.generateReport();

    return res.json({
      success: true,
      report,
    });
  } catch (error) {
    console.error('Report generation error:', error);
    return res.status(500).json({ error: 'Report generation failed' });
  }
});

/**
 * POST /api/session/reset
 * Reset the current analysis session
 */
router.post('/session/reset', (req: Request, res: Response) => {
  const { sessionId = 'default' } = req.body;

  const analyst = sessions.get(sessionId);
  if (analyst) {
    analyst.resetContext();
  }

  return res.json({ success: true });
});

/**
 * DELETE /api/session
 * Delete an analysis session
 */
router.delete('/session', (req: Request, res: Response) => {
  const { sessionId = 'default' } = req.body;

  sessions.delete(sessionId);

  return res.json({ success: true });
});

/**
 * GET /api/venues
 * Get list of available venues/outlets
 */
router.get('/venues', async (_req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const result = await db.getVenues();

    return res.json({
      success: true,
      venues: result.rows.map((r) => r.outlet as string),
    });
  } catch (error) {
    console.error('Failed to fetch venues:', error);
    return res.status(500).json({ error: 'Failed to fetch venues' });
  }
});

/**
 * GET /api/health
 * Health check endpoint
 */
router.get('/health', async (_req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const dbOk = await db.testConnection();

    return res.json({
      status: dbOk ? 'healthy' : 'degraded',
      database: dbOk ? 'connected' : 'disconnected',
    });
  } catch (error) {
    return res.json({
      status: 'unhealthy',
      database: 'error',
    });
  }
});

export default router;
