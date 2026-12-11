/**
 * LexiShield - AI-powered contract risk analysis
 * @module lexishield
 */

const createServer = require('./server');

/**
 * Starts the LexiShield API server
 * @param {Object} options - Configuration options
 * @param {string} options.DATABASE_URL - Neon/Postgres connection string. Required.
 * @param {string} options.GROQ_API_KEY - Groq API key. Required.
 * @param {number} [options.PORT=3000] - Port to run server on
 * @returns {import('express').Application} Express app instance
 * @throws {Error} If DATABASE_URL or GROQ_API_KEY is missing
 */
function startServer(options = {}) {
  const DATABASE_URL = options.DATABASE_URL || process.env.DATABASE_URL;
  const GROQ_API_KEY = options.GROQ_API_KEY || process.env.GROQ_API_KEY;

  if (!DATABASE_URL) {
    throw new Error('LexiShield: DATABASE_URL is required. Pass it to startServer({ DATABASE_URL }) or set env var.');
  }
  if (!GROQ_API_KEY) {
    throw new Error('LexiShield: GROQ_API_KEY is required. Pass it to startServer({ GROQ_API_KEY }) or set env var.');
  }

  const app = createServer({ DATABASE_URL, GROQ_API_KEY });
  const PORT = options.PORT || process.env.PORT || 3000;

  return app.listen(PORT, () => {
    console.log(`LexiShield API running on port ${PORT}`);
  });
}

/**
 * Creates an Express app without starting the server
 * Useful for testing or mounting in another app
 * @param {Object} options - Same as startServer options
 * @returns {import('express').Application} Express app instance
 */
function createApp(options = {}) {
  const DATABASE_URL = options.DATABASE_URL || process.env.DATABASE_URL;
  const GROQ_API_KEY = options.GROQ_API_KEY || process.env.GROQ_API_KEY;

  if (!DATABASE_URL) {
    throw new Error('LexiShield: DATABASE_URL is required');
  }
  if (!GROQ_API_KEY) {
    throw new Error('LexiShield: GROQ_API_KEY is required');
  }

  return createServer({ DATABASE_URL, GROQ_API_KEY });
}

module.exports = {
  startServer,
  createApp
};
