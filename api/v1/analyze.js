import Groq from 'groq-sdk'

// Vercel config - allows 60s for long contracts
export const config = {
  maxDuration: 60
}

export default async function handler(req, res) {
  // CORS headers for frontend calls
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }
  
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  // Check API key
  if (!process.env.GROQ_API_KEY) {
    console.error('GROQ_API_KEY missing in environment')
    return res.status(500).json({ 
      error: 'Server configuration error', 
      message: 'API key not configured. Add GROQ_API_KEY in Vercel Environment Variables.' 
    })
  }

  const { document } = req.body
  if (!document || typeof document !== 'string') {
    return res.status(400).json({ 
      error: 'Bad Request', 
      message: 'Missing or invalid "document" field. Send JSON: {"document": "contract text"}' 
    })
  }

  if (document.length < 10) {
    return res.status(400).json({ 
      error: 'Bad Request', 
      message: 'Document too short. Minimum 10 characters required.' 
    })
  }

  // Use env var for model so you can change it without redeploying
  const GROQ_MODEL = process.env.GROQ_MODEL || 'mixtral-8x7b-32768'

  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
    
    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: 'You are LexiShield, a legal contract analysis AI. Return ONLY valid JSON matching this exact schema: {"risk_score": number 0-100, "risk_level": "Low"|"Medium"|"High", "summary": string, "clauses": [{"type": string, "risk": "Low"|"Medium"|"High", "text": string, "explanation": string}]}. No markdown, no extra text.'
        },
        {
          role: 'user',
          content: `Analyze this legal contract for risks, liability, indemnification, termination, and governing law. Contract text:\n\n${document}`
        }
      ],
      model: GROQ_MODEL,
      response_format: { type: 'json_object' },
      temperature: 0.1,
      max_tokens: 2048
    })

    const result = JSON.parse(completion.choices[0].message.content)
    
    return res.status(200).json({ 
      success: true, 
      data: result,
      meta: {
        model: GROQ_MODEL,
        analyzed_at: new Date().toISOString(),
        char_count: document.length
      }
    })
    
  } catch (err) {
    console.error('Groq API Error:', {
      message: err.message,
      code: err.code,
      status: err.status
    })
    
    // Handle specific Groq errors
    if (err.code === 'model_decommissioned' || err.status === 400) {
      return res.status(500).json({
        error: 'Model Error',
        message: `The AI model ${GROQ_MODEL} is no longer available. Update GROQ_MODEL in Vercel Environment Variables.`,
        code: 'model_decommissioned'
      })
    }
    
    if (err.status === 429) {
      return res.status(429).json({
        error: 'Rate Limit',
        message: 'Too many requests. Please wait 60 seconds and try again.',
        code: 'rate_limit'
      })
    }
    
    return res.status(500).json({
      error: 'Analysis failed',
      message: err.message || 'Unknown error occurred',
      code: err.code || 'unknown_error'
    })
  }
}
