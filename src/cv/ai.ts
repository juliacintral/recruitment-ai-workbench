import type { CVData, CVLang } from './types'
import { buildCVPrompt } from './prompt'
import { cvSchema } from './schema'

const str = (v: unknown): string => String(v ?? '').trim()
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])
const list = (v: unknown): any[] => (Array.isArray(v) ? v : [])

export function coerceCV(raw: any): CVData {
  return {
    name: str(raw?.name),
    headline: str(raw?.headline),
    summary: arr(raw?.summary),
    education: list(raw?.education).map(e => ({ degree: str(e?.degree), school: str(e?.school) })),
    certifications: arr(raw?.certifications),
    tools: arr(raw?.tools),
    languages: arr(raw?.languages),
    experience: list(raw?.experience).map(j => ({
      company: str(j?.company),
      role: str(j?.role),
      dates: str(j?.dates),
      paragraphs: arr(j?.paragraphs)
    })),
    conclusion: str(raw?.conclusion),
    location: str(raw?.location),
    notes: {
      corrected: arr(raw?.notes?.corrected),
      added: arr(raw?.notes?.added),
      confirm: arr(raw?.notes?.confirm)
    }
  }
}

export async function generateCV(cvText: string, jobDescription: string, lang: CVLang): Promise<CVData> {
  const res = await fetch('/api/ai-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: [{ role: 'user', content: buildCVPrompt(cvText, jobDescription, lang) }],
      text: { format: { type: 'json_schema', name: 'cv_insi', strict: true, schema: cvSchema } },
      temperature: 0.2,
      max_tokens: 4500
    })
  })

  if (!res.ok) {
    throw new Error(`Erro do servidor: ${res.status} — ${await res.text()}`)
  }

  const data = await res.json()
  try {
    return coerceCV(JSON.parse(data.output_text))
  } catch {
    throw new Error(`Resposta da IA não é JSON válido: ${String(data.output_text).slice(0, 200)}`)
  }
}
