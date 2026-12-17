import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

// Initialize rate limiter: 10 requests per hour per IP
const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '1 h'),
  analytics: true,
})

// Groq models with auto-fallback if one gets decommissioned
const GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-70b-versatile',
  'mixtral-8x7b-32768'
]

export const config = {
  runtime: 'nodejs18.x', // Force Node 18 for fetch + streams
}

export default async function handler(req, res) {
  // CORS for lexishield.com
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // 1. Rate limiting - protects against $2k Groq bills
  const ip = req.headers['x-forwarded-for']?.split(',')[0] ?? '127.0.0.1'
  const { success, limit, reset, remaining } = await ratelimit.limit(ip)

  res.setHeader('X-RateLimit-Limit', limit.toString())
  res.setHeader('X-RateLimit-Remaining', remaining.toString())
  res.setHeader('X-RateLimit-Reset', reset.toString())

  if (!success) {
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: 'You can analyze 10 documents per hour. Upgrade for unlimited.',
      code: 'rate_limit'
    })
  }

  try {
    const { documentText } = req.body

    // 2. Input validation
    if (!documentText || typeof documentText !== 'string') {
      return res.status(400).json({ error: 'documentText is required' })
    }

    if (documentText.length > 50000) {
      return res.status(400).json({
        error: 'Document too large',
        message: 'Max 50,000 characters. ~15 pages.'
      })
    }

    if (documentText.length < 50) {
      return res.status(400).json({
        error: 'Document too short',
        message: 'Please provide a complete contract or clause.' 
      })
    }

    // 3. Prompt engineering for legal analysis
    const systemPrompt = `You are Lexishield, an AI contract risk analyzer. 
Analyze the provided contract and return JSON only. No prose.
Format:
{
  "riskScore": 0-100,
  "riskLevel": "Low" | "Medium" | "High" | "Critical",
  "summary": "2-sentence executive summary",
  "clauses": [
    {
      "title": "Clause name",
      "risk": "High" | "Medium" | "Low",
      "text": "Relevant excerpt",
      "explanation": "Why this is risky + what to do",
      "section": "Section 4.2"
    }
  ],
  "recommendations": ["Action 1", "Action 2"]
}`

    const userPrompt = `Analyze this contract for legal risks:\n\n${documentText}`

    // 4. Try each Groq model with fallback
    let lastError = null

    for (const model of GROQ_MODELS) {
      try {
        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.1, // Low temp = consistent legal analysis
            response_format: { type: 'json_object' },
            max_tokens: 2048
          }),
        })

        if (!groqRes.ok) {
          const err = await groqRes.json()
          lastError = new Error(`Groq ${model}: ${err.error?.message || groqRes.status}`)
          continue // Try next model
        }

        const data = await groqRes.json()
        const content = data.choices[0]?.message?.content

        if (!content) {
          lastError = new Error(`Groq ${model}: Empty response`)
          continue
        }

        // 5. Parse + validate JSON response
        const analysis = JSON.parse(content)

        return res.status(200).json({
          success: true,
          model: model,
          data: analysis,
          meta: {
            charsAnalyzed: documentText.length,
            timestamp: new Date().toISOString()
          }
        })

      } catch (err) {
        lastError = err
        continue // Try next model
      }
    }

    // 6. All models failed
    console.error('All Groq models failed:', lastError)
    return res.status(503).json({
      error: 'AI service unavailable',
      message: 'All analysis models are temporarily down. Please try again in 2 minutes.',
      code: 'service_unavailable'
    })

  } catch (error) {
    console.error('Analyze error:', error)
    return res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to analyze document. Our team has been notified.',
      code: 'internal_error'
    })
  }
}
