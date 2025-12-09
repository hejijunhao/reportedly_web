/**
 * Health check endpoint.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import pg from 'pg';

const { Pool } = pg;

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    await pool.end();

    return res.json({ status: 'healthy', database: 'connected' });
  } catch {
    return res.json({ status: 'unhealthy', database: 'error' });
  }
}
