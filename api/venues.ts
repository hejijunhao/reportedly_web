/**
 * Venues endpoint.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import pg from 'pg';

const { Pool } = pg;

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const client = await pool.connect();

    await client.query('BEGIN READ ONLY');
    const result = await client.query('SELECT DISTINCT outlet FROM orders ORDER BY outlet');
    await client.query('COMMIT');

    client.release();
    await pool.end();

    return res.json({
      success: true,
      venues: result.rows.map(r => r.outlet),
    });
  } catch (error) {
    console.error('Failed to fetch venues:', error);
    return res.status(500).json({ error: 'Failed to fetch venues' });
  }
}
