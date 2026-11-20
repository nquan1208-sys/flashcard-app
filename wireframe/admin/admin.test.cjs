const assert = require('node:assert/strict')
const { test } = require('node:test')
const { initialDecks, filterDecks, makeDeck } = require('./admin.js')

test('search matches title and category, with status applied together', () => {
  assert.equal(filterDecks(initialDecks, '  toeic  ', 'all').length, 1)
  assert.equal(filterDecks(initialDecks, 'TIẾNG ANH', 'all').length, 2)
  assert.equal(filterDecks(initialDecks, '', 'published').length, 4)
  assert.equal(filterDecks(initialDecks, 'english', 'draft').length, 1)
  assert.equal(filterDecks(initialDecks, 'TOEIC', 'draft').length, 0)
  assert.equal(filterDecks(initialDecks, 'không tồn tại', 'all').length, 0)
  assert.equal(initialDecks.length, 5)
})

test('creating a mock deck trims the title and starts as an empty draft', () => {
  assert.equal(makeDeck('  ', 'Tiếng Anh'), null)
  assert.equal(makeDeck('a'.repeat(101), 'Tiếng Anh'), null)
  const deck = makeDeck('  Từ vựng mới  ', 'Tiếng Anh')
  assert.equal(deck.title, 'Từ vựng mới')
  assert.equal(deck.status, 'draft')
  assert.equal(deck.cards, 0)
  assert.equal(deck.learners, 0)
  assert.equal(initialDecks.reduce((sum, item) => sum + item.cards, 0), 918)
})
