import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readAdminLocale, saveAdminLocale } from '../src/lib/i18n.ts'

test('defaults to Vietnamese when the stored locale is missing, unsupported, or unreadable', () => {
  assert.equal(readAdminLocale({ getItem: () => null }), 'vi')
  assert.equal(readAdminLocale({ getItem: () => 'ja' }), 'vi')
  assert.equal(readAdminLocale({ getItem: () => { throw new Error('Storage denied') } }), 'vi')
})

test('persists supported locales and tolerates failed writes', () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
  }
  saveAdminLocale('en', storage)
  assert.equal(values.get('nihongo-language-admin'), 'en')
  assert.equal(readAdminLocale(storage), 'en')
  saveAdminLocale('ja', storage)
  assert.equal(readAdminLocale(storage), 'en')
  saveAdminLocale('vi', storage)
  assert.equal(values.get('nihongo-language-admin'), 'vi')
  assert.equal(readAdminLocale(storage), 'vi')
  assert.doesNotThrow(() => saveAdminLocale('en', { setItem: () => { throw new Error('Storage denied') } }))
})
