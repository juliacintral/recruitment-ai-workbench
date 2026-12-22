import { AlignmentType, BorderStyle, Document, ImageRun, LineRuleType, Packer, Paragraph, TextRun } from 'docx'
import { saveAs } from 'file-saver'
import { CV_LABELS } from './types'
import type { CVData, CVLang } from './types'

const PURPLE = '320078'
const BLACK = '000000'
const GREY = '44546A'
const tw = (pt: number) => Math.round(pt * 20)

type Opts = {
  color?: string
  size?: number
  bold?: boolean
  before?: number
  after?: number
  align?: (typeof AlignmentType)[keyof typeof AlignmentType]
  keepNext?: boolean
  topBorder?: boolean
}

function para(text: string, o: Opts = {}): Paragraph {
  const size = (o.size ?? 11) * 2
  return new Paragraph({
    alignment: o.align ?? AlignmentType.LEFT,
    keepNext: o.keepNext ?? false,
    spacing: { before: tw(o.before ?? 0), after: tw(o.after ?? 0), line: 240, lineRule: LineRuleType.AUTO },
    border: o.topBorder ? { top: { style: BorderStyle.SINGLE, size: 2, space: 0, color: PURPLE } } : undefined,
    children: text.split('**').map(
      (t, i) => new TextRun({ text: t, bold: !!o.bold || i % 2 === 1, color: o.color ?? BLACK, size, font: 'Calibri' })
    )
  })
}

const heading = (t: string) => para(t, { color: PURPLE, size: 12, bold: true, before: 20, after: 10, keepNext: true })

async function loadLogo(): Promise<{ data: Uint8Array; width: number; height: number } | null> {
  const options = [
    { url: '/insi_logo.png', width: 104, height: 65 },
    { url: encodeURI('/Logo_Insi_logo_Positivo_Color_SemFundo (1).png'), width: 100, height: 92 }
  ]
  for (const o of options) {
    try {
      const res = await fetch(o.url)
      if (res.ok && (res.headers.get('content-type') || '').startsWith('image/')) {
        return { data: new Uint8Array(await res.arrayBuffer()), width: o.width, height: o.height }
      }
    } catch {
      /* tenta a próxima opção */
    }
  }
  return null
}

export function cvFileName(name: string): string {
  const parts = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .split(' ')
    .filter(Boolean)
  const base = parts.length > 1 ? `${parts[0]}_${parts[parts.length - 1]}` : parts[0] || 'CV'
  return `${base}_Insi.docx`
}

export async function exportCVToDocx(cv: CVData, lang: CVLang) {
  const L = CV_LABELS[lang]
  const S = L.sections
  const J = AlignmentType.JUSTIFIED
  const c: Paragraph[] = []

  const logo = await loadLogo()
  if (logo) {
    c.push(
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 0, after: 0 },
        children: [
          new ImageRun({ type: 'png', data: logo.data, transformation: { width: logo.width, height: logo.height } })
        ]
      })
    )
  }

  c.push(para(cv.name, { color: PURPLE, size: 14, bold: true, before: 10, align: AlignmentType.CENTER, keepNext: true }))
  c.push(para(cv.headline, { color: PURPLE, size: 12, bold: true, after: 10, align: AlignmentType.CENTER }))

  if (cv.summary.length) {
    c.push(heading(S.summary))
    cv.summary.forEach(t => c.push(para(t, { after: 3, align: J })))
  }
  if (cv.education.length) {
    c.push(heading(S.education))
    cv.education.forEach(e => {
      c.push(para(e.degree))
      c.push(para(e.school, { color: GREY, after: 3 }))
    })
  }
  const lines: [string, string[]][] = [
    [S.certifications, cv.certifications],
    [S.tools, cv.tools],
    [S.languages, cv.languages]
  ]
  lines.forEach(([title, items]) => {
    if (!items.length) return
    c.push(heading(title))
    items.forEach(t => c.push(para(t, { after: 2 })))
  })
  if (cv.experience.length) {
    c.push(heading(S.experience))
    cv.experience.forEach(j => {
      c.push(para(`${j.company} | ${j.role} | ${j.dates}`, { color: PURPLE, bold: true, before: 18, after: 3, keepNext: true }))
      j.paragraphs.forEach(t => c.push(para(t, { after: 3, align: J })))
    })
  }
  if (cv.conclusion) {
    c.push(heading(S.conclusion))
    c.push(para(cv.conclusion, { align: J }))
  }
  if (cv.location) c.push(para(cv.location, { before: 10 }))
  c.push(
    para(`${cv.name} – ${cv.headline} – ${L.brand}`, {
      color: PURPLE, size: 9, bold: true, before: 20, align: AlignmentType.CENTER, topBorder: true
    })
  )

  const doc = new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [
      {
        properties: {
          page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } }
        },
        children: c
      }
    ]
  })

  saveAs(await Packer.toBlob(doc), cvFileName(cv.name))
}
