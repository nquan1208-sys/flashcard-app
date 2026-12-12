import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deckSchema, imageSchema, loginSchema, withdrawalReasonSchema } from '../src/utils/formValidation.ts'

const message = (key: string) => key
const deckForm = {
  title: ' Tiếng Nhật ', title_en: '', description: '', description_en: '', level_id: 'level', topic_id: '',
}

test('login validates email and preserves the password exactly', () => {
  const schema = loginSchema(message)
  assert.deepEqual(schema.parse({ email: ' admin@example.com ', password: ' pass ' }), {
    email: 'admin@example.com', password: ' pass ',
  })
  assert.deepEqual(schema.safeParse({ email: 'admin', password: '' }).error?.issues.map(issue => issue.path[0]), [
    'email', 'password',
  ])
})

test('deck requires a Vietnamese title and level and counts Unicode characters after trimming', () => {
  const schema = deckSchema(message)
  assert.deepEqual(schema.parse(deckForm), { ...deckForm, title: 'Tiếng Nhật' })
  assert.deepEqual(schema.safeParse({ ...deckForm, title: ' \t ', level_id: '' }).error?.issues.map(issue => issue.path[0]), [
    'title', 'level_id',
  ])
  assert.equal(schema.safeParse({ ...deckForm, title_en: ` ${'𠮷'.repeat(100)} `, description: '𠮷'.repeat(2000) }).success, true)
  assert.deepEqual(schema.safeParse({
    ...deckForm, title_en: '𠮷'.repeat(101), description_en: '𠮷'.repeat(2001),
  }).error?.issues.map(issue => issue.path[0]), ['title_en', 'description_en'])
})

test('withdrawal reason rejects blank and overlong text and trims valid reasons', () => {
  assert.equal(withdrawalReasonSchema.safeParse(' \t ').error?.issues[0]?.message, 'reasonRequired')
  assert.equal(withdrawalReasonSchema.parse(` ${'𠮷'.repeat(500)} `), '𠮷'.repeat(500))
  assert.equal(withdrawalReasonSchema.safeParse('𠮷'.repeat(501)).error?.issues[0]?.message, 'tooLong')
})

test('image validation accepts a nonempty file up to 5 MiB', () => {
  const limit = 5 * 1024 * 1024
  const file = new File([new Uint8Array(limit)], 'cover.png', { type: 'image/png' })
  assert.equal(imageSchema.parse(file), file)
  assert.equal(imageSchema.safeParse(new File([], 'empty.png')).error?.issues[0]?.message, 'invalidImage')
  assert.equal(imageSchema.safeParse(new File([file, 'x'], 'large.png')).error?.issues[0]?.message, 'tooLarge')
})
