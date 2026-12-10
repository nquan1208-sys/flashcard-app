const assert = require('node:assert/strict')
const { test } = require('node:test')
const { freshAdminState, login, filterDecks, publicationError, accountChangeError } = require('./admin.js')

test('search combines title, topic, level and state', () => {
  const { decks } = freshAdminState()
  assert.deepEqual(filterDecks(decks, '  TRƯỜNG HỌC ', 'published', 'N5').map(deck => deck.id), ['n5'])
  assert.deepEqual(filterDecks(decks, 'công việc', 'draft', 'N4', 'Công việc').map(deck => deck.id), ['n4'])
  assert.equal(filterDecks(decks, 'công việc', 'draft', 'N5').length, 0)
  assert.equal(filterDecks(decks, '', '', '', 'Đời sống').length, 1)
})

test('only active admins enter the demo workspace', () => {
  const { users } = freshAdminState()
  assert.equal(login(users, 'ADMIN@NIHONGO.TEST', 'demo1234').user.role, 'admin')
  assert.match(login(users, users[0].email, 'wrong').error, /chưa đúng/)
  assert.match(login(users, users[1].email, 'demo1234').error, /không có quyền/)
  assert.match(login(users, users[2].email, 'demo1234').error, /không thể đăng nhập/)
})

test('publication checks every candidate and allows image-only general cards', () => {
  const valid = { type: 'vocab', front: '学校', reading: 'がっこう', meaning: 'Trường học' }
  assert.match(publicationError([]), /ít nhất một thẻ/)
  assert.match(publicationError([valid, { ...valid, reading: '' }]), /trường bắt buộc/)
  assert.equal(publicationError([valid, { type: 'general', image: 'data:image/png;base64,example', meaning: 'Trường học' }]), '')
})

test('account changes require a reason, role reauthentication and one active admin', () => {
  const { users } = freshAdminState()
  const [admin, learner, locked] = users
  assert.match(accountChangeError(users, admin, { status: 'locked' }, ''), /lý do/)
  assert.match(accountChangeError(users, admin, { status: 'locked' }, 'test'), /ít nhất một/)
  assert.match(accountChangeError(users, admin, { role: 'learner' }, 'test', 'demo1234'), /ít nhất một/)
  assert.match(accountChangeError(users, learner, { role: 'admin' }, 'test', 'wrong'), /xác thực lại/)
  assert.match(accountChangeError(users, locked, { role: 'admin' }, 'test', 'demo1234'), /hoạt động/)
  assert.equal(accountChangeError(users, learner, { role: 'admin' }, 'test', 'demo1234'), '')
  learner.role = 'admin'
  assert.equal(accountChangeError(users, admin, { status: 'locked' }, 'test'), '')
})
