import { useState } from 'react'
import '../cv/cv.css'
import { generateCV } from '../cv/ai'
import { verifyCV } from '../cv/verify'
import type { VerifyResult } from '../cv/verify'
import { exportCVToDocx } from '../cv/docx'
import { CV_LABELS } from '../cv/types'
import type { CVData, CVLang } from '../cv/types'
import { StatusBadge } from './StatusBadge'

const FALLBACK_LOGO = '/Logo_Insi_logo_Positivo_Color_SemFundo (1).png'

function Bold({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : <span key={i}>{t}</span>))}
    </>
  )
}

function Preview({ cv, lang }: { cv: CVData; lang: CVLang }) {
  const [logo, setLogo] = useState('/insi_logo.png')
  const S = CV_LABELS[lang].sections
  return (
    <div className="cv-page">
      <img className="cv-logo" src={logo} alt="Insi" onError={() => setLogo(FALLBACK_LOGO)} />
      <p className="cv-name">{cv.name}</p>
      <p className="cv-headline">{cv.headline}</p>
      {cv.summary.length > 0 && <p className="cv-h">{S.summary}</p>}
      {cv.summary.map((t, i) => <p key={i} className="cv-j"><Bold text={t} /></p>)}
      {cv.education.length > 0 && <p className="cv-h">{S.education}</p>}
      {cv.education.map((e, i) => (
        <div key={i}>
          <p>{e.degree}</p>
          <p className="cv-school">{e.school}</p>
        </div>
      ))}
      {[
        [S.certifications, cv.certifications],
        [S.tools, cv.tools],
        [S.languages, cv.languages]
      ].map(([title, items]) =>
        (items as string[]).length > 0 ? (
          <div key={title as string}>
            <p className="cv-h">{title as string}</p>
            {(items as string[]).map((t, i) => <p key={i} className="cv-line">{t}</p>)}
          </div>
        ) : null
      )}
      {cv.experience.length > 0 && <p className="cv-h">{S.experience}</p>}
      {cv.experience.map((j, i) => (
        <div key={i}>
          <p className="cv-job">{j.company} | {j.role} | {j.dates}</p>
          {j.paragraphs.map((t, k) => <p key={k} className="cv-j">{t}</p>)}
        </div>
      ))}
      {cv.conclusion && <p className="cv-h">{S.conclusion}</p>}
      {cv.conclusion && <p className="cv-j"><Bold text={cv.conclusion} /></p>}
      {cv.location && <p style={{ marginTop: '10pt' }}>{cv.location}</p>}
      <p className="cv-sign">{cv.name} – {cv.headline} – {CV_LABELS[lang].brand}</p>
    </div>
  )
}

function Notes({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <h4>{title}</h4>
      <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  )
}

export function CVPanel() {
  const [lang, setLang] = useState<CVLang>('en')
  const [cvText, setCvText] = useState('')
  const [jd, setJd] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  const [result, setResult] = useState<VerifyResult | null>(null)

  const generate = async () => {
    if (!cvText.trim()) {
      setStatus('error')
      setMsg('Cole o texto do currículo.')
      return
    }
    setStatus('loading')
    setMsg('Gerando...')
    setResult(null)
    try {
      const raw = await generateCV(cvText, jd, lang)
      setResult(verifyCV(raw, cvText, lang))
      setStatus('success')
      setMsg('CV gerado. Revise as notas abaixo antes de enviar.')
    } catch (err: any) {
      setStatus('error')
      setMsg(err?.message || 'Erro ao gerar.')
    }
  }

  const download = async () => {
    if (!result) return
    try {
      await exportCVToDocx(result.data, lang)
    } catch (err: any) {
      setStatus('error')
      setMsg(err?.message || 'Erro ao gerar o .docx.')
    }
  }

  return (
    <section className="panel cv-panel">
      <div className="cv-cols">
        <div className="cv-form">
          <label>
            Language / Idioma
            <select value={lang} onChange={e => setLang(e.target.value as CVLang)}>
              <option value="en">🇺🇸 English</option>
              <option value="pt-BR">🇧🇷 Português</option>
            </select>
          </label>
          <label>
            Resume (paste text)
            <textarea rows={14} value={cvText} onChange={e => setCvText(e.target.value)} placeholder="Paste resume content here..." />
          </label>
          <label>
            Job description (optional)
            <textarea rows={5} value={jd} onChange={e => setJd(e.target.value)} placeholder="Paste job description to tailor the resume..." />
          </label>
          <div className="actions">
            <button className="btn btn-primary" onClick={generate} disabled={status === 'loading'}>
              {status === 'loading' ? 'Generating...' : 'Generate Resume'}
            </button>
            <button className="btn btn-secondary" onClick={download} disabled={!result}>
              Baixar .docx
            </button>
          </div>
          <StatusBadge status={status} message={msg} />
        </div>

        <div>
          <div className="cv-preview">
            <div className="cv-preview-head">Preview</div>
            {result ? (
              <Preview cv={result.data} lang={lang} />
            ) : (
              <div className="cv-empty">Your formatted resume will appear here</div>
            )}
          </div>
          {result && (
            <div className="cv-notes">
              <Notes title="Removido pela verificação (não consta no original)" items={result.removed} />
              <Notes title="Atenção" items={result.warnings} />
              <Notes title="Corrigido" items={result.data.notes.corrected} />
              <Notes title="Acrescentado (com a fonte)" items={result.data.notes.added} />
              <Notes title="Confirmar com o candidato" items={result.data.notes.confirm} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
