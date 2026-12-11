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

export function validateCard(content: CardForm, kind: CardKind, images?: { front: boolean; back: boolean }) {
  for (const field of cardFields) {
    if ([...content[field].trim()].length > fieldLimit(field)) return { field, message: 'tooLong' } as const
  }
  if (!content.front_text.trim() && (kind === 'vocabulary' || !images?.front)) {
    return { field: 'front_text', message: 'frontRequired' } as const
  }
  if (!content.back_text.trim() && !content.back_text_en.trim() && (kind === 'vocabulary' || !images?.back)) {
    return { field: 'back_text', message: 'answerRequired' } as const
  }
  if (kind === 'vocabulary' && /\p{Script=Han}/u.test(content.front_text) && !content.reading.trim()) {
    return { field: 'reading', message: 'readingRequired' } as const
  }
}

export function previewText(content: CardText, field: 'back_text' | 'example_translation' | 'content_note', locale: PreviewLocale) {
  const other = locale === 'vi' ? 'en' : 'vi'
  const values = { vi: content[field]?.trim(), en: content[`${field}_en`]?.trim() }
  const language = values[locale] ? locale : other
  return { text: values[language], language }
}
