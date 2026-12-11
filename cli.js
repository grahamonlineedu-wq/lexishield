#!/usr/bin/env node
const { startServer } = require('./index');
const dotenv = require('dotenv');

dotenv.config();

try {
  startServer();
} catch (error) {
  console.error('Failed to start LexiShield:', error.message);
  console.error('Make sure DATABASE_URL and GROQ_API_KEY are set in your .env file or passed as options.');
  process.exit(1);
}
