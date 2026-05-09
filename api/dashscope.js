export default async function handler(req, res) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-DashScope-Async')

  if (req.method === 'OPTIONS') return res.status(200).end()

  if (!process.env.QWEN_API_KEY) {
    return res.status(500).json({ error: 'QWEN_API_KEY not configured on Vercel' })
  }

  // Determine API path from the request URL
  const url = new URL(req.url, 'http://localhost')
  // e.g. /api/dashscope/api/v1/tasks/xxx → api/v1/tasks/xxx
  const apiPath = url.pathname.replace(/^\/api\/dashscope\/?/, '')

  if (!apiPath) {
    return res.status(400).json({ error: 'Missing API path' })
  }

  const targetUrl = `https://dashscope.aliyuncs.com/${apiPath}`
  const authKey = process.env.QWEN_API_KEY

  try {
    const fetchOptions = {
      method: req.method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authKey}`,
      },
    }

    if (req.headers['x-dashscope-async']) {
      fetchOptions.headers['X-DashScope-Async'] = req.headers['x-dashscope-async']
    }

    if (req.method === 'POST' && req.body) {
      fetchOptions.body = JSON.stringify(req.body)
    }

    const upstream = await fetch(targetUrl, fetchOptions)
    const contentType = upstream.headers.get('content-type') || ''

    if (contentType.includes('application/json')) {
      const data = await upstream.json()
      return res.status(upstream.status).json(data)
    }

    const buffer = await upstream.arrayBuffer()
    res.status(upstream.status)
    res.setHeader('Content-Type', contentType)
    return res.send(Buffer.from(buffer))
  } catch (err) {
    console.error('DashScope proxy error:', err)
    return res.status(502).json({ error: 'Upstream request failed', message: err.message })
  }
}
