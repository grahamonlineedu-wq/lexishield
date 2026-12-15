import Groq from 'groq-sdk'

export const config = { maxDuration: 60 }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' })
  if (!process.env.GROQ_API_KEY) return res.status(500).json({ error: 'Server configuration error' })

  const { document } = req.body
  if (!document) return res.status(400).json({ error: 'Missing document field' })

  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
    const completion = await groq.chat.completions.create({
<<<<<<< HEAD
      messages: [{ role: 'user', content: prompt }],
      model: 'model: llama-3.1-70b-versatile', // UPDATED MODEL
      temperature: 0.1,
      max_tokens: 2048,
      response_format: { type: 'json_object' }
    })

    const analysisText = completion.choices[0]?.message?.content

    if (!analysisText) {
      throw new Error('Groq returned empty response')
    }

    const analysis = JSON.parse(analysisText)

    if (typeof analysis.risk_score !== 'number' || !analysis.clauses) {
      throw new Error('Groq returned invalid JSON structure')
    }

    return res.status(200).json({
      success: true,
      data: analysis,
      meta: {
        model: 'model: mixtral-8x7b-32768',
        analyzed_at: new Date().toISOString(),
        char_count: document.length
      }
    })

  } catch (error) {
    console.error('Groq API error:', error)

    if (error.status === 401) {
      return res.status(500).json({
        error: 'Authentication failed',
        message: 'Invalid Groq API key'
      })
    }

    if (error.status === 429) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        message: 'Too many requests. Try again in 60 seconds.'
      })
    }

    if (error.status === 400 && error.code === 'model_decommissioned') {
      return res.status(500).json({
        error: 'Model unavailable',
        message: 'The AI model was decommissioned. Contact support.'
      })
    }

    return res.status(500).json({
      error: 'Analysis failed',
      message: error.message || 'Unknown error occurred'
    })
=======
      messages: [{ role: 'user', content: `Analyze this contract and return JSON: ${document}` }],
      model: 'llama-3.1-70b-versatile',
      response_format: { type: 'json_object' }
    })
    const result = JSON.parse(completion.choices[0].message.content)
    return res.status(200).json({ success: true, data: result })
  } catch (err) {
    return res.status(500).json({ error: 'Analysis failed', message: err.message })
>>>>>>> fd90000cc4581f663d93dbf7d4996b23530eaec4
  }
}
