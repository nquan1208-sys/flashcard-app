const assert = require('node:assert/strict')
const { test } = require('node:test')
const M = require('./mock.js')

test('search combines scope, level, topic and trimmed case-insensitive query', () => {
  const s = M.freshState()
  assert.equal(M.filterDecks(s, { query: ' N5 ', level: 'N5', topic: 'Trường học' }).length, 1)
  assert.equal(M.filterDecks(s, { query: 'N5', level: 'N4' }).length, 0)
  assert.equal(M.filterDecks(s, { scope: 'mine' }).length, 1)
  assert.equal(M.filterDecks(s, { scope: 'archived' }).length, 1)
  assert.ok(M.filterDecks(s).every(d => !d.owned))
})

test('forms validate Kanji, Kana, image-only cards and limits without rejecting Katakana', () => {
  assert.ok(M.validateCard({ type: 'vocab', front: '学校', meaning: 'Trường' }).reading)
  assert.deepEqual(M.validateCard({ type: 'vocab', front: 'ありがとう', meaning: 'Cảm ơn' }), {})
  assert.deepEqual(M.validateCard({ type: 'vocab', front: 'ノート', reading: 'ノート', meaning: 'Vở' }), {})
  assert.deepEqual(M.validateCard({ type: 'general', image: 'assets/study.svg', meaning: 'Việc học' }), {})
  assert.ok(M.validateCard({ type: 'general', meaning: 'Thiếu mặt trước' }).front)
  assert.ok(M.validateCard({ type: 'vocab', front: 'あ'.repeat(501), meaning: 'x' }).front)
  assert.ok(M.validateCard({ type: 'general', front: 'x', meaning: 'x'.repeat(2001) }).meaning)
  assert.ok(M.validateDeck({ title: ' ', level: 'N5', topic: 'Trường học' }).title)
  assert.ok(M.validateDeck({ title: 'x'.repeat(101), level: 'N5', topic: 'Trường học' }).title)
})

test('auth forms reject invalid email, weak/mismatched passwords and missing consent', () => {
  const errors = M.validateAuth('register', { email: 'bad', password: '123', confirm: 'other' })
  for (const key of ['name', 'email', 'password', 'confirm', 'terms']) assert.ok(errors[key])
  assert.deepEqual(M.validateAuth('login', { email: 'demo@nihongo.test', password: 'demo1234' }), {})
  assert.ok(M.validateAuth('change-password', { current: 'wrong', password: 'demo5678', confirm: 'demo5678' }).current)
})

test('images reject oversized, disguised and unsupported files', () => {
  assert.ok(M.validateImage({ type: 'image/svg+xml', size: 100 }))
  assert.ok(M.validateImage({ type: 'image/png', size: 5 * 1024 * 1024 + 1 }))
  assert.ok(M.validateImage({ type: 'image/png', size: 8 }, new Uint8Array(8)))
  assert.equal(M.validateImage({ type: 'image/png', size: 100 }, Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])), '')
})

test('trial is capped at five, requires flipping and never creates events or history', () => {
  const s = M.freshState(), original = structuredClone(s.events)
  s.signedIn = false
  const session = M.startSession(s, 'n5', 'trial', { ...s.settings, count: 100 })
  assert.equal(session.cards.length, 5)
  assert.equal(M.rate(s, 2), false)
  for (let i = 0; i < 5; i++) { M.flip(s); assert.equal(M.rate(s, 2), true) }
  assert.equal(session.completed, true)
  assert.deepEqual(s.events, original)
  assert.equal(s.history.length, 0)
  assert.equal(M.rate(s, 2), false)
  assert.equal(M.startSession(s, 'n5', 'new'), null)
})

test('confirmed rating advances once, pauses retain position and completion counts unique cards', () => {
  const s = M.freshState()
  const session = M.startSession(s, 'n5', 'new', { ...s.settings, count: 2 })
  const original = s.events.length
  assert.equal(M.rate(s, 2), false)
  M.flip(s); assert.equal(M.rate(s, 2), true)
  assert.equal(M.rate(s, 2), false)
  assert.equal(s.events.length, original + 1)
  assert.equal(session.index, 1)
  session.paused = true; M.flip(s); assert.equal(M.rate(s, 2), false)
  session.paused = false; assert.equal(M.rate(s, 3), true)
  assert.equal(session.completed, true)
  assert.equal(s.history[0].ratings.length, 2)
  assert.equal(new Set(s.history[0].ratings.map(r => r.cardId)).size, 2)
})

test('image mode only uses cards with images; empty and unowned sessions cannot start', () => {
  const s = M.freshState()
  const session = M.startSession(s, 'n5', 'new', { ...s.settings, front: 'image' })
  assert.equal(session.cards.length, 1)
  assert.equal(session.cards[0], 'n5-4')
  assert.equal(M.startSession(s, 'n4', 'new'), null)
  assert.equal(M.startSession(s, 'mine', 'review'), null)
  assert.equal(M.startSession(s, 'archive', 'practice'), null)
})

test('removing/re-adding a deck preserves notes and progress, with idempotent enrollment', () => {
  const s = M.freshState(), d = M.deckById(s, 'n5')
  const learned = M.progress(s, d).learned, notes = structuredClone(s.notes)
  assert.ok(M.progress(s, d).due > 0)
  M.startSession(s, 'n5', 'new')
  M.setEnrollment(s, 'n5', false)
  assert.equal(s.session, null)
  assert.equal(M.progress(s, d).due, 0)
  M.setEnrollment(s, 'n5', true); M.setEnrollment(s, 'n5', true)
  assert.equal(M.progress(s, d).learned, learned)
  assert.deepEqual(s.notes, notes)
  assert.equal(s.decks.filter(d => d.id === 'n5').length, 1)
})

test('reset creates a new cycle, invalidates the old session and retains notes/history', () => {
  const s = M.freshState(), d = M.deckById(s, 'n5')
  const old = M.startSession(s, 'n5', 'new')
  const notes = structuredClone(s.notes), events = structuredClone(s.events)
  M.resetProgress(s, 'n5')
  assert.equal(s.session, null)
  assert.equal(M.progress(s, d).learned, 0)
  assert.equal(M.progress(s, d).fresh, d.cards.length)
  assert.deepEqual(s.events, events)
  assert.deepEqual(s.notes, notes)
  s.session = old; M.flip(s)
  assert.equal(M.rate(s, 2), false)
})

test('personal CRUD keeps identities; learned cards archive and deck restore preserves separate archives', () => {
  const s = M.freshState()
  const d = M.saveDeck(s, { title: '  Bộ của tôi  ', level: 'N4', topic: 'Công việc' })
  assert.equal(d.title, 'Bộ của tôi')
  assert.equal(d.enrolled, true)
  assert.equal(M.startSession(s, d.id, 'new'), null)
  const c = M.saveCard(s, d.id, { type: 'vocab', front: '会議', reading: 'かいぎ', meaning: 'Cuộc họp' })
  const session = M.startSession(s, d.id, 'new')
  M.flip(s); M.rate(s, 2)
  assert.equal(session.completed, true)
  assert.equal(M.saveCard(s, d.id, { ...c, meaning: 'Buổi họp' }, c.id).id, c.id)
  assert.equal(M.progress(s, d).learned, 1)
  M.removeCard(s, d.id, c.id)
  assert.equal(c.archived, true)
  assert.ok(d.cards.includes(c))
  const fresh = M.saveCard(s, d.id, { type: 'general', front: 'X', meaning: 'Y' })
  M.removeCard(s, d.id, fresh.id)
  assert.ok(!d.cards.includes(fresh))
  M.archiveDeck(s, d.id, true); M.archiveDeck(s, d.id, false)
  assert.equal(c.archived, true)
  assert.equal(M.saveDeck(s, { title: 'Hack', level: 'N5', topic: 'Trường học' }, 'n5'), null)
  assert.equal(M.saveCard(s, 'n5', { ...c }), null)
})

test('free practice keeps official progress unchanged', () => {
  const s = M.freshState(), before = structuredClone(s.events)
  const session = M.startSession(s, 'mine', 'practice', { ...s.settings, count: 1 })
  M.flip(s); M.rate(s, 3)
  assert.equal(session.completed, true)
  assert.deepEqual(s.events, before)
  assert.equal(M.progress(s, M.deckById(s, 'mine')).learned, 0)
})

test('one language can satisfy the answer and fallback keeps the translation in that language', () => {
  const card = { type: 'vocab', front: '本', reading: 'ほん', meaningEn: 'Book', translationEn: 'I read books.', contentNote: 'Ghi chú' }
  assert.deepEqual(M.validateCard(card), {})
  assert.deepEqual(M.localizedCard(card, 'vi'), {
    language: 'en', meaning: 'Book', translation: 'I read books.', contentNote: undefined,
  })
  assert.equal(M.localizedCard({ ...card, meaning: 'Sách' }, 'vi').meaning, 'Sách')
})
