import { z } from 'zod'
import type { DeckStatus } from './deckContent.ts'

export const cardFields = [
  'front_text', 'reading', 'back_text', 'back_text_en', 'example_text', 'example_reading',
  'example_translation', 'example_translation_en', 'content_note', 'content_note_en',
] as const

export type CardField = typeof cardFields[number]
export type CardText = Record<CardField, string | null>
export type CardForm = Record<CardField, string>
export type CardKind = 'vocabulary' | 'general'
export type PreviewLocale = 'vi' | 'en'
export type Card = {
  id: string
  kind: CardKind
  status: 'draft' | 'active' | 'archived' | 'withdrawn'
  row_version: number
  has_current_revision: boolean
  has_pending_revision: boolean
  front_asset_id: string | null
  back_asset_id: string | null
  content: CardText
}
export type CardList = {
  deck_version: number
  deck_status: DeckStatus
  cover_asset_id: string | null
  rows: Card[]
}

export function cardForm(content?: CardText): CardForm {
  return Object.fromEntries(cardFields.map(field => [field, content?.[field] ?? ''])) as CardForm
}

export function fieldLimit(field: CardField) {
  return field === 'front_text' || field === 'reading' ? 500 : 2000
}

const cardSchema = z.object({
  content: z.object(Object.fromEntries(cardFields.map(field => [
    field, z.string().trim().max(fieldLimit(field), 'tooLong'),
  ]))),
  kind: z.enum(['vocabulary', 'general'], 'invalid'),
  images: z.object({ front: z.boolean(), back: z.boolean() }).optional(),
}).superRefine(({ content, kind, images }, ctx) => {
  if (!content.front_text && (kind === 'vocabulary' || !images?.front)) {
    ctx.addIssue({ code: 'custom', path: ['content', 'front_text'], message: 'frontRequired' })
  }
  if (!content.back_text && !content.back_text_en && (kind === 'vocabulary' || !images?.back)) {
    ctx.addIssue({ code: 'custom', path: ['content', 'back_text'], message: 'answerRequired' })
  }
  if (kind === 'vocabulary' && /\p{Script=Han}/u.test(content.front_text) && !content.reading) {
    ctx.addIssue({ code: 'custom', path: ['content', 'reading'], message: 'readingRequired' })
  }
})

export function validateCard(content: CardForm, kind: CardKind, images?: { front: boolean; back: boolean }) {
  const issue = cardSchema.safeParse({ content, kind, images }).error?.issues[0]
  if (issue) return { field: issue.path[1] as CardField | undefined, message: issue.message }
}

export function previewText(content: CardText, field: 'back_text' | 'example_translation' | 'content_note', locale: PreviewLocale) {
  const other = locale === 'vi' ? 'en' : 'vi'
  const values = { vi: content[field]?.trim(), en: content[`${field}_en`]?.trim() }
  const language = values[locale] ? locale : other
  return { text: values[language], language }
}
