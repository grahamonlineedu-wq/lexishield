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
      messages: [{ role: 'user', content: `Analyze this contract and return JSON: ${document}` }],
      model: 'llama-3.3-70b-versatile',
      response_format: { type: 'json_object' }
    })
    const result = JSON.parse(completion.choices[0].message.content)
    return res.status(200).json({ success: true, data: result })
  } catch (err) {
    return res.status(500).json({ error: 'Analysis failed', message: err.message })
  }
}
