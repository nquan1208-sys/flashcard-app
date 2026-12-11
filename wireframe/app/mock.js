/* In-memory demo model. No network, storage, auth or production scheduling. */
;(function (root) {
  'use strict'
  const studyImage = typeof document === 'undefined'
    ? 'assets/study.svg'
    : new URL('assets/study.svg', document.currentScript.src).href
  const localizedCard = (card, locale) => {
    const preferred = locale === 'en' ? 'meaningEn' : 'meaning'
    const alternative = locale === 'en' ? 'meaning' : 'meaningEn'
    const language = !card[preferred]?.trim() && card[alternative]?.trim()
      ? (locale === 'en' ? 'vi' : 'en') : locale
    const suffix = language === 'en' ? 'En' : ''
    return { language, meaning: card['meaning' + suffix], translation: card['translation' + suffix], contentNote: card['contentNote' + suffix] }
  }
  const english = [
    ['School', 'I go to school every day.', '学校 means school in general.'],
    ['Teacher', 'Mr. Tanaka is a teacher.'],
    ['Friend', 'I study with a friend.'],
    ['Book', 'I read books.'],
    ['Studying', 'I study Japanese.'],
    ['Library', 'I borrow books from the library.'],
    ['Thank you', 'Thank you very much.'],
    [],
  ]
  const cards = [
    ['学校', 'がっこう', 'Trường học', '毎日、学校へ行きます。', 'まいにち、がっこうへいきます。', 'Mỗi ngày tôi đến trường.'],
    ['先生', 'せんせい', 'Giáo viên', '田中さんは先生です。', 'たなかさんはせんせいです。', 'Anh Tanaka là giáo viên.'],
    ['友達', 'ともだち', 'Bạn bè', '友達と勉強します。', 'ともだちとべんきょうします。', 'Tôi học cùng bạn.'],
    ['本', 'ほん', 'Sách', '本を読みます。', 'ほんをよみます。', 'Tôi đọc sách.'],
    ['勉強', 'べんきょう', 'Việc học', '日本語を勉強します。', 'にほんごをべんきょうします。', 'Tôi học tiếng Nhật.'],
    ['図書館', 'としょかん', 'Thư viện', '図書館で本を借ります。', 'としょかんでほんをかります。', 'Tôi mượn sách ở thư viện.'],
    ['ありがとう', '', 'Cảm ơn', 'ありがとうございます。', '', 'Xin cảm ơn.'],
    ['ノート', 'ノート', 'Vở ghi', 'ノートに書きます。', 'ノートにかきます。', 'Tôi viết vào vở.'],
  ].map((c, i) => ({ id: `n5-${i}`, type: 'vocab', front: c[0], reading: c[1], meaning: c[2], meaningEn: english[i][0], translationEn: english[i][1], contentNoteEn: english[i][2], example: c[3], exampleReading: c[4], translation: c[5], contentNote: i === 0 ? '学校 thường dùng để chỉ trường học nói chung.' : '', image: i === 4 ? studyImage : '', archived: false }))
  const n4 = [
    ['会議', 'かいぎ', 'Cuộc họp'], ['準備', 'じゅんび', 'Chuẩn bị'], ['予定', 'よてい', 'Dự định'], ['連絡', 'れんらく', 'Liên lạc'], ['経験', 'けいけん', 'Kinh nghiệm'],
  ].map((c, i) => ({ id: `n4-${i}`, type: 'vocab', front: c[0], reading: c[1], meaning: c[2], meaningEn: ['Meeting', 'Preparation', 'Plans', 'Contact', 'Experience'][i], example: '', exampleReading: '', translation: '', contentNote: '', image: '', archived: false }))
  const personal = cards.slice(0, 3).map((c, i) => ({ ...c, id: `my-${i}` }))
  const clone = value => JSON.parse(JSON.stringify(value))
  function freshState() {
    const now = Date.now()
    return {
      user: { name: 'Minh Anh', email: 'demo@nihongo.test', timezone: 'Asia/Ho_Chi_Minh', language: 'vi', avatar: '' },
      signedIn: true, returnTo: '', nextId: 1,
      settings: { reading: 'tap', front: 'japanese', count: 5, order: 'original' },
      decks: [
        { id: 'n5', titleEn: 'N5 · A day at school', descriptionEn: 'Start with everyday words about school and friends.', title: 'N5 · Một ngày ở trường', description: 'Những từ đầu tiên cho hành trình tiếng Nhật của bạn. Cùng học về trường lớp, bạn bè và những điều thân quen.', level: 'N5', topic: 'Trường học', owned: false, enrolled: true, archived: false, withdrawn: false, cover: studyImage, cards: clone(cards) },
        { id: 'n4', titleEn: 'N4 · At work', descriptionEn: 'Build confidence with common workplace vocabulary.', title: 'N4 · Chuyện công việc', description: 'Tự tin hơn với những từ thường gặp trong công việc hằng ngày.', level: 'N4', topic: 'Công việc', owned: false, enrolled: false, archived: false, withdrawn: false, cover: studyImage, cards: clone(n4) },
        { id: 'mine', title: 'Góc học của mình', description: 'Những từ mình muốn nhớ thật lâu.', level: 'N5', topic: 'Trường học', owned: true, enrolled: true, archived: false, withdrawn: false, cover: '', cards: clone(personal) },
        { id: 'archive', title: 'Ôn tập tuần trước', description: 'Bộ riêng đã lưu trữ. Tiến độ vẫn được giữ.', level: 'N5', topic: 'Đời sống', owned: true, enrolled: true, archived: true, withdrawn: false, cover: '', cards: [{ ...clone(cards[3]), id: 'archive-0' }, { ...clone(cards[0]), id: 'archive-1', archived: true }] },
      ],
      notes: { 'n5-0': 'Nhớ 学 là học, 校 là trường. Liên tưởng đến ngôi trường cũ.' },
      cycles: {},
      events: [0, 1, 2, 0, 3].map((card, i) => ({ id: `seed-${i}`, deckId: 'n5', cardId: `n5-${card}`, rating: [2, 1, 3, 2, 0][i], cycle: 0, mode: i < 3 ? 'new' : 'review', at: now - (5 - i) * 86400000, due: now - 3600000 })),
      session: null, history: [],
    }
  }
  const activeCards = deck => deck.cards.filter(c => !c.archived)
  const deckById = (state, id) => state.decks.find(d => d.id === id)
  const currentEvents = (state, deckId) => state.events.filter(e => (!deckId || e.deckId === deckId) && e.cycle === (state.cycles[e.deckId] || 0))
  function progress(state, deck) {
    const latest = new Map(currentEvents(state, deck.id).map(e => [e.cardId, e]))
    const active = activeCards(deck)
    return { total: active.length, learned: active.filter(c => latest.has(c.id)).length, fresh: active.filter(c => !latest.has(c.id)).length, due: deck.archived || deck.withdrawn || !deck.enrolled ? 0 : active.filter(c => latest.has(c.id) && latest.get(c.id).due <= Date.now()).length }
  }
  function stats(state) {
    const accessible = state.decks.filter(d => d.enrolled && !d.archived && !d.withdrawn)
    const totals = accessible.map(d => progress(state, d))
    const events = currentEvents(state)
    const day = at => new Date(at).toLocaleDateString('en-CA', { timeZone: state.user.timezone })
    const days = new Set(state.events.map(e => day(e.at)))
    let streak = 0
    let cursor = Date.now()
    if (!days.has(day(cursor))) cursor -= 86400000
    while (days.has(day(cursor))) { streak++; cursor -= 86400000 }
    return { due: totals.reduce((n, p) => n + p.due, 0), learned: totals.reduce((n, p) => n + p.learned, 0), fresh: totals.reduce((n, p) => n + p.fresh, 0), reviews: events.filter(e => e.mode === 'review').length, today: events.filter(e => day(e.at) === day(Date.now())).length, streak }
  }
  function filterDecks(state, { scope = 'discover', query = '', level = '', topic = '' } = {}) {
    const needle = query.trim().toLocaleLowerCase('vi')
    return state.decks.filter(d => {
      const visible = scope === 'discover' ? !d.owned && !d.archived && !d.withdrawn : scope === 'archived' ? d.owned && d.archived : scope === 'mine' ? d.owned && !d.archived : d.enrolled && !d.archived
      return visible && (!level || d.level === level) && (!topic || d.topic === topic) && `${d.title} ${d.titleEn || ''} ${d.topic} ${({ 'Trường học': 'School', 'Công việc': 'Work', 'Đời sống': 'Daily life' })[d.topic] || ''}`.toLocaleLowerCase('vi').includes(needle)
    })
  }
  function validateDeck(values) {
    const errors = {}
    if (!values.title?.trim()) errors.title = 'Nhập tên bộ thẻ.'
    else if (values.title.trim().length > 100) errors.title = 'Tên bộ tối đa 100 ký tự.'
    if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(values.level)) errors.level = 'Chọn một cấp độ.'
    if (!['Trường học', 'Công việc', 'Đời sống'].includes(values.topic)) errors.topic = 'Chọn một chủ đề.'
    return errors
  }
  function validateCard(values) {
    const errors = {}
    if (!['vocab', 'general'].includes(values.type)) errors.type = 'Chọn loại thẻ.'
    if (!values.front?.trim() && (values.type === 'vocab' || !values.image)) errors.front = 'Nhập nội dung mặt trước hoặc chọn ảnh cho thẻ chữ/ảnh.'
    if (!values.meaning?.trim() && !values.meaningEn?.trim()) errors.meaning = 'Nhập nghĩa hoặc đáp án.'
    if (values.type === 'vocab' && /\p{Script=Han}/u.test(values.front || '') && !values.reading?.trim()) errors.reading = 'Từ có Kanji cần có cách đọc Kana.'
    for (const key of ['front', 'reading']) if ((values[key] || '').length > 500) errors[key] = 'Tối đa 500 ký tự.'
    for (const key of ['meaning', 'example', 'exampleReading', 'translation', 'contentNote', 'meaningEn', 'translationEn', 'contentNoteEn']) if ((values[key] || '').length > 2000) errors[key] = 'Tối đa 2.000 ký tự.'
    return errors
  }
  function validateAuth(kind, values) {
    const errors = {}
    if (['login', 'register', 'forgot'].includes(kind) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email || '')) errors.email = 'Nhập email hợp lệ.'
    if (kind === 'register' && !values.name?.trim()) errors.name = 'Nhập tên của bạn.'
    if (kind !== 'forgot' && (values.password || '').length < 8) errors.password = 'Mật khẩu demo cần ít nhất 8 ký tự.'
    if (['register', 'reset-password', 'change-password'].includes(kind) && values.confirm !== values.password) errors.confirm = 'Hai mật khẩu chưa khớp.'
    if (kind === 'register' && !values.terms) errors.terms = 'Cần đồng ý điều khoản để tiếp tục.'
    if (kind === 'change-password' && values.current !== 'demo1234') errors.current = 'Dùng mật khẩu demo: demo1234.'
    return errors
  }
  function validateImage(file, signature) {
    if (!file) return ''
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Chọn ảnh JPEG, PNG hoặc WebP.'
    if (file.size > 5 * 1024 * 1024) return 'Ảnh tối đa 5 MB.'
    if (signature) {
      const b = signature
      const png = [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)
      const jpeg = b[0] === 255 && b[1] === 216 && b[2] === 255
      const webp = b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80
      if (!(file.type === 'image/png' && png || file.type === 'image/jpeg' && jpeg || file.type === 'image/webp' && webp)) return 'Nội dung tệp không khớp định dạng ảnh.'
    }
    return ''
  }
  function saveDeck(state, values, id) {
    const existing = deckById(state, id)
    if (existing && (!existing.owned || existing.archived)) return null
    if (Object.keys(validateDeck(values)).length) return null
    const fields = { title: values.title.trim(), description: values.description || '', level: values.level, topic: values.topic, cover: values.cover || '' }
    if (existing) { Object.assign(existing, fields); return existing }
    const deck = { ...fields, id: `custom-${state.nextId++}`, owned: true, enrolled: true, archived: false, withdrawn: false, cards: [] }
    state.decks.push(deck)
    return deck
  }
  function saveCard(state, deckId, values, id) {
    const deck = deckById(state, deckId)
    if (!deck?.owned || deck.archived || Object.keys(validateCard(values)).length) return null
    const existing = deck.cards.find(c => c.id === id)
    const fields = Object.fromEntries(['type', 'front', 'reading', 'meaning', 'example', 'exampleReading', 'translation', 'contentNote', 'meaningEn', 'translationEn', 'contentNoteEn', 'image'].map(k => [k, (values[k] || '').trim()]))
    if (existing) { Object.assign(existing, fields); return existing }
    const card = { ...fields, id: `card-${state.nextId++}`, archived: false }
    deck.cards.push(card)
    return card
  }
  function endSessionFor(state, deckId) {
    if (state.session && (!deckId || state.session.deckId === deckId)) state.session = null
  }
  function setEnrollment(state, id, enabled) {
    const deck = deckById(state, id)
    if (!deck || deck.owned || enabled && (deck.archived || deck.withdrawn)) return false
    deck.enrolled = enabled
    if (!enabled) endSessionFor(state, id)
    return true
  }
  function archiveDeck(state, id, archived) {
    const deck = deckById(state, id)
    if (!deck?.owned) return false
    deck.archived = archived
    if (archived) endSessionFor(state, id)
    return true
  }
  function removeCard(state, deckId, cardId) {
    const deck = deckById(state, deckId)
    if (!deck?.owned || deck.archived) return false
    const card = deck.cards.find(c => c.id === cardId)
    if (!card) return false
    if (state.events.some(e => e.cardId === cardId)) card.archived = true
    else { deck.cards = deck.cards.filter(c => c.id !== cardId); delete state.notes[cardId] }
    endSessionFor(state, deckId)
    return true
  }
  function resetProgress(state, id) {
    const deck = deckById(state, id)
    if (!deck || !deck.enrolled) return false
    state.cycles[id] = (state.cycles[id] || 0) + 1
    endSessionFor(state, id)
    return true
  }
  function startSession(state, deckId, mode, settings = state.settings) {
    const deck = deckById(state, deckId)
    if (!deck || deck.withdrawn || deck.owned && deck.archived || mode !== 'trial' && (!state.signedIn || !deck.enrolled)) return null
    if (!['trial', 'new', 'review', 'practice'].includes(mode)) return null
    const latest = new Map(currentEvents(state, deck.id).map(e => [e.cardId, e]))
    let eligible = activeCards(deck).filter(c => mode === 'new' ? !latest.has(c.id) : mode === 'review' ? latest.has(c.id) && latest.get(c.id).due <= Date.now() : true)
    if (settings.front === 'image') eligible = eligible.filter(c => c.image)
    if (settings.order === 'random') eligible = [...eligible].sort(() => Math.random() - 0.5)
    const count = Math.min(mode === 'trial' ? 5 : Math.max(1, Number(settings.count) || 5), eligible.length)
    if (!count) return null
    const session = { id: `session-${state.nextId++}`, deckId, mode, cards: eligible.slice(0, count).map(c => c.id), index: 0, flipped: false, hint: settings.reading === 'show', paused: false, settings: { ...settings }, ratings: [], completed: false, cycle: state.cycles[deckId] || 0 }
    state.session = session
    return session
  }
  function flip(state) { if (state.session && !state.session.completed) state.session.flipped = true }
  function rate(state, rating) {
    const s = state.session
    if (!s || !s.flipped || s.completed || s.paused || ![0, 1, 2, 3].includes(rating) || s.cycle !== (state.cycles[s.deckId] || 0)) return false
    const cardId = s.cards[s.index]
    const id = `${s.id}-${s.index}`
    if (state.events.some(e => e.id === id)) return false
    s.ratings.push({ cardId, rating })
    if (s.mode !== 'trial' && s.mode !== 'practice') {
      // shortcut: fixed demo intervals only; production uses the backend SRS algorithm.
      state.events.push({ id, cardId, deckId: s.deckId, rating, cycle: s.cycle, mode: s.mode, at: Date.now(), due: Date.now() + [600000, 86400000, 259200000, 604800000][rating] })
    }
    s.index++
    s.flipped = false
    s.hint = s.settings.reading === 'show'
    if (s.index === s.cards.length) {
      s.completed = true
      if (s.mode !== 'trial') state.history.unshift({ id: s.id, deckId: s.deckId, mode: s.mode, at: Date.now(), ratings: clone(s.ratings) })
    }
    return true
  }
  const api = { localizedCard, freshState, activeCards, deckById, currentEvents, progress, stats, filterDecks, validateDeck, validateCard, validateAuth, validateImage, saveDeck, saveCard, setEnrollment, archiveDeck, removeCard, resetProgress, startSession, flip, rate }
  if (typeof module !== 'undefined') module.exports = api
  else root.Mock = api
})(typeof globalThis !== 'undefined' ? globalThis : this)
