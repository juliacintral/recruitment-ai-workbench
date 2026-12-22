const strArr = { type: 'array', items: { type: 'string' } }

export const cvSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    headline: { type: 'string' },
    summary: strArr,
    education: {
      type: 'array',
      items: {
        type: 'object',
        properties: { degree: { type: 'string' }, school: { type: 'string' } },
        required: ['degree', 'school']
      }
    },
    certifications: strArr,
    tools: strArr,
    languages: strArr,
    experience: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          company: { type: 'string' },
          role: { type: 'string' },
          dates: { type: 'string' },
          paragraphs: strArr
        },
        required: ['company', 'role', 'dates', 'paragraphs']
      }
    },
    conclusion: { type: 'string' },
    location: { type: 'string' },
    notes: {
      type: 'object',
      properties: { corrected: strArr, added: strArr, confirm: strArr },
      required: ['corrected', 'added', 'confirm']
    }
  },
  required: [
    'name', 'headline', 'summary', 'education', 'certifications', 'tools',
    'languages', 'experience', 'conclusion', 'location', 'notes'
  ]
}
