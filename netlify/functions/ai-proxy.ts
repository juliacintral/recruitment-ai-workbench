import type { Handler } from '@netlify/functions'

const GROQ_API_KEY = process.env.GROQ_API_KEY
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'

// Lista de modelos tentados em ordem. Se um for removido pelo Groq (404) ou
// estourar o limite por minuto (429), a função tenta o próximo automaticamente.
// Para forçar um modelo primeiro, defina GROQ_MODEL no painel da Netlify.
const MODEL_CANDIDATES = [
  process.env.GROQ_MODEL,
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant'
].filter((m, i, arr): m is string => !!m && arr.indexOf(m) === i)

function sanitizeJsonString(raw: string): string {
  const match = raw.match(/\{[\s\S]*\}/)
  const jsonCandidate = match ? match[0] : raw
  return jsonCandidate.replace(
    /"((?:[^"\\]|\\.)*)"/g,
    (_m, inner: string) =>
      `"${inner.replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}"`
  )
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }

  if (!GROQ_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'GROQ_API_KEY não configurada no servidor. Acesse o painel da Netlify → Site configuration → Environment variables e adicione GROQ_API_KEY.'
      })
    }
  }

  let body: any
  try {
    body = JSON.parse(event.body || '{}')
  } catch {
    return { statusCode: 400, body: 'Invalid JSON' }
  }

  const messages: { role: string; content: string }[] = Array.isArray(body.input)
    ? body.input
    : [{ role: 'user', content: String(body.input || '') }]

  const isStructured = body.text?.format?.type === 'json_schema'

  const temperature =
    typeof body.temperature === 'number' ? Math.min(Math.max(body.temperature, 0), 1) : 0.7
  const maxTokens =
    typeof body.max_tokens === 'number' ? Math.min(Math.max(Math.floor(body.max_tokens), 256), 8000) : 4096

  let finalMessages = messages
  if (isStructured) {
    const schemaName = body.text?.format?.name || 'output'
    const schemaStr = JSON.stringify(body.text?.format?.schema || {}, null, 2)
    finalMessages = [
      {
        role: 'system',
        content: `Responda APENAS com JSON válido seguindo exatamente o schema "${schemaName}" abaixo. Sem markdown, sem texto fora do JSON. Strings com vários parágrafos devem usar \\n, nunca quebras de linha literais.\n\nSchema:\n${schemaStr}`
      },
      ...messages
    ]
  }

  let lastStatus = 500
  let lastError = 'Nenhum modelo disponível.'

  for (const model of MODEL_CANDIDATES) {
    const groqBody: any = {
      model,
      messages: finalMessages,
      temperature,
      max_tokens: maxTokens
    }
    if (isStructured) groqBody.response_format = { type: 'json_object' }

    try {
      const response = await fetch(GROQ_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify(groqBody)
      })

      const data = (await response.json()) as any

      if (response.ok) {
        const rawText: string = data.choices?.[0]?.message?.content || ''
        const outputText = isStructured ? sanitizeJsonString(rawText) : rawText
        return {
          statusCode: 200,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ output_text: outputText, model })
        }
      }

      lastStatus = response.status
      lastError = data?.error?.message || JSON.stringify(data)

      const tryNext =
        response.status === 404 ||
        response.status === 429 ||
        data?.error?.code === 'model_not_found' ||
        data?.error?.code === 'model_decommissioned'
      if (!tryNext) break
    } catch (err: any) {
      lastStatus = 500
      lastError = err.message
      break
    }
  }

  return {
    statusCode: lastStatus,
    body: JSON.stringify({ error: `Erro da API Groq (${lastStatus}): ${lastError}` })
  }
}
