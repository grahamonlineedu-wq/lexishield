import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '1 h'), // 10 requests per hour per IP
})

export default async function handler(req, res) {
  const ip = req.headers['x-forwarded-for'] ?? '127.0.0.1'
  const { success } = await ratelimit.limit(ip)
  if (!success) return res.status(429).json({ error: 'Rate limit: 10/hour' })

import Groq from 'groq-sdk'

export const config = {
  maxDuration: 60
}

// Fallback model chain - if first fails, tries next
const MODEL_CHAIN = [
  process.env.GROQ_MODEL,           // 1. Use env var if set
  'gemma2-9b-it',                   // 2. Google's stable model
  'llama3-groq-70b-8192-tool-use-preview', // 3. Groq flagship
  'llama-3.1-8b-instant'            // 4. Last resort fast model
].filter(Boolean) // removes undefined

export default async function handler(req, res) {
  // CORS for browser calls
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({
      error: 'Server configuration error',
      message: 'GROQ_API_KEY missing. Add it in Vercel → Settings → Environment Variables'
    })
  }

  const { document } = req.body
  if (!document || typeof document !== 'string' || document.length < 10) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Send JSON: {"document": "contract text min 10 chars"}'
    })
  }

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

  // Try each model until one works
  for (const model of MODEL_CHAIN) {
    try {
      const completion = await groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: 'You are LexiShield, a contract risk AI. Output ONLY valid JSON: {"risk_score": 0-100, "risk_level": "Low"|"Medium"|"High", "summary": string, "clauses": [{"type": string, "risk": "Low"|"Medium"|"High", "text": string, "explanation": string}]}. No markdown.'
          },
          {
            role: 'user',
            content: `Analyze this legal contract for liability, indemnification, termination, IP, and governing law risks:\n\n${document}`
          }
        ],
        model: model,
        response_format: { type: 'json_object' },
        temperature: 0.1,
        max_tokens: 2048
      })

      const result = JSON.parse(completion.choices[0].message.content)
      
      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          model: model,
          analyzed_at: new Date().toISOString(),
          char_count: document.length
        }
      })
      
    } catch (err) {
      // If model decommissioned, try next model
      if (err.code === 'model_decommissioned' || err.status === 400 || err.message?.includes('decommissioned')) {
        console.warn(`Model ${model} failed, trying next in chain...`)
        continue // try next model
      }
      
      // If API key invalid, stop immediately
      if (err.status === 401) {
        return res.status(500).json({
          error: 'Authentication Error',
          message: 'Invalid GROQ_API_KEY. Generate a new key at console.groq.com and update Vercel env vars.',
          code: 'invalid_api_key'
        })
      }
      
      // If rate limited
      if (err.status === 429) {
        return res.status(429).json({
          error: 'Rate Limit',
          message: 'Groq rate limit hit. Wait 60s and retry.',
          code: 'rate_limit'
        })
      }
      
      // Last model in chain failed with unknown error
      if (model === MODEL_CHAIN[MODEL_CHAIN.length - 1]) {
        console.error('All models failed:', err)
        return res.status(500).json({
          error: 'Analysis failed',
          message: err.message || 'All AI models unavailable',
          code: err.code || 'unknown_error'
        })
      }
    }
  }
}
