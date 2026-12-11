import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardForm, previewText, validateCard } from '../src/utils/cardContent.ts'

test('validates Kanji readings, one localized answer and Unicode code point limits', () => {
  const content = { ...cardForm(), front_text: '𠮷', back_text_en: 'Good fortune', reading: '　' }
  assert.equal(validateCard(content, 'vocabulary')?.field, 'reading')
  assert.equal(validateCard(content, 'general'), undefined)
  assert.equal(validateCard({ ...content, front_text: 'こんにちは' }, 'vocabulary'), undefined)
  assert.equal(validateCard({ ...content, front_text: '𠮷'.repeat(500), reading: 'よし' }, 'vocabulary'), undefined)
  assert.equal(validateCard({ ...content, front_text: '𠮷'.repeat(501) }, 'general')?.message, 'tooLong')
  assert.equal(validateCard({ ...content, back_text_en: '\t' }, 'general')?.message, 'answerRequired')
})

test('chooses a localized preview value and identifies fallback per field', () => {
  const content = { ...cardForm(), back_text: 'Trường học', example_translation_en: 'I go to school.' }
  assert.deepEqual(previewText(content, 'back_text', 'en'), { text: 'Trường học', language: 'vi' })
  assert.deepEqual(previewText(content, 'example_translation', 'en'), { text: 'I go to school.', language: 'en' })
})

test('image-only faces are valid for general cards and required after removing their only content', () => {
  const content = cardForm()
  assert.equal(validateCard(content, 'general', { front: true, back: true }), undefined)
  assert.equal(validateCard(content, 'general', { front: false, back: true })?.field, 'front_text')
  assert.equal(validateCard(content, 'general', { front: true, back: false })?.field, 'back_text')
  assert.equal(validateCard(content, 'vocabulary', { front: true, back: true })?.field, 'front_text')
})
