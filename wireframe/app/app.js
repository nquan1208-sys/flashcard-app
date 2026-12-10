/* Browser-only views and interactions shared by the standalone prototypes. */
;(function () {
  'use strict'
  const M = window.Mock
  const web = document.body.classList.contains('learner-web')
  let state = M.freshState()
  const ui = { scenario: 'normal', drafts: {}, dirty: false, errors: {}, busy: false, imagePending: false, reviewOpen: false, previewBack: '', modalAction: null, toastTimer: null, locked: false, reauth: false }
  const routes = [
    ['home', 'Trang chủ', 'Trang chính'], ['discover', 'Khám phá bộ thẻ', 'Trang chính'], ['library', 'Thư viện', 'Trang chính'], ['progress', 'Tiến độ học', 'Trang chính'], ['personal', 'Cá nhân', 'Trang chính'],
    ['login', 'Đăng nhập', 'Tài khoản'], ['register', 'Đăng ký', 'Tài khoản'], ['forgot', 'Quên mật khẩu', 'Tài khoản'], ['email-sent', 'Đã gửi yêu cầu', 'Tài khoản'], ['reset-password', 'Đặt mật khẩu mới', 'Tài khoản'],
    ['deck', 'Chi tiết bộ chính thức', 'Bộ thẻ'], ['owned-deck', 'Chi tiết bộ cá nhân', 'Bộ thẻ'], ['deck-form', 'Tạo bộ riêng', 'Bộ thẻ'], ['deck-edit', 'Sửa bộ riêng', 'Bộ thẻ'], ['cards', 'Quản lý thẻ', 'Bộ thẻ'], ['card-form', 'Thêm thẻ', 'Bộ thẻ'], ['card-edit', 'Sửa thẻ', 'Bộ thẻ'], ['preview', 'Xem trước thẻ', 'Bộ thẻ'],
    ['session-config', 'Cấu hình phiên học', 'Học và ôn'], ['study', 'Thẻ · mặt trước', 'Học và ôn'], ['answer', 'Thẻ · mặt sau', 'Học và ôn'], ['paused', 'Tạm dừng phiên', 'Học và ôn'], ['result', 'Kết quả phiên', 'Học và ôn'], ['trial', 'Học thử', 'Học và ôn'], ['trial-result', 'Kết thúc học thử', 'Học và ôn'], ['note', 'Ghi chú của tôi', 'Học và ôn'],
    ['history', 'Lịch sử học', 'Tiến độ & cá nhân'], ['deck-progress', 'Tiến độ theo bộ', 'Tiến độ & cá nhân'], ['profile', 'Sửa hồ sơ', 'Tiến độ & cá nhân'], ['settings', 'Cài đặt chung', 'Tiến độ & cá nhân'], ['study-settings', 'Thiết lập học', 'Tiến độ & cá nhân'], ['change-password', 'Đổi mật khẩu', 'Tiến độ & cá nhân'], ['delete-account', 'Xóa tài khoản', 'Tiến độ & cá nhân'], ['deletion-status', 'Trạng thái xóa tài khoản', 'Tiến độ & cá nhân'],
  ]
  const scenarios = [['normal', 'Bình thường'], ['loading', 'Đang tải'], ['empty', 'Không có dữ liệu'], ['network', 'Lỗi mạng / thử lại'], ['saving', 'Đang lưu'], ['save-error', 'Lưu thất bại'], ['expired', 'Phiên đăng nhập hết hạn'], ['locked', 'Tài khoản bị khóa'], ['withdrawn', 'Nội dung bị gỡ'], ['conflict', 'Xung đột giữa thiết bị'], ['expired-link', 'Link mật khẩu hết hạn']]
  const publicRoutes = new Set(['discover', 'deck', 'trial', 'trial-result', 'login', 'register', 'forgot', 'email-sent', 'reset-password', 'deletion-status'])
  const formRoutes = new Set(['login', 'register', 'forgot', 'reset-password', 'deck-form', 'deck-edit', 'card-form', 'card-edit', 'note', 'profile', 'settings', 'study-settings', 'session-config', 'change-password', 'delete-account'])
  const labels = ['Chưa nhớ', 'Khó', 'Nhớ', 'Dễ']
  const $ = s => document.querySelector(s)
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const url = (name, values = {}) => `#/${name}${Object.keys(values).length ? '?' + new URLSearchParams(values) : ''}`
  function route() {
    const [name, query] = location.hash.replace(/^#\/?/, '').split('?')
    return { name: routes.some(r => r[0] === name) ? name : 'home', params: new URLSearchParams(query || '') }
  }
  let current = route()
  const id = () => current.params.get('id') || (['owned-deck', 'cards', 'deck-edit', 'card-form', 'card-edit'].includes(current.name) ? 'mine' : 'n5')
  const deck = () => M.deckById(state, id()) || state.decks[0]
  const card = () => deck().cards.find(c => c.id === current.params.get('card')) || deck().cards[0]
  const href = (name, values) => esc(url(name, values))
  const link = (name, label, values = {}, cls = 'button') => `<a class="${cls}" href="${href(name, values)}">${label}</a>`
  const button = (action, label, cls = 'button', data = '') => `<button type="button" class="${cls}" data-action="${action}" ${data}>${label}</button>`
  const notice = (text, type = '') => `<div class="notice ${type}">${text}</div>`
  const progressBar = (n, total) => `<div class="progress-track"><span style="width:${total ? Math.min(100, n / total * 100) : 0}%"></span></div>`
  function heading(title, back = 'home', values = {}) { return `<header class="top-nav"><a class="back" href="${href(back, values)}" aria-label="Quay lại">‹</a><h1>${esc(title)}</h1></header>` }
  function intro(title, text, eyebrow = '') { return `<div class="page-intro">${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}</div>` }
  function empty(title, text, cta = link('discover', 'Khám phá bộ thẻ')) { return `<div class="empty"><div class="empty-symbol" aria-hidden="true">あ</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${cta}</div>` }
  const field = (key, label, value = '', type = 'text', help = '') => `<div class="field"><label for="${key}">${label}</label>${type === 'textarea' ? `<textarea id="${key}" name="${key}" rows="3" aria-describedby="${key}-error">${esc(value)}</textarea>` : `<input id="${key}" name="${key}" type="${type}" value="${esc(value)}" ${type === 'password' ? 'autocomplete="off"' : ''} aria-describedby="${key}-error">`}<p class="field-error" id="${key}-error"></p>${help ? `<p class="field-help">${help}</p>` : ''}</div>`
  const select = (key, label, options, value) => `<div class="field"><label for="${key}">${label}</label><select id="${key}" name="${key}" aria-describedby="${key}-error">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(value) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><p class="field-error" id="${key}-error"></p></div>`
  const levels = ['N5', 'N4', 'N3', 'N2', 'N1'].map(x => [x, x])
  const topics = ['Trường học', 'Công việc', 'Đời sống'].map(x => [x, x])
  const draftKey = () => `${current.name}:${id()}:${current.params.get('card') || ''}`
  const values = defaults => ({ ...defaults, ...ui.drafts[draftKey()] })
  function form(kind, fields, submit = 'Lưu thay đổi', extra = '') {
    return `<form class="form" data-form="${kind}" novalidate>${fields}<div id="form-feedback" aria-live="polite"></div><button class="button" type="submit">${submit}</button>${extra}</form>`
  }
  function upload(key, image) {
    return `<div class="field upload"><label for="${key}">Ảnh <span>· không bắt buộc</span></label>${image ? `<img src="${esc(image)}" alt="Ảnh xem trước">` : ''}<input id="${key}" type="file" data-image="${key}" accept="image/jpeg,image/png,image/webp" aria-describedby="${key}-error"><p id="${key}-error" class="field-error"></p><p class="field-help">JPEG, PNG, WebP · tối đa 5 MB · chỉ xem trước trên máy.</p>${image ? button('remove-image', 'Gỡ ảnh', 'text-link', `data-key="${key}"`) : ''}</div>`
  }
  function avatar(className = 'avatar') { return state.user.avatar ? `<img class="${className}" src="${esc(state.user.avatar)}" alt="Ảnh đại diện">` : `<span class="${className}" aria-hidden="true">${esc(state.user.name.split(' ').map(x => x[0]).slice(-2).join(''))}</span>` }
  function deckItem(d) {
    const p = M.progress(state, d)
    return `<a class="deck-item" href="${href(d.owned ? 'owned-deck' : 'deck', { id: d.id })}"><span class="deck-thumb">${d.cover ? `<img src="${esc(d.cover)}" alt="">` : '学'}</span><div class="deck-info"><span class="pill">${esc(d.level)}</span> ${d.owned ? '<span class="pill gray">Riêng tư</span>' : '<span class="pill green">Chính thức</span>'}<h3>${esc(d.title)}</h3><p>${p.total} thẻ · ${esc(d.topic)}${state.signedIn && d.enrolled ? ` · ${p.due} đến hạn` : ''}</p>${state.signedIn && d.enrolled ? `${progressBar(p.learned, p.total)}<p>${p.learned}/${p.total} thẻ đã học</p>` : ''}</div><span class="deck-arrow" aria-hidden="true">›</span></a>`
  }
  function tabs(scope) { return `<div class="tabs">${[['library', 'Đang học'], ['mine', 'Tự tạo'], ['archived', 'Lưu trữ']].map(([v, t]) => `<a href="${href('library', { scope: v })}" ${scope === v ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>` }
  function filters() {
    return `<form data-form="filter"><div class="search"><span aria-hidden="true">⌕</span><input name="query" type="search" value="${esc(current.params.get('query') || '')}" placeholder="Tìm bộ thẻ bạn muốn học…" aria-label="Tìm bộ thẻ"><button class="icon-button" aria-label="Tìm kiếm" type="submit">→</button></div><div class="filter-row"><select name="level" aria-label="Lọc cấp độ"><option value="">Tất cả cấp độ</option>${levels.map(([v]) => `<option ${current.params.get('level') === v ? 'selected' : ''}>${v}</option>`).join('')}</select><select name="topic" aria-label="Lọc chủ đề"><option value="">Tất cả chủ đề</option>${topics.map(([v]) => `<option ${current.params.get('topic') === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div></form>`
  }
  function home() {
    const stats = M.stats(state)
    const dueDeck = state.decks.find(d => M.progress(state, d).due > 0)
    const reviewAction = dueDeck
      ? link('session-config', `Ôn ${M.progress(state, dueDeck).due} thẻ · ${esc(dueDeck.title)}`, { id: dueDeck.id, mode: 'review' })
      : link('discover', 'Khám phá bộ thẻ')
    const session = state.session && !state.session.completed && state.session.mode !== 'trial' ? state.session : null
    const enrolled = state.decks.filter(d => d.enrolled && !d.archived && !d.withdrawn)

    return `<header class="greeting"><div><p>Chào ${esc(state.user.name)}</p><h1>Trang chủ</h1></div>
      <a href="${href('personal')}" aria-label="Cá nhân">${avatar()}</a></header>
      <div class="home-overview"><section class="hero">
        <h2>${stats.due ? `${stats.due} thẻ đến hạn` : 'Chưa có thẻ đến hạn'}</h2>
        ${reviewAction}
      </section>
      ${session ? `<section class="resume"><h2>Phiên đang dở</h2><p>${esc(M.deckById(state, session.deckId).title)} · ${session.index}/${session.cards.length} thẻ đã hoàn thành</p>${button('resume', 'Tiếp tục học', 'text-link')}</section>` : ''}
      <div class="stats-row">
        <div class="stat"><strong>${stats.streak}</strong><small>Ngày liên tiếp</small></div>
        <div class="stat"><strong>${stats.learned}</strong><small>Thẻ đã học</small></div>
        <div class="stat"><strong>${stats.today}</strong><small>Lượt hôm nay</small></div>
      </div></div>
      <div class="section-title"><h2>Bộ đang học</h2>${link('library', 'Xem thư viện', {}, 'text-link')}</div>
      <div class="deck-list">${enrolled.length ? enrolled.slice(0, 2).map(deckItem).join('') : notice('Thêm bộ thẻ vào thư viện để bắt đầu học.')}</div>`
  }
  function discover() {
    const list = M.filterDecks(state, { scope: 'discover', query: current.params.get('query') || '', level: current.params.get('level') || '', topic: current.params.get('topic') || '' })
    return `${intro('Khám phá', 'Tìm bộ thẻ chính thức theo cấp độ hoặc chủ đề.')}${filters()}<p class="result-count">${list.length} bộ thẻ chính thức</p><div class="deck-list">${list.length ? list.map(deckItem).join('') : empty('Chưa tìm thấy bộ phù hợp', 'Thử một từ khóa khác hoặc xóa bộ lọc.', link('discover', 'Xóa bộ lọc', {}, 'button secondary'))}</div>${!state.signedIn ? notice('Bạn đang khám phá với tư cách khách. Học thử trước khi tạo tài khoản nhé.') : ''}`
  }
  function library() {
    const scope = current.params.get('scope') || 'library'
    const list = M.filterDecks(state, { scope, query: current.params.get('query') || '', level: current.params.get('level') || '', topic: current.params.get('topic') || '' })
    return `${intro('Thư viện', 'Xem bộ đang học, bộ tự tạo và bộ đã lưu trữ.')}${tabs(scope)}${filters()}<div class="deck-list">${list.length ? list.map(deckItem).join('') : empty(scope === 'archived' ? 'Chưa có bộ lưu trữ' : 'Một khởi đầu mới', 'Tìm bộ phù hợp hoặc tự tạo bộ thẻ đầu tiên.', link('discover', 'Khám phá bộ thẻ') + link('deck-form', 'Tạo bộ riêng', {}, 'button secondary'))}</div>${scope !== 'archived' ? `<div class="actions">${link('deck-form', '＋ Tạo bộ thẻ riêng', {}, 'button secondary')}</div>` : notice('Lưu trữ giữ lại tiến độ. Khôi phục bộ không tự mở lại các thẻ đã lưu trữ riêng.')}`
  }
  function deckView() {
    const d = deck(), p = M.progress(state, d)
    const enrolled = state.signedIn && d.enrolled
    let actions = ''
    if (!state.signedIn) actions = button('try', 'Học thử 5 thẻ') + button('enroll', 'Thêm vào thư viện', 'button secondary')
    else if (d.archived && d.owned) actions = button('restore-deck', 'Khôi phục bộ thẻ')
    else if (!enrolled) actions = button('enroll', 'Thêm vào thư viện') + button('try', 'Học thử', 'button secondary')
    else actions = link('session-config', 'Học thẻ mới', { id: d.id, mode: 'new' }) + link('session-config', `Ôn đến hạn · ${p.due} thẻ`, { id: d.id, mode: 'review' }, 'button secondary')
    return `${d.cover ? `<img class="cover" src="${esc(d.cover)}" alt="Minh họa học tập">` : '<div class="cover-placeholder" aria-hidden="true">学</div>'}<div class="meta-row"><span class="pill">${esc(d.level)}</span><span class="pill gray">${esc(d.topic)}</span><span class="pill ${d.owned ? 'gray' : 'green'}">${d.owned ? 'Chỉ mình bạn' : 'Chính thức'}</span>${d.archived ? '<span class="pill orange">Đã lưu trữ</span>' : ''}</div><h2 class="deck-heading">${esc(d.title)}</h2><p class="description">${esc(d.description)}</p><div class="author"><span class="avatar">${d.owned ? '私' : '日'}</span>${d.owned ? 'Bộ riêng của bạn' : 'Biên soạn bởi Nihongo Cards'} · ${p.total} thẻ</div>${enrolled ? `${progressBar(p.learned, p.total)}<p class="result-count">${p.learned} đã học · ${p.fresh} thẻ mới · ${p.due} đến hạn</p>` : ''}<div class="actions">${actions}</div>${d.owned ? `<div class="actions inline">${link('deck-edit', 'Sửa thông tin', { id: d.id }, 'button outline')}${link('cards', 'Quản lý thẻ', { id: d.id }, 'button outline')}</div>` : ''}<div class="section-title"><h2>${d.owned ? 'Nội dung bộ thẻ' : 'Xem trước nội dung'}</h2><span class="pill gray">${Math.min(5, p.total)} thẻ</span></div>${M.activeCards(d).slice(0, 5).map(c => `<div class="word-row"><div><span class="japanese">${esc(c.front || 'Thẻ ảnh')}</span><small class="japanese">${esc(c.reading)}</small></div><span>${esc(c.meaning)}</span></div>`).join('') || notice('Bộ chưa có thẻ. Thêm thẻ trước khi bắt đầu học.')}${enrolled && !d.archived ? `<div class="section-title"><h2>Quản lý bộ thẻ</h2></div><div class="menu">${menuLink('deck-progress', 'Tiến độ bộ này', '↗', { id: d.id })}<button data-action="reset-progress"><span class="menu-icon">↻</span>Học lại từ đầu<span class="chevron">›</span></button><button data-action="${d.owned ? 'archive-deck' : 'remove-deck'}"><span class="menu-icon">−</span>${d.owned ? 'Lưu trữ bộ riêng' : 'Gỡ khỏi thư viện'}<span class="chevron">›</span></button></div>` : ''}`
  }
  function deckForm() {
    const editing = current.name === 'deck-edit'
    const d = values(editing ? deck() : { title: '', description: '', level: 'N5', topic: 'Trường học', cover: '' })
    if (editing && (!deck().owned || deck().archived)) return empty('Bộ này chưa thể chỉnh sửa', 'Chỉ sửa bộ riêng còn hoạt động. Khôi phục bộ trước nếu đã lưu trữ.', link('owned-deck', 'Về bộ thẻ', { id: deck().id }))
    return `${intro(editing ? 'Chăm chút bộ thẻ của bạn' : 'Gom những điều muốn nhớ', 'Bộ thẻ riêng tư. Chỉ mình bạn xem và học.', 'NỘI DUNG CỦA TÔI')}${form('deck', field('title', 'Tên bộ thẻ', d.title) + field('description', 'Mô tả <span>· không bắt buộc</span>', d.description, 'textarea') + select('level', 'Cấp độ', levels, d.level) + select('topic', 'Chủ đề', topics, d.topic) + upload('cover', d.cover), editing ? 'Lưu thay đổi' : 'Tạo bộ & thêm thẻ')}`
  }
  function manageCards() {
    const d = deck()
    if (!d.owned) return empty('Nội dung chính thức', 'Người học chỉ chỉnh sửa thẻ trong bộ riêng của mình.', link('deck', 'Về bộ thẻ', { id: d.id }))
    return `${intro(d.title, `${M.activeCards(d).length} thẻ hoạt động · ${d.cards.filter(c => c.archived).length} thẻ lưu trữ`, 'QUẢN LÝ THẺ')}${d.archived ? notice('Khôi phục bộ trước khi chỉnh sửa hoặc thêm thẻ.', 'warning') : link('card-form', '＋ Thêm thẻ mới', { id: d.id })}<div class="section-title"><h2>Danh sách thẻ</h2></div>${d.cards.map((c, i) => `<article class="card-manage"><div class="word-row"><div><span class="japanese">${esc(c.front || 'Thẻ ảnh')}</span><small>${esc(c.reading)} · ${esc(c.meaning)}</small></div><span>${c.archived ? 'Lưu trữ' : String(i + 1).padStart(2, '0')}</span></div><div class="card-actions">${!d.archived && !c.archived ? `${link('card-edit', 'Chỉnh sửa', { id: d.id, card: c.id }, '')}${link('preview', 'Xem trước', { id: d.id, card: c.id }, '')}${button('remove-card', state.events.some(e => e.cardId === c.id) ? 'Lưu trữ' : 'Xóa', '', `data-card="${c.id}"`)}` : c.archived && !d.archived ? button('restore-card', 'Khôi phục thẻ', '', `data-card="${c.id}"`) : ''}</div></article>`).join('') || empty('Bộ thẻ còn trống', 'Thêm từ đầu tiên cho bộ thẻ của bạn.', link('card-form', 'Thêm thẻ', { id: d.id }))}`
  }
  function cardForm() {
    if (!deck().owned || deck().archived) return empty('Chưa thể sửa thẻ', 'Chỉ chỉnh sửa nội dung trong bộ riêng còn hoạt động.', link('cards', 'Về danh sách thẻ', { id: deck().id }))
    const editing = current.name === 'card-edit'
    const c = values(editing ? card() : { type: 'vocab', front: '', reading: '', meaning: '', example: '', exampleReading: '', translation: '', contentNote: '', image: '' })
    return `${intro(editing ? 'Chỉnh sửa một điều đã học' : 'Một từ mới, một bước tiến', deck().title, 'BIÊN TẬP THẺ')}${form('card', select('type', 'Loại thẻ', [['vocab', 'Từ vựng tiếng Nhật'], ['general', 'Thẻ chữ / ảnh']], c.type) + field('front', 'Mặt trước · từ hoặc câu hỏi', c.front) + field('reading', 'Cách đọc Kana', c.reading, 'text', 'Bắt buộc khi từ vựng có Kanji. Không tự chuyển Katakana sang Hiragana.') + field('meaning', 'Mặt sau · nghĩa / đáp án', c.meaning, 'textarea') + upload('image', c.image) + field('example', 'Ví dụ tiếng Nhật <span>· tùy chọn</span>', c.example, 'textarea') + field('exampleReading', 'Cách đọc ví dụ <span>· tùy chọn</span>', c.exampleReading) + field('translation', 'Dịch ví dụ <span>· tùy chọn</span>', c.translation, 'textarea') + field('contentNote', 'Ghi chú nội dung <span>· tùy chọn</span>', c.contentNote, 'textarea'), 'Lưu thẻ', button('preview-draft', 'Xem trước hai mặt', 'button secondary'))}`
  }
  function studyOptions(v) {
    return select('front', 'Mặt trước', [['japanese', 'Từ tiếng Nhật'], ['meaning', 'Nghĩa tiếng Việt'], ['image', 'Ảnh minh họa']], v.front) + select('reading', 'Cách hiện Hiragana', [['tap', 'Chạm để xem gợi ý'], ['hide', 'Ẩn đến khi lật đáp án'], ['show', 'Luôn hiện cách đọc']], v.reading) + select('count', 'Số thẻ mỗi phiên', [[5, '5 thẻ · một khoảng nhỏ'], [10, '10 thẻ'], [20, '20 thẻ']], v.count) + select('order', 'Thứ tự', [['original', 'Theo thứ tự trong bộ'], ['random', 'Ngẫu nhiên']], v.order)
  }
  function config() {
    const mode = current.params.get('mode') || 'new'
    const p = M.progress(state, deck())
    const available = mode === 'review' ? p.due : mode === 'practice' ? p.total : p.fresh
    if (!available || deck().archived && deck().owned) return empty(mode === 'review' ? 'Hôm nay đã nhẹ hơn rồi' : 'Chưa có thẻ mới để học', mode === 'review' ? 'Không có thẻ đến hạn trong bộ này. Bạn có thể học thêm thẻ mới.' : 'Thử ôn đến hạn hoặc luyện tự do từ những thẻ đã có.', link('session-config', 'Luyện tự do', { id: deck().id, mode: 'practice' }) + link(deck().owned ? 'owned-deck' : 'deck', 'Quay về bộ thẻ', { id: deck().id }, 'button secondary'))
    return `${intro(mode === 'review' ? 'Đến giờ gặp lại từ cũ' : mode === 'practice' ? 'Luyện tập theo nhịp riêng' : 'Sẵn sàng học điều mới?', `${deck().title} · ${available} thẻ phù hợp`, 'TRƯỚC KHI BẮT ĐẦU')}${state.session && !state.session.completed ? notice('Bạn có một phiên đang dở. Có thể tiếp tục hoặc xác nhận kết thúc phiên đó trước khi học lượt mới.') + button('resume', 'Tiếp tục phiên đang dở', 'button secondary') : ''}${mode === 'practice' ? notice('Luyện tự do không thay đổi lịch ôn hoặc tiến độ chính thức.') : ''}${form('start', studyOptions(values(state.settings)), 'Bắt đầu phiên học')}`
  }
  function studyCard(c, flipped, settings, hint, preview = false) {
    const front = settings.front === 'meaning' ? c.meaning : settings.front === 'image' ? '' : c.front
    const showReading = flipped || settings.reading === 'show' || hint
    return `<article class="flashcard"><p class="eyebrow">${flipped ? 'Đáp án' : 'Mặt trước'}</p>${!flipped && c.image && (settings.front === 'image' || !c.front) ? `<img src="${esc(c.image)}" alt="Hình gợi ý cho thẻ">` : `<h2 class="word japanese">${esc(flipped ? c.front : front || 'Thẻ ảnh')}</h2>`}${showReading && c.reading && (flipped || settings.front === 'japanese') ? `<p class="reading japanese">${esc(c.reading)}</p>` : ''}${!flipped && settings.reading === 'tap' && !hint && c.reading && settings.front === 'japanese' ? button(preview ? 'preview-hint' : 'hint', 'Hiện cách đọc', 'hint-button') : ''}${flipped ? `<p class="meaning">${esc(c.meaning)}</p>${c.image ? `<img src="${esc(c.image)}" alt="Minh họa nội dung thẻ">` : ''}${c.example ? `<p class="example japanese">${esc(c.example)}${c.exampleReading ? `<small>${esc(c.exampleReading)}</small>` : ''}<small>${esc(c.translation)}</small></p>` : ''}` : ''}</article>${flipped && c.contentNote ? notice(`<strong>Ghi chú nội dung</strong><br>${esc(c.contentNote)}`) : ''}`
  }
  function ensureDemoSession(trial = false) {
    if (!state.session || state.session.completed || (state.session.mode === 'trial') !== trial) M.startSession(state, 'n5', trial ? 'trial' : 'new', state.settings)
    return state.session
  }
  function study() {
    const trial = current.name === 'trial'
    const s = ensureDemoSession(trial)
    if (!s) return empty('Chưa có phiên học', 'Chọn bộ thẻ và thiết lập phiên trước khi học.', link('library', 'Về thư viện'))
    if (s.completed) return results(trial)
    if (s.paused) return paused()
    const d = M.deckById(state, s.deckId), c = d.cards.find(x => x.id === s.cards[s.index])
    if (!c || c.archived || d.withdrawn) return empty('Thẻ không còn khả dụng', 'Nội dung đã được gỡ. Quay lại thư viện để chọn bộ khác.', link('library', 'Về thư viện'))
    const flipped = s.flipped || current.name === 'answer'
    return `<div class="study-context"><span>${trial ? 'HỌC THỬ · KHÔNG LƯU TIẾN ĐỘ' : s.mode === 'review' ? 'ÔN ĐẾN HẠN' : s.mode === 'practice' ? 'LUYỆN TỰ DO' : 'HỌC THẺ MỚI'}</span><span>${s.index + 1} / ${s.cards.length}</span></div>${progressBar(s.index, s.cards.length)}<p class="result-count">${esc(d.title)}</p>${studyCard(c, flipped, s.settings, s.hint)}${flipped ? `<p class="study-tip">${trial ? 'Trải nghiệm thử không thay đổi lịch ôn của bạn.' : 'Bạn nhớ từ này ở mức nào? Tự đánh giá nhé.'}</p>${trial ? button('trial-next', 'Thẻ tiếp theo →') : `<div class="ratings">${labels.map((t, i) => button('rate', `${t}<small>${['10 phút', '1 ngày', '3 ngày', '7 ngày'][i]} · demo</small>`, 'rating', `data-rating="${i}"`)).join('')}</div>`}` : `<p class="study-tip">Thử nhớ đáp án trước khi lật thẻ.</p>${button('flip', 'Lật thẻ <span aria-hidden="true">↻</span>')}`}${!trial && flipped ? `<div class="actions">${link('note', '✎ Ghi chú của tôi', { id: d.id, card: c.id, from: 'study' }, 'button outline')}</div>` : ''}${!trial ? button('pause', 'Tạm dừng phiên học', 'text-link') : link('deck', 'Kết thúc học thử', { id: d.id }, 'text-link')}`
  }
  function preview() {
    const c = (current.params.has('draft') && ui.previewCard) || card() || M.activeCards(state.decks[0])[0]
    const settings = { front: 'japanese', reading: current.params.get('reading') || 'tap' }
    const flipped = current.params.get('side') === 'back'
    return `${notice('Xem trước nội dung. Không ghi lượt học hoặc lịch ôn.')}${studyCard(c, flipped, settings, !!ui.previewHint, true)}<div class="actions">${button('preview-flip', flipped ? 'Xem mặt trước ↻' : 'Xem mặt sau ↻', 'button secondary')}<a class="button outline" href="${href('preview', { id: id(), ...(current.params.get('card') ? { card: current.params.get('card') } : {}), ...(current.params.has('draft') ? { draft: '1' } : {}), reading: settings.reading === 'hide' ? 'show' : 'hide', side: flipped ? 'back' : 'front' })}">${settings.reading === 'hide' ? 'Hiện Hiragana' : 'Ẩn Hiragana'}</a></div>`
  }
  function results(trial = false) {
    const s = state.session
    const real = s?.completed && (s.mode === 'trial') === trial
    const ratings = real ? s.ratings : [0, 1, 2, 2, 3].map((rating, i) => ({ cardId: `example-${i}`, rating }))
    const d = real ? M.deckById(state, s.deckId) : deck()
    if (trial) return `<div class="result-medal" aria-hidden="true">✧</div><div class="center">${intro('Một khởi đầu thật đẹp!', `${real ? ratings.length : 5} thẻ thử · một bước gần tiếng Nhật hơn.`, 'HỌC THỬ HOÀN TẤT')}</div>${notice('Lượt thử không được chuyển thành tiến độ chính thức. Đăng nhập để thêm bộ và bắt đầu học.')}<div class="actions">${state.signedIn ? button('enroll', 'Thêm bộ & bắt đầu học', 'button', `data-deck="${d.id}"`) : link('register', 'Tạo tài khoản miễn phí')}${link('deck', 'Xem lại bộ thẻ', { id: d.id }, 'button secondary')}</div>`
    return `${!real ? notice('Kết quả minh họa để review bố cục. Không cộng vào tiến độ của bạn.') : ''}<div class="result-medal" aria-hidden="true">✓</div><div class="center">${intro('Phiên học hoàn tất', '')}</div><div class="stats-row"><div class="stat"><strong>${new Set(ratings.map(r => r.cardId)).size}</strong><small>Thẻ hoàn thành</small></div><div class="stat"><strong>${ratings.length}</strong><small>Lượt đánh giá</small></div><div class="stat"><strong>${M.progress(state, d).due}</strong><small>Còn đến hạn</small></div></div><div class="rating-summary">${labels.map((t, i) => { const n = ratings.filter(r => r.rating === i).length; return `<div><span>${t}</span>${progressBar(n, ratings.length)}<strong>${n}</strong></div>` }).join('')}</div>${notice(real && s.mode === 'practice' ? 'Luyện tự do không cập nhật lịch ôn chính thức.' : 'Kết quả là mức nhớ bạn tự đánh giá, không phải tỷ lệ trả lời đúng.')}<div class="actions">${link('home', 'Về trang chủ')}${link('deck-progress', 'Xem tiến độ bộ này', { id: d.id }, 'button secondary')}</div>`
  }
  function paused() {
    if (!state.session && state.signedIn) { ensureDemoSession(false); if (state.session) state.session.paused = true }
    const s = state.session
    return empty('Nghỉ một chút nhé.', s && !s.completed ? `${s.index}/${s.cards.length} thẻ đã xác nhận. Bạn sẽ tiếp tục từ thẻ chưa hoàn thành, không làm lại các thẻ đã lưu.` : 'Bạn có thể bắt đầu một phiên mới bất cứ khi nào sẵn sàng.', s && !s.completed ? button('resume', 'Tiếp tục học') + link('home', 'Để lúc khác', {}, 'button secondary') : link('library', 'Chọn bộ thẻ'))
  }
  function note() {
    const c = card()
    if (!c) return empty('Chưa có thẻ', 'Thêm thẻ trước khi viết ghi chú.', link('cards', 'Quản lý thẻ', { id: id() }))
    const v = values({ note: state.notes[c.id] || '' })
    return `${intro('Một cách nhớ của riêng bạn', `${c.front} · ${c.meaning}`, 'GHI CHÚ CÁ NHÂN')}${notice('Chỉ bạn nhìn thấy ghi chú này. Tác giả bộ và admin không đọc được.')}${form('note', field('note', 'Ghi chú của tôi', v.note, 'textarea', 'Tối đa 5.000 ký tự.'), 'Lưu ghi chú', state.notes[c.id] ? button('delete-note', 'Xóa ghi chú', 'button danger') : '')}`
  }
  function chart() {
    const zone = state.user.timezone
    const day = at => new Date(at).toLocaleDateString('vi', { timeZone: zone })
    const days = Array.from({ length: 7 }, (_, i) => { const at = Date.now() - (6 - i) * 86400000; return { at, n: state.events.filter(e => day(e.at) === day(at)).length } })
    const max = Math.max(1, ...days.map(d => d.n))
    return `<div class="chart" role="img" aria-label="Lượt đánh giá 7 ngày: ${days.map(d => `${day(d.at)}: ${d.n}`).join('; ')}">${days.map((d, i) => `<div class="chart-column ${i === 6 ? 'today' : ''}"><strong>${d.n}</strong><div class="bar" style="height:${Math.max(3, d.n / max * 80)}px"></div><small>${i === 6 ? 'Nay' : new Date(d.at).toLocaleDateString('vi', { day: 'numeric', month: 'numeric', timeZone: zone })}</small></div>`).join('')}</div>`
  }
  function progress() {
    const s = M.stats(state)
    return `${intro('Tiến độ học', '')}<section class="hero"><span class="eyebrow">CHUỖI NGÀY HỌC</span><h2>${s.streak} ngày liên tiếp</h2></section><div class="stats-row"><div class="stat"><strong>${s.learned}</strong><small>Thẻ đã học</small></div><div class="stat"><strong>${s.reviews}</strong><small>Lượt ôn hiện tại</small></div><div class="stat"><strong>${s.due}</strong><small>Đến hạn</small></div></div><div class="section-title"><h2>7 ngày gần đây</h2><span class="pill gray">Lượt đánh giá</span></div>${chart()}<div class="section-title"><h2>Theo bộ thẻ</h2>${link('history', 'Lịch sử →', {}, 'text-link')}</div><div class="deck-list">${state.decks.filter(d => d.enrolled && !d.archived).map(d => `<a href="${href('deck-progress', { id: d.id })}" class="deck-item"><div class="deck-info"><h3>${esc(d.title)}</h3>${progressBar(M.progress(state, d).learned, M.progress(state, d).total)}<p>${M.progress(state, d).learned}/${M.progress(state, d).total} thẻ đã học</p></div><span aria-hidden="true">›</span></a>`).join('')}</div>${notice('Tiến độ hiện tại tính từ lần reset gần nhất. Biểu đồ và lịch sử vẫn giữ các lượt trước reset.')}`
  }
  function history() {
    const list = state.events.slice().reverse()
    return `${intro('Nhìn lại từng bước nhỏ', `${state.history.length} phiên hoàn thành trong demo · ${list.length} lượt đánh giá lịch sử`, 'LỊCH SỬ HỌC')}${state.history.map(s => `<article class="history-item"><strong>${esc(M.deckById(state, s.deckId)?.title)}</strong><small>Phiên ${s.mode === 'review' ? 'ôn' : s.mode === 'practice' ? 'luyện tự do' : 'học mới'} · ${s.ratings.length} thẻ · ${formatDate(s.at)}</small></article>`).join('')}${list.map(e => { const c = M.deckById(state, e.deckId)?.cards.find(c => c.id === e.cardId); return `<article class="history-item"><span class="pill">${labels[e.rating]}</span> <strong class="japanese">${esc(c?.front || 'Thẻ đã lưu trữ')}</strong><small>${esc(M.deckById(state, e.deckId)?.title)} · ${formatDate(e.at)}${e.cycle !== (state.cycles[e.deckId] || 0) ? ' · Chu kỳ trước reset' : ''}</small></article>` }).join('') || empty('Trang đầu tiên còn trống', 'Lịch sử sẽ xuất hiện sau lượt học đầu tiên.', link('library', 'Bắt đầu học'))}`
  }
  const formatDate = at => esc(new Date(at).toLocaleString('vi', { timeZone: state.user.timezone, dateStyle: 'short', timeStyle: 'short' }))
  function deckProgress() {
    const d = deck(), p = M.progress(state, d)
    return `${intro(d.title, 'Tiến độ của riêng bạn · chu kỳ hiện tại', 'THEO BỘ THẺ')}<div class="stats-row"><div class="stat"><strong>${p.learned}</strong><small>Đã học</small></div><div class="stat"><strong>${p.fresh}</strong><small>Thẻ mới</small></div><div class="stat"><strong>${p.due}</strong><small>Đến hạn</small></div></div>${progressBar(p.learned, p.total)}<p class="description">${p.learned}/${p.total} thẻ đã có lượt đánh giá.</p><div class="section-title"><h2>Lịch ôn sắp tới</h2></div>${M.activeCards(d).map(c => { const events = M.currentEvents(state, d.id).filter(e => e.cardId === c.id), e = events[events.length - 1]; return `<div class="word-row"><span class="japanese">${esc(c.front || 'Thẻ ảnh')}</span><span>${e ? e.due < Date.now() ? 'Đã đến hạn' : formatDate(e.due) : 'Chưa học'}</span></div>` }).join('')}<div class="actions">${link('session-config', 'Tiếp tục học', { id: d.id })}${button('reset-progress', 'Học lại từ đầu', 'button danger')}</div>`
  }
  function menuLink(name, title, icon, params = {}) { return `<a href="${href(name, params)}"><span class="menu-icon" aria-hidden="true">${icon}</span>${title}<span class="chevron" aria-hidden="true">›</span></a>` }
  function personal() {
    return `<div class="profile-card">${avatar()}<h2>${esc(state.user.name)}</h2><p>${esc(state.user.email)}</p><span class="pill">Người học · Tài khoản demo</span></div><div class="menu">${menuLink('profile', 'Hồ sơ của tôi', '☺')}${menuLink('study-settings', 'Thiết lập học', 'あ')}${menuLink('settings', 'Cài đặt chung', '⚙')}${menuLink('history', 'Lịch sử học', '◷')}${menuLink('change-password', 'Đổi mật khẩu', '⌑')}<button data-action="logout"><span class="menu-icon">↪</span>Đăng xuất<span class="chevron">›</span></button></div><div class="actions">${link('delete-account', 'Xóa tài khoản', {}, 'text-link danger-text')}</div><p class="field-help center">Nihongo Cards · Mobile MVP<br>Bản mô phỏng, không kết nối tài khoản thật.</p>`
  }
  function profile() {
    const v = values(state.user)
    return `${intro('Một góc nhỏ về bạn', 'Hồ sơ hiển thị trong không gian học của riêng bạn.')}${form('profile', upload('avatar', v.avatar) + field('name', 'Tên hiển thị', v.name) + '<div class="field"><span class="field-label">Email tài khoản</span><div class="readonly">' + esc(state.user.email) + '</div></div>')}`
  }
  function settings() {
    const v = values(state.user)
    const timezone = select('timezone', 'Múi giờ', [['Asia/Ho_Chi_Minh', 'Việt Nam · UTC+7'], ['Asia/Tokyo', 'Nhật Bản · UTC+9'], ['UTC', 'UTC']], v.timezone)
    return `${intro('Thiết lập chung', 'Múi giờ dùng để nhóm ngày học và giữ nguyên thời điểm ôn đã lưu.')}${form('settings', timezone + '<div class="field"><span class="field-label">Ngôn ngữ giao diện</span><div class="readonly">Tiếng Việt</div></div>')}`
  }
  function studySettings() { return `${intro('Học theo cách của bạn', 'Thiết lập mặc định cho phiên mới. Phiên đang học giữ nguyên lựa chọn ban đầu.')}${form('study-settings', studyOptions(values(state.settings)), 'Lưu thiết lập mặc định')}` }
  function auth() {
    const kind = current.name
    const config = {
      login: ['Mừng bạn trở lại.', 'Tiếp tục hành trình tiếng Nhật của riêng bạn.', 'Đăng nhập'],
      register: ['Bắt đầu từ hôm nay.', 'Một tài khoản cho những điều bạn muốn nhớ.', 'Tạo tài khoản'],
      forgot: ['Quên mật khẩu?', 'Nhập email để nhận liên kết đặt lại mật khẩu.', 'Gửi yêu cầu'],
      'reset-password': ['Một mật khẩu mới.', 'Đặt mật khẩu mới rồi đăng nhập lại để tiếp tục.', 'Đặt lại mật khẩu'],
      'change-password': ['Bảo vệ góc học của bạn', 'Xác thực lại trước khi đổi mật khẩu.', 'Đổi mật khẩu'],
    }[kind]
    const v = values({ name: '', email: kind === 'login' ? 'demo@nihongo.test' : '', password: kind === 'login' ? 'demo1234' : '', confirm: '', current: '', terms: false })
    let fields = ''
    if (kind === 'register') fields += field('name', 'Tên của bạn', v.name)
    if (['login', 'register', 'forgot'].includes(kind)) fields += field('email', 'Email', v.email, 'email')
    if (kind === 'change-password') fields += field('current', 'Mật khẩu hiện tại · demo1234', v.current, 'password')
    if (kind !== 'forgot') fields += field('password', ['reset-password', 'change-password'].includes(kind) ? 'Mật khẩu mới' : 'Mật khẩu', v.password, 'password', 'Demo: ít nhất 8 ký tự. Không nhập mật khẩu thật.')
    if (['register', 'reset-password', 'change-password'].includes(kind)) fields += field('confirm', 'Nhập lại mật khẩu', v.confirm, 'password')
    if (kind === 'register') fields += `<div class="field"><label class="checkbox" for="terms"><input id="terms" name="terms" type="checkbox" aria-describedby="terms-error" ${v.terms ? 'checked' : ''}><span>Tôi đồng ý điều khoản và chính sách dữ liệu của bản demo.</span></label><p class="field-error" id="terms-error"></p>${button('terms', 'Xem điều khoản mẫu', 'text-link')}</div>`
    return `<div class="auth-logo" aria-hidden="true">日</div>${intro(config[0], config[1], 'NIHONGO CARDS')}${form(kind, fields, config[2])}${kind === 'login' ? `<div class="auth-footer">${link('forgot', 'Quên mật khẩu?', {}, '')}</div><div class="auth-footer">Bạn mới ở đây? ${link('register', 'Tạo tài khoản', {}, '')}</div>${link('discover', 'Khám phá trước khi đăng nhập →', {}, 'text-link')}<div class="demo-info">Tài khoản mẫu đã điền sẵn.<br>demo@nihongo.test / demo1234<br>Không gửi email hoặc xác thực thật.</div>` : kind === 'register' ? `<div class="auth-footer">Đã có tài khoản? ${link('login', 'Đăng nhập', {}, '')}</div>${notice('Đăng ký không cần xác minh email. Hoàn tất xong chuyển sang đăng nhập.')}` : ''}`
  }
  function emailSent() { return empty('Hãy kiểm tra hộp thư', 'Nếu email đủ điều kiện, bạn sẽ nhận được liên kết khôi phục. Demo không gửi email thật.', link('reset-password', 'Mở liên kết mẫu') + link('forgot', 'Gửi yêu cầu khác', {}, 'button secondary')) }
  function deleteAccount() { return `${intro('Trước khi bạn rời đi', 'Yêu cầu xóa tài khoản sẽ chặn sử dụng và bắt đầu xử lý dữ liệu riêng.', 'TÀI KHOẢN')}${notice('Sau khi được xử lý, thao tác không thể hoàn tác.', 'warning')}<ul class="help-list"><li>Xóa bộ thẻ riêng, ảnh riêng không còn dùng.</li><li>Xóa ghi chú và tiến độ học cá nhân.</li><li>Nội dung chính thức không bị xóa.</li></ul>${form('delete-account', field('current', 'Xác thực lại · mật khẩu demo1234', '', 'password') + '<div class="field"><label class="checkbox" for="confirmDelete"><input id="confirmDelete" type="checkbox" name="confirmDelete" aria-describedby="confirmDelete-error"><span>Tôi hiểu ảnh hưởng và muốn yêu cầu xóa tài khoản demo.</span></label><p class="field-error" id="confirmDelete-error"></p></div>', 'Tiếp tục xác nhận')}` }
  function deletionStatus() { return empty('Đã ghi nhận yêu cầu', 'Tài khoản demo đã ngừng sử dụng. Dữ liệu đang chờ xử lý; đây chưa phải thông báo đã xóa hoàn tất.', notice('Trạng thái mẫu: Đang xử lý. Bản production cần chính sách thời hạn và kênh hỗ trợ đã công bố.', 'warning') + button('reset-demo', 'Khôi phục dữ liệu demo', 'button secondary')) }
  function scenarioView() {
    if (ui.scenario === 'loading') return `<p class="field-help" role="status">Đang tải nội dung…</p><div class="skeleton heading"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>${button('retry', 'Hoàn tất tải mẫu', 'button secondary')}`
    if (ui.scenario === 'empty') return empty(current.name === 'library' ? 'Thư viện còn trống' : current.name === 'history' || current.name === 'progress' ? 'Hành trình đang bắt đầu' : 'Chưa có dữ liệu phù hợp', 'Chưa có nội dung để hiển thị trong tình huống mẫu này.', button('retry', 'Trở về dữ liệu mẫu') + link('deck-form', 'Tạo bộ thẻ riêng', {}, 'button secondary'))
    if (ui.scenario === 'network') return empty('Kết nối đang gián đoạn', 'Giữ lại bộ lọc và nội dung đã nhập. Kết nối lại để thử tiếp.', button('retry', 'Thử lại'))
    if (ui.scenario === 'expired') return empty('Đăng nhập lại nhé', 'Phiên đăng nhập đã hết hạn. Tiếp tục sau khi xác thực lại.', button('reauth', 'Đăng nhập lại'))
    if (ui.scenario === 'locked' || ui.locked) return empty('Tài khoản tạm bị khóa', 'Bạn chưa thể truy cập dữ liệu cá nhân. Hãy liên hệ hỗ trợ của sản phẩm.', button('guest', 'Tiếp tục với tư cách khách', 'button secondary'))
    if (ui.scenario === 'withdrawn') return empty('Nội dung đã được gỡ', 'Bộ hoặc thẻ này không còn được cấp để học. Tiến độ và ghi chú không bị xóa.', button('leave-content', 'Chọn bộ khác'))
    if (ui.scenario === 'expired-link' && ['reset-password', 'forgot', 'email-sent'].includes(current.name)) return empty('Liên kết không còn hiệu lực', 'Liên kết có thể đã hết hạn hoặc đã được sử dụng. Yêu cầu một liên kết mới để tiếp tục.', button('new-reset-link', 'Yêu cầu liên kết mới'))
    return ''
  }
  function conflictBanner() {
    if (ui.scenario !== 'conflict') return ''
    const learning = ['study', 'answer', 'paused'].includes(current.name)
    return notice(learning ? `Phiên đang được mở trên thiết bị khác. Chuyển quyền học trước khi tiếp tục.${button('takeover', 'Chuyển phiên sang thiết bị này', 'text-link')}` : `Có bản mới từ thiết bị khác. Nội dung bạn nhập được giữ lại.${button('use-latest', 'Dùng bản mới nhất', 'text-link')}${button('merge', 'Giữ bản nhập để hợp nhất', 'text-link')}`, 'warning')
  }
  const views = { home, discover, library, deck: deckView, 'owned-deck': deckView, 'deck-form': deckForm, 'deck-edit': deckForm, cards: manageCards, 'card-form': cardForm, 'card-edit': cardForm, preview, 'session-config': config, study, answer: study, trial: study, paused, result: () => results(false), 'trial-result': () => results(true), note, progress, history, 'deck-progress': deckProgress, personal, profile, settings, 'study-settings': studySettings, login: auth, register: auth, forgot: auth, 'reset-password': auth, 'change-password': auth, 'email-sent': emailSent, 'delete-account': deleteAccount, 'deletion-status': deletionStatus }
  function routeParams(name) {
    if (['owned-deck', 'deck-edit', 'cards', 'card-form'].includes(name)) return { id: 'mine' }
    if (name === 'card-edit') return { id: 'mine', card: 'my-0' }
    if (name === 'library') return {}
    return ['deck', 'deck-progress', 'session-config', 'preview', 'note'].includes(name) ? { id: 'n5' } : {}
  }
  function review() {
    const groups = [...new Set(routes.map(r => r[2]))]
    $('#review').className = `review ${ui.reviewOpen ? 'is-open' : ''}`
    $('#review').innerHTML = `<button class="mobile-review" type="button" data-action="toggle-review" aria-expanded="${ui.reviewOpen}" aria-controls="review-panel" ${web ? 'aria-label="Review mockup"' : ''}>${web ? '' : `<span>Nihongo Cards · ${routes.length} màn</span>`}<span>${ui.reviewOpen ? 'Đóng −' : 'Review ＋'}</span></button><div class="review-body" id="review-panel">${web ? '<p>Chọn màn hình và tình huống để review.</p>' : '<div class="review-brand"><span class="brand-glyph">日</span>Nihongo Cards</div><p>Mobile MVP / Bản thiết kế tương tác<br>Chọn màn hình và tình huống để review.</p>'}<label class="review-label" for="scenario">TÌNH HUỐNG XEM TRƯỚC</label><select id="scenario">${scenarios.map(([v, t]) => `<option value="${v}" ${ui.scenario === v ? 'selected' : ''}>${t}</option>`).join('')}</select><p class="review-footer">Tình huống áp dụng màn hiện tại. “Lưu thất bại” xuất hiện khi thực hiện thao tác lưu; link hết hạn áp dụng luồng mật khẩu.</p><div class="review-buttons">${button('guest', 'Xem khách', '')}${button('demo-user', 'Người học', '')}</div><div class="review-buttons">${button('reset-demo', '↻ Reset dữ liệu mẫu', '')}</div>${groups.map(group => `<details open><summary>${group}</summary><nav class="review-links" aria-label="${group}">${routes.filter(r => r[2] === group).map(([name, title]) => `<a href="${href(name, routeParams(name))}" ${current.name === name ? 'aria-current="page"' : ''}>${esc(title)}</a>`).join('')}</nav></details>`).join('')}<div class="review-footer">Tải lại trang để khôi phục dữ liệu mẫu.<br>Chỉ nhập thông tin demo.</div></div>`
  }
  function bottomNav() {
    const active = ['history', 'deck-progress'].includes(current.name) ? 'progress' : current.name
    const items = web && !state.signedIn
      ? [['discover', '⌕', 'Khám phá'], ['login', '→', 'Đăng nhập']]
      : [['home', '⌂', 'Trang chủ'], ['discover', '⌕', 'Khám phá'], ['library', '▤', 'Thư viện'], ['progress', '↗', 'Tiến độ'], ['personal', '☺', 'Cá nhân']]
    return `<nav class="bottom-nav" aria-label="Điều hướng chính">${items.map(([name, icon, title]) => `<a href="${href(name)}" ${active === name ? 'aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon}</span>${title}</a>`).join('')}</nav>`
  }
  function backRoute() {
    const n = current.name
    if (n === 'preview') return null
    if (['login', 'register', 'forgot', 'email-sent', 'reset-password'].includes(n)) return ['login', 'discover'].includes(n) ? ['discover', {}] : [n === 'reset-password' ? 'email-sent' : 'login', {}]
    if (n === 'card-form' || n === 'card-edit') return ['cards', { id: id() }]
    if (['cards', 'deck-edit'].includes(n)) return ['owned-deck', { id: id() }]
    if (['deck', 'owned-deck', 'deck-form'].includes(n)) return [state.signedIn ? 'library' : 'discover', {}]
    if (n === 'note') return [current.params.get('from') === 'study' ? 'answer' : 'deck', { id: id() }]
    if (['profile', 'settings', 'study-settings', 'change-password', 'delete-account'].includes(n)) return ['personal', {}]
    if (['history', 'deck-progress'].includes(n)) return ['progress', {}]
    if (n === 'session-config') return [deck().owned ? 'owned-deck' : 'deck', { id: id() }]
    return ['home', {}]
  }
  function render(focus = false) {
    current = route()
    const title = routes.find(r => r[0] === current.name)[1]
    const gate = !state.signedIn && !publicRoutes.has(current.name)
    const top = ['home', 'discover', 'library', 'progress', 'personal'].includes(current.name)
    const fullStudy = ['study', 'answer', 'trial'].includes(current.name)
    let content = scenarioView()
    if (!content && gate) content = empty('Góc học này dành cho bạn', 'Đăng nhập để lưu thư viện, ghi chú và tiến độ học.', button('login-gate', 'Đăng nhập') + link('discover', 'Khám phá trước', {}, 'button secondary'))
    if (!content) content = views[current.name]()
    const back = backRoute()
    const header = top ? '' : current.name === 'preview' ? `<header class="top-nav">${button('preview-back', '‹', 'back', 'aria-label="Quay lại"')}<h1>Xem trước thẻ</h1></header>` : fullStudy ? `<header class="top-nav">${button('pause', '×', 'back', 'aria-label="Tạm dừng hoặc thoát học thử"')}<h1>${current.name === 'trial' ? 'Học thử' : 'Khoảng học của bạn'}</h1></header>` : heading(title, back[0], back[1])
    const main = `${header}<main class="screen" id="screen-content" tabindex="-1"><div class="content">${!gate && !scenarioView() ? conflictBanner() : ''}${ui.scenario === 'saving' ? '<div class="pending" role="status">Đang lưu… Vui lòng chờ xác nhận.</div>' : ''}${content}</div></main>`
    if (web) {
      $('#app').dataset.route = current.name
      $('.web-brand').setAttribute('href', url(state.signedIn ? 'home' : 'discover'))
    }
    $('#app').innerHTML = web ? `${fullStudy ? '' : bottomNav()}${main}` : `${main}${top || ['history', 'deck-progress'].includes(current.name) ? bottomNav() : ''}`
    if (ui.scenario === 'saving') $('#app').querySelectorAll('button,input,select,textarea').forEach(e => { e.disabled = true })
    if (current.name === 'answer' && state.session && !state.session.completed) state.session.flipped = true
    review()
    paintErrors()
    if (focus) $('#screen-content').focus({ preventScroll: true })
    document.title = `${title} · Nihongo Cards mockup`
  }
  function capture() {
    const f = $('#app form[data-form]')
    if (!f || f.dataset.form === 'filter') return
    const data = Object.fromEntries(new FormData(f))
    for (const k of ['cover', 'image', 'avatar']) if (ui.drafts[draftKey()]?.[k] !== undefined) data[k] = ui.drafts[draftKey()][k]
    ui.drafts[draftKey()] = data
  }
  function navigate(target, allowDirty = false) {
    if (ui.busy) return toast('Đang chờ xác nhận lưu.')
    if (target === location.hash) { render(); return }
    if (ui.dirty && !allowDirty) return confirmDialog('Rời khi chưa lưu?', 'Những thay đổi chưa được xác nhận sẽ bị bỏ. Bạn có thể quay lại để tiếp tục chỉnh sửa.', 'Bỏ thay đổi & rời đi', () => { delete ui.drafts[draftKey()]; ui.dirty = false; ui.errors = {}; navigate(target, true) })
    ui.dirty = false; ui.errors = {}; ui.reviewOpen = false
    if (!target.includes('scenario=')) ui.scenario = 'normal'
    location.hash = target.slice(1)
  }
  const go = (name, params = {}, allowDirty = false) => navigate(url(name, params), allowDirty)
  function toast(message) { clearTimeout(ui.toastTimer); $('#toast').textContent = message; $('#toast').hidden = false; ui.toastTimer = setTimeout(() => { $('#toast').hidden = true }, 3800) }
  function confirmDialog(title, message, cta, action, dangerous = false) {
    const dialog = $('#dialog')
    ui.modalAction = action
    dialog.innerHTML = `<h2 id="dialog-title">${esc(title)}</h2><p>${esc(message)}</p><div class="actions">${button('confirm-modal', esc(cta), `button ${dangerous ? 'danger' : ''}`)}${button('cancel-modal', 'Quay lại', 'button outline')}</div>`
    if (!dialog.open) dialog.showModal()
    dialog.querySelector('[data-action="cancel-modal"]').focus()
  }
  function paintErrors() {
    $('#app').querySelectorAll('.field-error').forEach(el => { el.textContent = '' })
    $('#app').querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'))
    for (const [key, message] of Object.entries(ui.errors)) {
      const el = document.getElementById(`${key}-error`)
      if (el) el.textContent = message
      const input = document.getElementById(key)
      if (input) input.setAttribute('aria-invalid', 'true')
    }
  }
  function showErrors(errors) {
    ui.errors = errors; paintErrors()
    const first = Object.keys(errors)[0]
    if (first) document.getElementById(first)?.focus()
    return !!first
  }
  async function commit(action) {
    if (ui.busy) return
    if (ui.imagePending) return toast('Đang kiểm tra ảnh. Chờ ảnh xem trước rồi lưu nhé.')
    if (ui.scenario === 'conflict') return toast('Giải quyết bản mới từ thiết bị khác trước khi lưu.')
    if (['saving', 'network', 'expired', 'locked', 'withdrawn'].includes(ui.scenario)) return toast('Thao tác chưa được xác nhận trong tình huống này.')
    const previousRoute = location.hash
    ui.busy = true
    const f = $('#form-feedback')
    if (f) f.innerHTML = '<p class="pending" role="status">Đang lưu…</p>'
    $('#app').querySelectorAll('button[type=submit],button[data-action=rate],button[data-action=trial-next]').forEach(e => { e.disabled = true })
    await new Promise(resolve => setTimeout(resolve, 350))
    ui.busy = false
    if (ui.scenario === 'save-error') {
      if (f) f.innerHTML = '<p class="notice error" role="alert">Chưa lưu được thay đổi. Nội dung vẫn được giữ. Chọn “Bình thường” trong công cụ review rồi thử lại.</p>'
      toast('Chưa lưu được. Hãy thử lại; thẻ chưa chuyển tiếp.')
      $('#app').querySelectorAll('button:disabled').forEach(e => { e.disabled = false })
      return
    }
    delete ui.drafts[draftKey()]; ui.dirty = false; ui.errors = {}
    action()
    if (location.hash === previousRoute) render()
  }
  function logout() {
    const returnTo = state.returnTo
    state = M.freshState(); state.signedIn = false; state.returnTo = returnTo
    state.notes = {}; state.events = []; state.history = []; state.session = null
    state.decks = state.decks.filter(d => !d.owned).map(d => ({ ...d, enrolled: false }))
    ui.drafts = {}; ui.dirty = false; ui.previewCard = null; ui.scenario = 'normal'; ui.locked = false; ui.reauth = false
    go('discover', {}, true); render()
  }
  function submit(kind, f) {
    const data = Object.fromEntries(new FormData(f))
    if (kind === 'filter') {
      go(current.name, Object.fromEntries(Object.entries({ scope: current.params.get('scope') || '', ...data }).filter(([, v]) => v)))
      return
    }
    capture()
    if (Object.keys(ui.errors).some(k => ['cover', 'image', 'avatar'].includes(k))) return paintErrors()
    if (['login', 'register', 'forgot', 'reset-password', 'change-password'].includes(kind)) {
      if (showErrors(M.validateAuth(kind, data))) return
      if (kind === 'login' && !((data.email === 'demo@nihongo.test' && data.password === 'demo1234') || (ui.registeredEmail && data.email === ui.registeredEmail && data.password === ui.registeredPassword))) return showErrors({ password: 'Dùng tài khoản demo đã điền sẵn hoặc tài khoản vừa đăng ký giả lập.' })
      return commit(() => {
        if (kind === 'register') { ui.registeredEmail = data.email; ui.registeredName = data.name.trim(); ui.registeredPassword = data.password; go('login'); toast('Đã tạo tài khoản mẫu. Bạn có thể đăng nhập ngay.'); return }
        if (kind === 'login') {
          const returnTo = state.returnTo || url('home')
          if (!ui.reauth) state = M.freshState()
          state.signedIn = true; ui.reauth = false; state.returnTo = ''
          if (data.email === ui.registeredEmail) { state.user.name = ui.registeredName; state.user.email = ui.registeredEmail; state.decks = state.decks.filter(d => !d.owned).map(d => ({ ...d, enrolled: false })); state.events = []; state.notes = {} }
          ui.scenario = 'normal'; navigate(returnTo, true); toast('Đã đăng nhập vào không gian demo.'); return
        }
        if (kind === 'forgot') { go('email-sent'); return }
        state.returnTo = ''; logout(); go('login'); toast('Đã cập nhật mật khẩu giả lập. Đăng nhập lại bằng tài khoản demo.');
      })
    }
    if (kind === 'deck') {
      data.cover = ui.drafts[draftKey()]?.cover ?? (current.name === 'deck-edit' ? deck().cover : '')
      if (showErrors(M.validateDeck(data))) return
      const editId = current.name === 'deck-edit' ? deck().id : undefined
      return commit(() => { const d = M.saveDeck(state, data, editId); if (!d) return toast('Bộ không còn được phép chỉnh sửa.'); go('cards', { id: d.id }); toast('Đã lưu bộ riêng. Thêm những thẻ đầu tiên nhé.') })
    }
    if (kind === 'card') {
      data.image = ui.drafts[draftKey()]?.image ?? (current.name === 'card-edit' ? card().image : '')
      if (showErrors(M.validateCard(data))) return
      const deckId = deck().id, cardId = current.name === 'card-edit' ? card().id : undefined
      return commit(() => { const c = M.saveCard(state, deckId, data, cardId); if (!c) return toast('Thẻ không còn được phép chỉnh sửa.'); ui.previewCard = null; go('cards', { id: deckId }); toast('Đã lưu thẻ. Tiến độ trước đó được giữ nguyên.') })
    }
    if (kind === 'start' || kind === 'study-settings') {
      const settings = { front: data.front, reading: data.reading, order: data.order, count: Number(data.count) }
      if (kind === 'study-settings') return commit(() => { state.settings = settings; go('personal'); toast('Đã lưu thiết lập học mặc định.') })
      const mode = current.params.get('mode') || 'new', deckId = deck().id
      const start = () => commit(() => { const session = M.startSession(state, deckId, mode, settings); if (!session) return toast('Không có thẻ phù hợp với chế độ đã chọn.'); go('study', { id: deckId }) })
      if (state.session && !state.session.completed) return confirmDialog('Bắt đầu phiên mới?', 'Kết thúc phiên đang dở. Các lượt đã xác nhận vẫn được giữ.', 'Kết thúc & học phiên mới', start)
      return start()
    }
    if (kind === 'note') {
      if ((data.note || '').length > 5000) return showErrors({ note: 'Ghi chú tối đa 5.000 ký tự.' })
      const cardId = card().id
      return commit(() => { state.notes[cardId] = data.note.trim(); const studyBack = current.params.get('from') === 'study'; go(studyBack ? 'answer' : deck().owned ? 'owned-deck' : 'deck', { id: id() }); toast('Đã lưu ghi chú của riêng bạn.') })
    }
    if (kind === 'profile') {
      if (!data.name?.trim() || data.name.trim().length > 100) return showErrors({ name: 'Tên cần từ 1 đến 100 ký tự.' })
      const image = ui.drafts[draftKey()]?.avatar ?? state.user.avatar
      return commit(() => { state.user.name = data.name.trim(); state.user.avatar = image; go('personal'); toast('Đã lưu hồ sơ.') })
    }
    if (kind === 'settings') return commit(() => { state.user.timezone = data.timezone; go('personal'); toast('Đã lưu thiết lập chung.') })
    if (kind === 'delete-account') {
      const errors = {}
      if (data.current !== 'demo1234') errors.current = 'Dùng mật khẩu demo1234 để xác thực lại.'
      if (!data.confirmDelete) errors.confirmDelete = 'Cần xác nhận đã hiểu ảnh hưởng.'
      if (showErrors(errors)) return
      return confirmDialog('Yêu cầu xóa tài khoản?', 'Tài khoản mẫu sẽ ngừng sử dụng. Bộ riêng, ghi chú và tiến độ nằm trong phạm vi xử lý xóa.', 'Gửi yêu cầu xóa', () => commit(() => { logout(); go('deletion-status', {}, true) }), true)
    }
  }
  const actions = {
    'skip-to-content': () => $('#screen-content').focus(),
    'toggle-review': () => { ui.reviewOpen = !ui.reviewOpen; review(); $('[data-action="toggle-review"]').focus() },
    'cancel-modal': () => { $('#dialog').close(); ui.modalAction = null },
    'confirm-modal': () => { const fn = ui.modalAction; ui.modalAction = null; $('#dialog').close(); fn?.() },
    'terms': () => confirmDialog('Điều khoản mẫu', 'Đây là mockup cục bộ, không thu thập hoặc gửi dữ liệu. Chỉ nhập thông tin giả. Điều khoản và thời hạn xóa dữ liệu production phải được chốt trước phát hành.', 'Đã hiểu', () => {}),
    'login-gate': () => { state.returnTo = location.hash; go('login') },
    'reauth': () => { const params = Object.fromEntries(current.params); delete params.scenario; state.returnTo = url(current.name, params); ui.reauth = true; ui.scenario = 'normal'; state.signedIn = false; go('login', {}, true) },
    'retry': () => { ui.scenario = 'normal'; syncScenario(); render() },
    'new-reset-link': () => { ui.scenario = 'normal'; go('forgot') },
    'leave-content': () => { state.session = null; go('discover') },
    'guest': () => { if (ui.dirty) return confirmDialog('Chuyển sang khách?', 'Thay đổi chưa lưu sẽ bị bỏ. Dữ liệu riêng trong phiên demo sẽ được xóa khỏi bộ nhớ.', 'Chuyển sang khách', logout); logout() },
    'demo-user': () => { const run = () => { state = M.freshState(); ui.dirty = false; ui.drafts = {}; ui.scenario = 'normal'; ui.locked = false; go('home', {}, true); render() }; if (ui.dirty) return confirmDialog('Mở người học mẫu?', 'Thay đổi chưa lưu sẽ bị bỏ.', 'Mở người học mẫu', run); run() },
    'reset-demo': () => confirmDialog('Bắt đầu lại bản demo?', 'Toàn bộ thay đổi mẫu sẽ được thay bằng dữ liệu ban đầu.', 'Reset dữ liệu mẫu', () => { state = M.freshState(); Object.assign(ui, { drafts: {}, image: {}, dirty: false, scenario: 'normal', locked: false, previewCard: null, registeredEmail: '', registeredName: '', registeredPassword: '' }); go('home', {}, true); render(); toast('Đã khôi phục dữ liệu mẫu.') }),
    'try': () => { const s = M.startSession(state, deck().id, 'trial', { ...state.settings, count: 5 }); if (!s) return toast('Không có thẻ để học thử.'); go('trial', { id: deck().id }) },
    'enroll': el => {
      const deckId = el.dataset.deck || deck().id
      if (!state.signedIn) { state.returnTo = url('deck', { id: deckId }); go('login'); toast('Đăng nhập để thêm bộ vào thư viện.'); return }
      commit(() => { M.setEnrollment(state, deckId, true); go('deck', { id: deckId }); toast('Đã thêm bộ vào thư viện. Tiến độ cũ được giữ.') })
    },
    'remove-deck': () => confirmDialog('Gỡ khỏi thư viện?', 'Bộ sẽ ngừng xuất hiện trong danh sách ôn. Tiến độ và ghi chú được giữ để khôi phục khi thêm lại.', 'Gỡ bộ', () => commit(() => { M.setEnrollment(state, id(), false); go('library'); toast('Đã gỡ bộ khỏi thư viện.') })),
    'archive-deck': () => confirmDialog('Lưu trữ bộ riêng?', 'Bộ ngừng tham gia phiên học mới. Tiến độ được giữ lại và bạn có thể khôi phục sau.', 'Lưu trữ', () => commit(() => { M.archiveDeck(state, id(), true); go('library', { scope: 'archived' }) })),
    'restore-deck': () => commit(() => { M.archiveDeck(state, id(), false); toast('Đã khôi phục bộ. Thẻ lưu trữ riêng vẫn giữ nguyên.') }),
    'remove-card': el => { const cardId = el.dataset.card; const learned = state.events.some(e => e.cardId === cardId); confirmDialog(learned ? 'Lưu trữ thẻ đã học?' : 'Xóa thẻ này?', learned ? 'Thẻ ngừng tham gia phiên mới. Tiến độ vẫn được giữ.' : 'Thẻ chưa có lượt học sẽ bị xóa vĩnh viễn khỏi dữ liệu demo.', learned ? 'Lưu trữ thẻ' : 'Xóa thẻ', () => commit(() => { M.removeCard(state, id(), cardId); toast(learned ? 'Đã lưu trữ thẻ.' : 'Đã xóa thẻ chưa học.') }), !learned) },
    'restore-card': el => commit(() => { const c = deck().cards.find(c => c.id === el.dataset.card); if (c) c.archived = false; toast('Đã khôi phục thẻ.') }),
    'reset-progress': () => confirmDialog('Học lại từ đầu?', `${M.progress(state, deck()).total} thẻ sẽ được đưa về chu kỳ học mới. Phiên liên quan kết thúc. Ghi chú và lịch sử trước đó vẫn được giữ.`, 'Đặt lại tiến độ', () => commit(() => { M.resetProgress(state, id()); toast('Đã đặt lại tiến độ của bộ này.') }), true),
    'flip': () => { M.flip(state); if (current.name === 'trial') render(); else go('answer', { id: state.session.deckId }) },
    'hint': () => { if (state.session) state.session.hint = true; render() },
    'rate': el => commit(() => { const s = state.session; if (!M.rate(state, Number(el.dataset.rating))) return; go(s.completed ? 'result' : 'study', { id: s.deckId }); if (!s.completed) render() }),
    'trial-next': () => commit(() => { const s = state.session; M.rate(state, 2); if (s.completed) go('trial-result', { id: s.deckId }); else render() }),
    'pause': () => {
      if (current.name === 'trial') return confirmDialog('Kết thúc học thử?', 'Lượt thử không lưu tiến độ. Bạn có thể bắt đầu lại bất cứ lúc nào.', 'Kết thúc lượt thử', () => { const d = state.session?.deckId || id(); state.session = null; go('deck', { id: d }) })
      if (state.session && !state.session.completed) state.session.paused = true
      go('paused')
    },
    'resume': () => { const s = state.session; if (!s || s.completed) return go('result'); s.paused = false; go(s.mode === 'trial' ? 'trial' : s.flipped ? 'answer' : 'study', { id: s.deckId }) },
    'preview-draft': () => { capture(); const d = ui.drafts[draftKey()]; d.image = d.image ?? (current.name === 'card-edit' ? card().image : ''); if (showErrors(M.validateCard(d))) return; ui.previewCard = { ...d }; ui.previewBack = location.hash; ui.previewHint = false; ui.dirty = false; go('preview', { id: id(), draft: '1' }, true) },
    'preview-back': () => { const target = ui.previewBack || url(deck().owned ? 'cards' : 'deck', { id: id() }); ui.previewHint = false; navigate(target, true) },
    'preview-flip': () => { const params = Object.fromEntries(current.params); params.side = params.side === 'back' ? 'front' : 'back'; go('preview', params, true) },
    'preview-hint': () => { ui.previewHint = true; render() },
    'remove-image': el => { capture(); const k = el.dataset.key; ui.drafts[draftKey()][k] = ''; delete ui.errors[k]; ui.dirty = true; render() },
    'delete-note': () => confirmDialog('Xóa ghi chú riêng?', 'Nội dung thẻ gốc và tiến độ học không thay đổi.', 'Xóa ghi chú', () => commit(() => { delete state.notes[card().id]; go('deck', { id: id() }); toast('Đã xóa ghi chú riêng.') }), true),
    'logout': () => confirmDialog('Đăng xuất khỏi thiết bị?', 'Dữ liệu riêng trong bộ nhớ demo sẽ được xóa khỏi thiết bị. Không mô phỏng đăng xuất tất cả thiết bị.', 'Đăng xuất', logout),
    'takeover': () => { ui.scenario = 'normal'; syncScenario(); render(); toast('Đã chuyển quyền học giả lập sang thiết bị này.') },
    'use-latest': () => { delete ui.drafts[draftKey()]; ui.dirty = false; ui.scenario = 'normal'; syncScenario(); render(); toast('Đã tải bản mẫu mới nhất.') },
    'merge': () => { capture(); ui.scenario = 'normal'; ui.dirty = true; syncScenario(); render(); toast('Bản nhập được giữ để bạn hợp nhất và lưu lại.') },
  }
  function syncScenario() {
    const params = Object.fromEntries(current.params)
    if (ui.scenario === 'normal') delete params.scenario
    else params.scenario = ui.scenario
    window.history.replaceState(null, '', url(current.name, params)); current = route()
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-action]')
    if (b) { if (b.disabled) return; e.preventDefault(); if (ui.busy && !['cancel-modal', 'toggle-review', 'skip-to-content'].includes(b.dataset.action)) return; actions[b.dataset.action]?.(b); return }
    const a = e.target.closest('a[href^="#/"]')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (a.closest('.review-links')) { ui.previewCard = null; ui.previewBack = '' }
    navigate(a.getAttribute('href'))
  })
  document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); if (!ui.busy) submit(f.dataset.form, f) })
  document.addEventListener('input', e => { if (e.target.closest('#app form') && e.target.closest('form').dataset.form !== 'filter') { capture(); ui.dirty = true } })
  document.addEventListener('change', async e => {
    if (e.target.id === 'scenario') {
      if (ui.busy) return
      capture(); ui.scenario = e.target.value; ui.errors = {}; syncScenario(); render()
      $('#scenario').focus()
      return
    }
    if (e.target.closest('form[data-form="filter"]')) { submit('filter', e.target.closest('form')); return }
    if (!e.target.dataset.image) return
    const input = e.target, f = input.files[0]
    if (!f) return
    const key = input.dataset.image, formKey = draftKey()
    ui.imagePending = true
    try {
      let error = M.validateImage(f)
      if (!error) error = M.validateImage(f, new Uint8Array(await f.slice(0, 12).arrayBuffer()))
      if (formKey !== draftKey()) return
      if (error) { ui.errors[key] = error; paintErrors(); input.value = ''; return }
      const image = URL.createObjectURL(f)
      try { const probe = new Image(); probe.src = image; await probe.decode() } catch { URL.revokeObjectURL(image); ui.errors[key] = 'Không đọc được nội dung ảnh.'; paintErrors(); return }
      if (formKey !== draftKey()) { URL.revokeObjectURL(image); return }
      capture(); ui.drafts[formKey][key] = image; delete ui.errors[key]; ui.dirty = true; render()
    } catch { ui.errors[key] = 'Không đọc được tệp ảnh. Hãy chọn lại.'; paintErrors() }
    finally { ui.imagePending = false }
  })
  $('#dialog').addEventListener('close', () => { ui.modalAction = null })
  window.addEventListener('hashchange', () => {
    const next = route()
    if (ui.busy) { window.history.replaceState(null, '', url(current.name, Object.fromEntries(current.params))); return }
    if (ui.dirty) {
      const target = location.hash
      window.history.replaceState(null, '', url(current.name, Object.fromEntries(current.params)))
      confirmDialog('Rời khi chưa lưu?', 'Nội dung đang nhập chưa được lưu. Bạn muốn bỏ thay đổi?', 'Bỏ thay đổi', () => { delete ui.drafts[draftKey()]; ui.dirty = false; navigate(target, true) })
      return
    }
    current = next; ui.scenario = current.params.get('scenario') || 'normal'; ui.errors = {}
    if (formRoutes.has(current.name) && ui.drafts[draftKey()]) ui.dirty = true
    if (current.name === 'study' && state.session?.paused) state.session.paused = false
    render(true)
  })
  window.addEventListener('beforeunload', e => { if (ui.dirty || ui.busy) { e.preventDefault(); e.returnValue = '' } })
  ui.scenario = current.params.get('scenario') || 'normal'
  render()
  // A small read-only surface for the local DOM regression checks.
  window.NihongoMockup = { routes: routes.map(([name]) => name), getState: () => JSON.parse(JSON.stringify(state)), getScenario: () => ui.scenario }
})()
