const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');

// Load env vars only when this file runs directly, not when imported
if (require.main === module) {
  dotenv.config();
}

function createServer(config) {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(express.json({ limit: '10mb' }));

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
  });
  app.use('/analyze', limiter);

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'lexishield' });
  });

  // Main analysis route - replace with your actual Groq logic
  app.post('/analyze', async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) {
        return res.status(400).json({ error: 'Missing "text" field in request body' });
      }

      // TODO: Add your Groq SDK call here using config.GROQ_API_KEY
      // TODO: Add your Neon DB call here using config.DATABASE_URL

      res.json({
        message: 'Analysis complete',
        riskLevel: 'medium',
        summary: 'Mock response - replace with real Groq output'
      });
    } catch (error) {
      console.error('Analysis error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}

module.exports = createServer;
