import { CV_LABELS } from './types'
import type { CVData, CVLang } from './types'

export type VerifyResult = { data: CVData; removed: string[]; warnings: string[] }

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const MONTHS: Record<string, number> = {
  jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6,
  jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12
}

function startKey(dates: string): number | null {
  const d = norm(dates)
  const y = d.match(/(?:19|20)\d{2}/)
  if (!y) return null
  const words = d.slice(0, y.index ?? 0).match(/[a-z]{3}/g)
  const month = words ? MONTHS[words[words.length - 1]] ?? 1 : 1
  return Number(y[0]) * 12 + month
}

export function verifyCV(input: CVData, source: string, lang: CVLang): VerifyResult {
  const src = norm(source)
  const srcNums = new Set(src.match(/\d+/g) ?? [])
  const removed: string[] = []
  const warnings: string[] = []

  const supported = (item: string) => {
    const tokens = norm(item.split('**').join('')).split(/[^a-z0-9+#]+/).filter(t => t.length >= 3)
    return tokens.length > 0 && tokens.every(t => src.includes(t))
  }

  const cleanText = (text: string, where: string, allowYears: boolean) =>
    text
      .split(/(?<=[.!?])\s+/)
      .filter(sentence => {
        const plain = sentence.split('**').join('')
        const check = allowYears ? plain.replace(/\d+\s*\+?\s*(?:years?|anos?)/gi, '') : plain
        const bad = (check.match(/\d+/g) ?? []).filter(n => !srcNums.has(n))
        if (bad.length) {
          removed.push(`${where}: "${plain.trim()}" (número ${bad.join(', ')} não consta no original)`)
          return false
        }
        return true
      })
      .join(' ')

  const summary = input.summary.map(p => cleanText(p, 'Resumo', true)).filter(p => p.trim())
  const conclusion = cleanText(input.conclusion, 'Conclusão', true)

  const education = input.education.filter(e => {
    if (supported(e.school)) return true
    removed.push(`Formação: ${e.degree} — ${e.school} (instituição não consta no original)`)
    return false
  })

  const certifications = input.certifications.filter(c => {
    if (supported(c)) return true
    removed.push(`Certificação: ${c}`)
    return false
  })

  const tools = input.tools
    .map(line => {
      const idx = line.indexOf(':')
      const category = idx >= 0 ? line.slice(0, idx).trim() : ''
      const items = (idx >= 0 ? line.slice(idx + 1) : line).split(',').map(s => s.trim()).filter(Boolean)
      const kept = items.filter(i => {
        if (supported(i)) return true
        removed.push(`Tools: ${i}`)
        return false
      })
      if (!kept.length) return ''
      return category ? `${category}: ${kept.join(', ')}` : kept.join(', ')
    })
    .filter(Boolean)

  const levels = CV_LABELS[lang].levels as readonly string[]
  const languages = input.languages.map(line => {
    const parts = line.split(/\s[–-]\s/)
    if (parts.length < 2) return line
    let level = parts[parts.length - 1].trim()
    if (/fully professional|full professional|profissional completo/i.test(level)) {
      level = CV_LABELS[lang].advanced
    }
    if (!levels.some(l => l.toLowerCase() === level.toLowerCase())) {
      warnings.push(`Nível de idioma fora do padrão: "${line}". Use: ${levels.join(', ')}.`)
    }
    return `${parts.slice(0, -1).join(' - ')} – ${level}`
  })

  let experience = input.experience.map(job => {
    if (!supported(job.company)) {
      warnings.push(`Empresa "${job.company}" não aparece literalmente no original. Confira.`)
    }
    for (const y of job.dates.match(/\b(?:19|20)\d{2}\b/g) ?? []) {
      if (!srcNums.has(y)) warnings.push(`Ano ${y} em "${job.company}" não consta no original.`)
    }
    const paragraphs = job.paragraphs.map(p => cleanText(p, job.company, false)).filter(p => p.trim())
    return { ...job, paragraphs }
  })

  const keyed = experience.map(job => ({ job, key: startKey(job.dates) }))
  if (keyed.every(k => k.key !== null)) {
    experience = keyed.sort((a, b) => (b.key as number) - (a.key as number)).map(k => k.job)
  }

  if (input.name && !supported(input.name)) {
    warnings.push(`O nome "${input.name}" não aparece literalmente no original. Confira.`)
  }

  return {
    data: { ...input, summary, conclusion, education, certifications, tools, languages, experience },
    removed,
    warnings
  }
}
