export type CVLang = 'en' | 'pt-BR'

export type CVNotes = { corrected: string[]; added: string[]; confirm: string[] }

export type CVData = {
  name: string
  headline: string
  summary: string[]
  education: { degree: string; school: string }[]
  certifications: string[]
  tools: string[]
  languages: string[]
  experience: { company: string; role: string; dates: string; paragraphs: string[] }[]
  conclusion: string
  location: string
  notes: CVNotes
}

export const CV_LABELS = {
  en: {
    langName: 'English',
    brand: 'Insi North America',
    present: 'Present',
    levels: ['Basic', 'Intermediate', 'Advanced', 'Fluent', 'Native'],
    advanced: 'Advanced',
    sections: {
      summary: 'PROFILE SUMMARY',
      education: 'EDUCATION',
      certifications: 'CERTIFICATIONS',
      tools: 'TOOLS & TECHNOLOGIES',
      languages: 'LANGUAGES',
      experience: 'PROFESSIONAL EXPERIENCE',
      conclusion: 'CONCLUSION'
    }
  },
  'pt-BR': {
    langName: 'Brazilian Portuguese',
    brand: 'Insi',
    present: 'Atual',
    levels: ['Básico', 'Intermediário', 'Avançado', 'Fluente', 'Nativo'],
    advanced: 'Avançado',
    sections: {
      summary: 'RESUMO PROFISSIONAL',
      education: 'FORMAÇÃO',
      certifications: 'CERTIFICAÇÕES',
      tools: 'FERRAMENTAS E TECNOLOGIAS',
      languages: 'IDIOMAS',
      experience: 'EXPERIÊNCIA PROFISSIONAL',
      conclusion: 'CONCLUSÃO'
    }
  }
} as const
