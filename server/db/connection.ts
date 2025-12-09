/**
 * Database connection management with read-only safety enforcement.
 *
 * Multiple layers of protection to ensure no write operations can occur:
 * 1. Query validation - blocks INSERT, UPDATE, DELETE, etc.
 * 2. Read-only transaction mode
 * 3. Recommendation to use a read-only database user
 */

import pg from 'pg';

const { Pool } = pg;

// Patterns that indicate write operations
const WRITE_PATTERNS = [
  /\bINSERT\b/i,
  /\bUPDATE\b/i,
  /\bDELETE\b/i,
  /\bDROP\b/i,
  /\bTRUNCATE\b/i,
  /\bALTER\b/i,
  /\bCREATE\b/i,
  /\bGRANT\b/i,
  /\bREVOKE\b/i,
  /\bEXECUTE\b/i,
  /\bCALL\b/i,
  /\bCOPY\b/i,
  /\bIMPORT\b/i,
];

export class QueryValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QueryValidationError';
  }
}

export interface QueryResult {
  rows: Record<string, unknown>[];
  columns: string[];
  rowCount: number;
}

export class DatabaseConnection {
  private pool: pg.Pool | null = null;
  private databaseUrl: string;

  constructor(databaseUrl: string) {
    this.databaseUrl = databaseUrl;
  }

  private getPool(): pg.Pool {
    if (!this.pool) {
      this.pool = new Pool({
        connectionString: this.databaseUrl,
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });
    }
    return this.pool;
  }

  /**
   * Validate that a query is read-only.
   */
  validateQuery(query: string): void {
    // Remove comments and normalize
    let cleanQuery = query.replace(/--.*$/gm, '');
    cleanQuery = cleanQuery.replace(/\/\*[\s\S]*?\*\//g, '');

    // Check for write operations
    for (const pattern of WRITE_PATTERNS) {
      if (pattern.test(cleanQuery)) {
        throw new QueryValidationError(
          'Query contains write operations. Only SELECT queries are allowed.'
        );
      }
    }

    // Ensure it starts with SELECT, WITH, or EXPLAIN
    const stripped = cleanQuery.trim().toUpperCase();
    if (
      !stripped.startsWith('SELECT') &&
      !stripped.startsWith('WITH') &&
      !stripped.startsWith('EXPLAIN')
    ) {
      throw new QueryValidationError(
        'Query must start with SELECT, WITH, or EXPLAIN.'
      );
    }
  }

  /**
   * Execute a read-only SQL query.
   */
  async executeQuery(query: string): Promise<QueryResult> {
    // Validate before execution
    this.validateQuery(query);

    const client = await this.getPool().connect();
    try {
      // Start read-only transaction
      await client.query('BEGIN READ ONLY');

      const result = await client.query(query);

      await client.query('COMMIT');

      return {
        rows: result.rows,
        columns: result.fields.map((f) => f.name),
        rowCount: result.rowCount ?? 0,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Test database connection.
   */
  async testConnection(): Promise<boolean> {
    try {
      const client = await this.getPool().connect();
      await client.query('SELECT 1');
      client.release();
      return true;
    } catch (error) {
      console.error('Database connection failed:', error);
      return false;
    }
  }

  /**
   * Fetch all venues/outlets that have order data.
   */
  async getVenues(): Promise<QueryResult> {
    return this.executeQuery(
      'SELECT DISTINCT outlet FROM orders ORDER BY outlet'
    );
  }

  /**
   * Close the database connection pool.
   */
  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}

// Singleton instance
let dbInstance: DatabaseConnection | null = null;

export function getDatabase(): DatabaseConnection {
  if (!dbInstance) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL environment variable is required');
    }
    dbInstance = new DatabaseConnection(databaseUrl);
  }
  return dbInstance;
}
