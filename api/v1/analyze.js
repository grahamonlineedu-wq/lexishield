import Groq from 'groq-sdk'

export const config = {
  maxDuration: 60, // Vercel timeout - 60s for Pro, 10s for Hobby
}

export default async function handler(req, res) {
  // 1. Only allow POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST'])
    return res.status(405).json({
      error: 'Method Not Allowed',
      message: 'Only POST requests accepted'
    })
  }

  // 2. Check API key exists
  if (!process.env.GROQ_API_KEY) {
    console.error('GROQ_API_KEY missing in environment')
    return res.status(500).json({
      error: 'Server configuration error',
      message: 'API key not configured. Contact support.'
    })
  }

  // 3. Validate body
  const { document } = req.body

  if (!document || typeof document !== 'string') {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Missing or invalid "document" field. Must be a string.' 
    })
  }

  if (document.length < 20) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Document too short. Minimum 20 characters.'
    })
  }

  if (document.length > 50000) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Document too long. Maximum 50,000 characters.'
    })
  }

  // 4. Call Groq
  try {
    const groq = new Groq({
      apiKey: process.env.GROQ_API_KEY
    })

    const prompt = `You are LexiShield, a legal AI assistant. Analyze this contract for risks.

Return ONLY valid JSON with this exact structure:
{
  "risk_score": number 0-100,
  "risk_level": "Low" | "Medium" | "High" | "Critical",
  "summary": "2-3 sentence summary of key risks",
  "clauses": [
    {
      "type": "Liability" | "Termination" | "IP" | "Payment" | "Confidentiality" | "Other",
      "risk": "High" | "Medium" | "Low",
      "text": "Exact clause text from document",
      "explanation": "Why this is risky and what to do"
    }
  ]
}

Document to analyze:
"""
${document}
"""`

    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],
      model: 'llama-3.1-70b-versatile', // Fast + accurate
      temperature: 0.1, // Low temp = consistent JSON
      max_tokens: 2048,
      response_format: { type: 'json_object' } // Force JSON mode
    })

    const analysisText = completion.choices[0]?.message?.content

    if (!analysisText) {
      throw new Error('Groq returned empty response')
    }

    const analysis = JSON.parse(analysisText)

    // 5. Validate response shape
    if (typeof analysis.risk_score !== 'number' || !analysis.clauses) {
      throw new Error('Groq returned invalid JSON structure')
    }

    // 6. Success
    return res.status(200).json({
      success: true,
      data: analysis,
      meta: {
        model: 'llama-3.1-70b-versatile',
        analyzed_at: new Date().toISOString(),
        char_count: document.length
      }
    })

  } catch (error) {
    console.error('Groq API error:', error)

    // Handle specific Groq errors
    if (error.status === 401) {
      return res.status(500).json({
        error: 'Authentication failed',
        message: 'Invalid API key'
      })
    }

    if (error.status === 429) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        message: 'Too many requests. Try again in 60 seconds.'
      })
    }

    return res.status(500).json({
      error: 'Analysis failed',
      message: error.message || 'Unknown error occurred'
    })
  }
}
