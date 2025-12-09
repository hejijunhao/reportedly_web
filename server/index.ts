/**
 * Express server for Reportedly Web API.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import analysisRoutes from './routes/analysis.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api', analysisRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Reportedly API server running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health`);
});
