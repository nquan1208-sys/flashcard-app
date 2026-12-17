/* Browser-only views and interactions shared by the standalone prototypes. */
;(function () {
  'use strict'
  const M = window.Mock
  const web = document.body.classList.contains('learner-web')
  const preferences = window.WireLanguages('learner')
  const { t: translate } = preferences
  let state = M.freshState()
  const deckTitle = deck => preferences.locale === 'en' && !deck.owned ? deck.titleEn || deck.title : deck.title
  const localizedDeck = (deck, key) => {
    const value = preferences.locale === 'en' && !deck.owned ? deck[key + 'En'] : deck[key]
    return value ? esc(value) : deck[key] && !deck.owned
      ? `<span lang="vi">${esc(deck[key])}</span> ${preferences.fallback('vi')}` : ''
  }
  const localizedMeaning = card => {
    const answer = M.localizedCard(card, preferences.locale)
    return `<span lang="${answer.language}">${esc(answer.meaning)}</span>${preferences.fallback(answer.language)}`
  }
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
  function heading(title, back, values, flags) { return `<header class="top-nav"><a class="back" href="${href(back, values)}" aria-label="${translate("Quay lại")}">‹</a><h1>${esc(title)}</h1>${flags ? languagePicker(true) : ''}</header>` }
  function intro(title, text, eyebrow = '') { return `<div class="page-intro">${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}</div>` }
  function empty(title, text, cta = link('discover', translate("Khám phá bộ thẻ"))) { return `<div class="empty"><div class="empty-symbol" aria-hidden="true">あ</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${cta}</div>` }
  const field = (key, label, value = '', type = 'text', help = '') => `<div class="field"><label for="${key}">${label}</label>${type === 'textarea' ? `<textarea id="${key}" name="${key}" rows="3" aria-describedby="${key}-error">${esc(value)}</textarea>` : `<input id="${key}" name="${key}" type="${type}" value="${esc(value)}" ${type === 'password' ? 'autocomplete="off"' : ''} aria-describedby="${key}-error">`}<p class="field-error" id="${key}-error"></p>${help ? `<p class="field-help">${help}</p>` : ''}</div>`
  const select = (key, label, options, value) => `<div class="field"><label for="${key}">${label}</label><select id="${key}" name="${key}" aria-describedby="${key}-error">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(value) === String(v) ? 'selected' : ''}>${esc(preferences.t(t))}</option>`).join('')}</select><p class="field-error" id="${key}-error"></p></div>`
  const levels = ['N5', 'N4', 'N3', 'N2', 'N1'].map(x => [x, x])
  const topics = ['Trường học', 'Công việc', 'Đời sống'].map(x => [x, x])
  const draftKey = () => `${current.name}:${id()}:${current.params.get('card') || ''}`
  const values = defaults => ({ ...defaults, ...ui.drafts[draftKey()] })
  function form(kind, fields, submit = translate("Lưu thay đổi"), extra = '') {
    return `<form class="form" data-form="${kind}" novalidate>${fields}<div id="form-feedback" aria-live="polite"></div><button class="button" type="submit">${submit}</button>${extra}</form>`
  }
  function upload(key, image) {
    return `<div class="field upload"><label for="${key}">${translate("Ảnh")} <span>${translate("· không bắt buộc")}</span></label>${image ? `<img src="${esc(image)}" alt="${translate("Ảnh xem trước")}">` : ''}<input id="${key}" type="file" data-image="${key}" accept="image/jpeg,image/png,image/webp" aria-describedby="${key}-error"><p id="${key}-error" class="field-error"></p><p class="field-help">${translate("JPEG, PNG, WebP · tối đa 5 MB · chỉ xem trước trên máy.")}</p>${image ? button('remove-image', translate("Gỡ ảnh"), 'text-link', `data-key="${key}"`) : ''}</div>`
  }
  function avatar(className = 'avatar') { return state.user.avatar ? `<img class="${className}" src="${esc(state.user.avatar)}" alt="${translate("Ảnh đại diện")}">` : `<span class="${className}" aria-hidden="true">${esc(state.user.name.split(' ').map(x => x[0]).slice(-2).join(''))}</span>` }
  function deckItem(d) {
    const p = M.progress(state, d)
    return `<a class="deck-item" href="${href(d.owned ? 'owned-deck' : 'deck', { id: d.id })}"><span class="deck-thumb">${d.cover ? `<img src="${esc(d.cover)}" alt="">` : '学'}</span><div class="deck-info"><span class="pill">${esc(d.level)}</span> ${d.owned ? ('<span class="pill gray">' + translate("Riêng tư") + '</span>') : ('<span class="pill green">' + translate("Chính thức") + '</span>')}<h3>${localizedDeck(d, 'title')}</h3><p>${p.total} ${translate("thẻ ·")} ${esc(translate(d.topic))}${state.signedIn && d.enrolled ? ` · ${p.due} ${translate("đến hạn")}` : ''}</p>${state.signedIn && d.enrolled ? `${progressBar(p.learned, p.total)}<p>${p.learned}/${p.total} ${translate("thẻ đã học")}</p>` : ''}</div><span class="deck-arrow" aria-hidden="true">›</span></a>`
  }
  function tabs(scope) { return `<div class="tabs">${[['library', translate("Đang học")], ['mine', translate("Tự tạo")], ['archived', translate("Lưu trữ")]].map(([v, t]) => `<a href="${href('library', { scope: v })}" ${scope === v ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>` }
  function filters() {
    return `<form data-form="filter"><div class="search"><span aria-hidden="true">⌕</span><input name="query" type="search" value="${esc(current.params.get('query') || '')}" placeholder="${translate("Tìm bộ thẻ bạn muốn học…")}" aria-label="${translate("Tìm bộ thẻ")}"><button class="icon-button" aria-label="${translate("Tìm kiếm")}" type="submit">→</button></div><div class="filter-row"><select name="level" aria-label="${translate("Lọc cấp độ")}"><option value="">${translate("Tất cả cấp độ")}</option>${levels.map(([v]) => `<option ${current.params.get('level') === v ? 'selected' : ''}>${v}</option>`).join('')}</select><select name="topic" aria-label="${translate("Lọc chủ đề")}"><option value="">${translate("Tất cả chủ đề")}</option>${topics.map(([v]) => `<option value="${esc(v)}" ${current.params.get('topic') === v ? 'selected' : ''}>${translate(v)}</option>`).join('')}</select></div></form>`
  }
  function home() {
    const stats = M.stats(state)
    const dueDeck = state.decks.find(d => M.progress(state, d).due > 0)
    const reviewAction = dueDeck
      ? link('session-config', `${translate("Ôn")} ${M.progress(state, dueDeck).due} ${translate("thẻ ·")} ${localizedDeck(dueDeck, 'title')}`, { id: dueDeck.id, mode: 'review' })
      : link('discover', translate("Khám phá bộ thẻ"))
    const session = state.session && !state.session.completed && state.session.mode !== 'trial' ? state.session : null
    const enrolled = state.decks.filter(d => d.enrolled && !d.archived && !d.withdrawn)

    return `<header class="greeting"><div><p>${translate("Chào")} ${esc(state.user.name)}</p><h1>${translate("Trang chủ")}</h1></div>
      <a href="${href('personal')}" aria-label="${translate("Cá nhân")}">${avatar()}</a></header>
      <div class="home-overview"><section class="hero">
        <h2>${stats.due ? `${stats.due} ${translate("thẻ đến hạn")}` : translate("Chưa có thẻ đến hạn")}</h2>
        ${reviewAction}
      </section>
      ${session ? `<section class="resume"><h2>${translate("Phiên đang dở")}</h2><p>${localizedDeck(M.deckById(state, session.deckId), 'title')} · ${session.index}/${session.cards.length} ${translate("thẻ đã hoàn thành")}</p>${button('resume', translate("Tiếp tục học"), 'text-link')}</section>` : ''}
      <div class="stats-row">
        <div class="stat"><strong>${stats.streak}</strong><small>${translate("Ngày liên tiếp")}</small></div>
        <div class="stat"><strong>${stats.learned}</strong><small>${translate("Thẻ đã học")}</small></div>
        <div class="stat"><strong>${stats.today}</strong><small>${translate("Lượt hôm nay")}</small></div>
      </div></div>
      <div class="section-title"><h2>${translate("Bộ đang học")}</h2>${link('library', translate("Xem thư viện"), {}, 'text-link')}</div>
      <div class="deck-list">${enrolled.length ? enrolled.slice(0, 2).map(deckItem).join('') : notice(translate("Thêm bộ thẻ vào thư viện để bắt đầu học."))}</div>`
  }
  function discover() {
    const list = M.filterDecks(state, { scope: 'discover', query: current.params.get('query') || '', level: current.params.get('level') || '', topic: current.params.get('topic') || '' })
    return `${intro(translate("Khám phá"), translate("Tìm bộ thẻ chính thức theo cấp độ hoặc chủ đề."))}${filters()}<p class="result-count">${list.length} ${translate("bộ thẻ chính thức")}</p><div class="deck-list">${list.length ? list.map(deckItem).join('') : empty(translate("Chưa tìm thấy bộ phù hợp"), translate("Thử một từ khóa khác hoặc xóa bộ lọc."), link('discover', translate("Xóa bộ lọc"), {}, 'button secondary'))}</div>${!state.signedIn ? notice(translate("Bạn đang khám phá với tư cách khách. Học thử trước khi tạo tài khoản nhé.")) : ''}`
  }
  function library() {
    const scope = current.params.get('scope') || 'library'
    const list = M.filterDecks(state, { scope, query: current.params.get('query') || '', level: current.params.get('level') || '', topic: current.params.get('topic') || '' })
    return `${intro(translate("Thư viện"), translate("Xem bộ đang học, bộ tự tạo và bộ đã lưu trữ."))}${tabs(scope)}${filters()}<div class="deck-list">${list.length ? list.map(deckItem).join('') : empty(scope === 'archived' ? translate("Chưa có bộ lưu trữ") : translate("Một khởi đầu mới"), translate("Tìm bộ phù hợp hoặc tự tạo bộ thẻ đầu tiên."), link('discover', translate("Khám phá bộ thẻ")) + link('deck-form', translate("Tạo bộ riêng"), {}, 'button secondary'))}</div>${scope !== 'archived' ? `<div class="actions">${link('deck-form', translate("＋ Tạo bộ thẻ riêng"), {}, 'button secondary')}</div>` : notice(translate("Lưu trữ giữ lại tiến độ. Khôi phục bộ không tự mở lại các thẻ đã lưu trữ riêng."))}`
  }
  function deckView() {
    const d = deck(), p = M.progress(state, d)
    const enrolled = state.signedIn && d.enrolled
    let actions = ''
    if (!state.signedIn) actions = button('try', translate("Học thử 5 thẻ")) + button('enroll', translate("Thêm vào thư viện"), 'button secondary')
    else if (d.archived && d.owned) actions = button('restore-deck', translate("Khôi phục bộ thẻ"))
    else if (!enrolled) actions = button('enroll', translate("Thêm vào thư viện")) + button('try', translate("Học thử"), 'button secondary')
    else actions = link('session-config', translate("Học thẻ mới"), { id: d.id, mode: 'new' }) + link('session-config', `${translate("Ôn đến hạn ·")} ${p.due} ${translate("thẻ")}`, { id: d.id, mode: 'review' }, 'button secondary')
    return `${d.cover ? `<img class="cover" src="${esc(d.cover)}" alt="${translate("Minh họa học tập")}">` : '<div class="cover-placeholder" aria-hidden="true">学</div>'}<div class="meta-row"><span class="pill">${esc(d.level)}</span><span class="pill gray">${esc(translate(d.topic))}</span><span class="pill ${d.owned ? 'gray' : 'green'}">${d.owned ? translate("Chỉ mình bạn") : translate("Chính thức")}</span>${d.archived ? ('<span class="pill orange">' + translate("Đã lưu trữ") + '</span>') : ''}</div><h2 class="deck-heading">${localizedDeck(d, 'title')}</h2><p class="description">${localizedDeck(d, 'description')}</p><div class="author"><span class="avatar">${d.owned ? '私' : '日'}</span>${d.owned ? translate("Bộ riêng của bạn") : translate("Biên soạn bởi Nihongo Cards")} · ${p.total} ${translate("thẻ")}</div>${enrolled ? `${progressBar(p.learned, p.total)}<p class="result-count">${p.learned} ${translate("đã học ·")} ${p.fresh} ${translate("thẻ mới ·")} ${p.due} ${translate("đến hạn")}</p>` : ''}<div class="actions">${actions}</div>${d.owned ? `<div class="actions inline">${link('deck-edit', translate("Sửa thông tin"), { id: d.id }, 'button outline')}${link('cards', translate("Quản lý thẻ"), { id: d.id }, 'button outline')}</div>` : ''}<div class="section-title"><h2>${d.owned ? translate("Nội dung bộ thẻ") : translate("Xem trước nội dung")}</h2><span class="pill gray">${Math.min(5, p.total)} ${translate("thẻ")}</span></div>${M.activeCards(d).slice(0, 5).map(c => `<div class="word-row"><div><span class="japanese">${esc(c.front || translate("Thẻ ảnh"))}</span><small class="japanese">${esc(c.reading)}</small></div><span>${localizedMeaning(c)}</span></div>`).join('') || notice(translate("Bộ chưa có thẻ. Thêm thẻ trước khi bắt đầu học."))}${enrolled && !d.archived ? `<div class="section-title"><h2>${translate("Quản lý bộ thẻ")}</h2></div><div class="menu">${menuLink('deck-progress', translate("Tiến độ bộ này"), '↗', { id: d.id })}<button data-action="reset-progress"><span class="menu-icon">↻</span>${translate("Học lại từ đầu")}<span class="chevron">›</span></button><button data-action="${d.owned ? 'archive-deck' : 'remove-deck'}"><span class="menu-icon">−</span>${d.owned ? translate("Lưu trữ bộ riêng") : translate("Gỡ khỏi thư viện")}<span class="chevron">›</span></button></div>` : ''}`
  }
  function deckForm() {
    const editing = current.name === 'deck-edit'
    const d = values(editing ? deck() : { title: '', description: '', level: 'N5', topic: 'Trường học', cover: '' })
    if (editing && (!deck().owned || deck().archived)) return empty(translate("Bộ này chưa thể chỉnh sửa"), translate("Chỉ sửa bộ riêng còn hoạt động. Khôi phục bộ trước nếu đã lưu trữ."), link('owned-deck', translate("Về bộ thẻ"), { id: deck().id }))
    return `${intro(editing ? translate("Chăm chút bộ thẻ của bạn") : translate("Gom những điều muốn nhớ"), translate("Bộ thẻ riêng tư. Chỉ mình bạn xem và học."), translate("NỘI DUNG CỦA TÔI"))}${form('deck', field('title', translate("Tên bộ thẻ"), d.title) + field('description', (translate("Mô tả") + ' <span>' + translate("· không bắt buộc") + '</span>'), d.description, 'textarea') + select('level', translate("Cấp độ"), levels, d.level) + select('topic', translate("Chủ đề"), topics, d.topic) + upload('cover', d.cover), editing ? translate("Lưu thay đổi") : translate("Tạo bộ & thêm thẻ"))}`
  }
  function manageCards() {
    const d = deck()
    if (!d.owned) return empty(translate("Nội dung chính thức"), translate("Người học chỉ chỉnh sửa thẻ trong bộ riêng của mình."), link('deck', translate("Về bộ thẻ"), { id: d.id }))
    return `${intro(d.titleEn && preferences.locale === "en" && !d.owned ? d.titleEn : d.title, `${M.activeCards(d).length} ${translate("thẻ hoạt động ·")} ${d.cards.filter(c => c.archived).length} ${translate("thẻ lưu trữ")}`, translate("QUẢN LÝ THẺ"))}${d.archived ? notice(translate("Khôi phục bộ trước khi chỉnh sửa hoặc thêm thẻ."), 'warning') : link('card-form', translate("＋ Thêm thẻ mới"), { id: d.id })}<div class="section-title"><h2>${translate("Danh sách thẻ")}</h2></div>${d.cards.map((c, i) => `<article class="card-manage"><div class="word-row"><div><span class="japanese">${esc(c.front || translate("Thẻ ảnh"))}</span><small>${esc(c.reading)} · ${localizedMeaning(c)}</small></div><span>${c.archived ? translate("Lưu trữ") : String(i + 1).padStart(2, '0')}</span></div><div class="card-actions">${!d.archived && !c.archived ? `${link('card-edit', translate("Chỉnh sửa"), { id: d.id, card: c.id }, '')}${link('preview', translate("Xem trước"), { id: d.id, card: c.id }, '')}${button('remove-card', state.events.some(e => e.cardId === c.id) ? translate("Lưu trữ") : translate("Xóa"), '', `data-card="${c.id}"`)}` : c.archived && !d.archived ? button('restore-card', translate("Khôi phục thẻ"), '', `data-card="${c.id}"`) : ''}</div></article>`).join('') || empty(translate("Bộ thẻ còn trống"), translate("Thêm từ đầu tiên cho bộ thẻ của bạn."), link('card-form', translate("Thêm thẻ"), { id: d.id }))}`
  }
  function cardForm() {
    if (!deck().owned || deck().archived) return empty(translate("Chưa thể sửa thẻ"), translate("Chỉ chỉnh sửa nội dung trong bộ riêng còn hoạt động."), link('cards', translate("Về danh sách thẻ"), { id: deck().id }))
    const editing = current.name === 'card-edit'
    const c = values(editing ? card() : { type: 'vocab', front: '', reading: '', meaning: '', example: '', exampleReading: '', translation: '', contentNote: '', image: '' })
    return `${intro(editing ? translate("Chỉnh sửa một điều đã học") : translate("Một từ mới, một bước tiến"), deck().title, translate("BIÊN TẬP THẺ"))}${form('card', select('type', translate("Loại thẻ"), [['vocab', translate("Từ vựng tiếng Nhật")], ['general', translate("Thẻ chữ / ảnh")]], c.type) + field('front', translate("Mặt trước · từ hoặc câu hỏi"), c.front) + field('reading', translate("Cách đọc Kana"), c.reading, 'text', translate("Bắt buộc khi từ vựng có Kanji. Không tự chuyển Katakana sang Hiragana.")) + field('meaning', translate("Nghĩa / đáp án · Tiếng Việt"), c.meaning, 'textarea') + field('meaningEn', translate("Nghĩa / đáp án · English"), c.meaningEn, 'textarea') + upload('image', c.image) + field('example', (translate("Ví dụ tiếng Nhật") + ' <span>' + translate("· tùy chọn") + '</span>'), c.example, 'textarea') + field('exampleReading', (translate("Cách đọc ví dụ") + ' <span>' + translate("· tùy chọn") + '</span>'), c.exampleReading) + field('translation', (translate("Dịch ví dụ") + ' <span>' + translate("· tùy chọn") + '</span>'), c.translation, 'textarea') + field('translationEn', translate("Dịch ví dụ · English"), c.translationEn, 'textarea') + field('contentNote', (translate("Ghi chú nội dung") + ' <span>' + translate("· tùy chọn") + '</span>'), c.contentNote, 'textarea') + field('contentNoteEn', translate("Ghi chú nội dung · English"), c.contentNoteEn, 'textarea'), translate("Lưu thẻ"), button('preview-draft', translate("Xem trước hai mặt"), 'button secondary'))}`
  }
  function studyOptions(v) {
    return select('front', translate("Mặt trước"), [['japanese', translate("Từ tiếng Nhật")], ['meaning', translate("Nghĩa / đáp án")], ['image', translate("Ảnh minh họa")]], v.front) + select('reading', translate("Cách hiện Hiragana"), [['tap', translate("Chạm để xem gợi ý")], ['hide', translate("Ẩn đến khi lật đáp án")], ['show', translate("Luôn hiện cách đọc")]], v.reading) + select('count', translate("Số thẻ mỗi phiên"), [[5, translate("5 thẻ · một khoảng nhỏ")], [10, translate("10 thẻ")], [20, translate("20 thẻ")]], v.count) + select('order', translate("Thứ tự"), [['original', translate("Theo thứ tự trong bộ")], ['random', translate("Ngẫu nhiên")]], v.order)
  }
  function config() {
    const mode = current.params.get('mode') || 'new'
    const p = M.progress(state, deck())
    const available = mode === 'review' ? p.due : mode === 'practice' ? p.total : p.fresh
    if (!available || deck().archived && deck().owned) return empty(mode === 'review' ? translate("Hôm nay đã nhẹ hơn rồi") : translate("Chưa có thẻ mới để học"), mode === 'review' ? translate("Không có thẻ đến hạn trong bộ này. Bạn có thể học thêm thẻ mới.") : translate("Thử ôn đến hạn hoặc luyện tự do từ những thẻ đã có."), link('session-config', translate("Luyện tự do"), { id: deck().id, mode: 'practice' }) + link(deck().owned ? 'owned-deck' : 'deck', translate("Quay về bộ thẻ"), { id: deck().id }, 'button secondary'))
    return `${intro(mode === 'review' ? translate("Đến giờ gặp lại từ cũ") : mode === 'practice' ? translate("Luyện tập theo nhịp riêng") : translate("Sẵn sàng học điều mới?"), `${deckTitle(deck())} · ${available} ${translate("thẻ phù hợp")}`, translate("TRƯỚC KHI BẮT ĐẦU"))}${state.session && !state.session.completed ? notice(translate("Bạn có một phiên đang dở. Có thể tiếp tục hoặc xác nhận kết thúc phiên đó trước khi học lượt mới.")) + button('resume', translate("Tiếp tục phiên đang dở"), 'button secondary') : ''}${mode === 'practice' ? notice(translate("Luyện tự do không thay đổi lịch ôn hoặc tiến độ chính thức.")) : ''}${form('start', studyOptions(values(state.settings)), translate("Bắt đầu phiên học"))}`
  }
  function studyCard(c, flipped, settings, hint, preview = false) {
    const answer = M.localizedCard(c, preferences.locale)
    const front = settings.front === 'image' ? '' : c.front
    const showReading = flipped || settings.reading === 'show' || hint
    return `<article class="flashcard"><p class="eyebrow">${flipped ? translate("Đáp án") : translate("Mặt trước")}</p>${!flipped && c.image && (settings.front === 'image' || (settings.front === 'japanese' && !c.front)) ? `<img src="${esc(c.image)}" alt="${translate("Hình gợi ý cho thẻ")}">` : `<h2 class="word japanese">${!flipped && settings.front === 'meaning' ? localizedMeaning(c) : esc(flipped ? c.front : front || translate("Thẻ ảnh"))}</h2>`}${showReading && c.reading && (flipped || settings.front === 'japanese') ? `<p class="reading japanese">${esc(c.reading)}</p>` : ''}${!flipped && settings.reading === 'tap' && !hint && c.reading && settings.front === 'japanese' ? button(preview ? 'preview-hint' : 'hint', translate("Hiện cách đọc"), 'hint-button') : ''}${flipped ? `<p class="meaning">${localizedMeaning(c)}</p>${c.image ? `<img src="${esc(c.image)}" alt="${translate("Minh họa nội dung thẻ")}">` : ''}${c.example ? `<p class="example japanese">${esc(c.example)}${c.exampleReading ? `<small>${esc(c.exampleReading)}</small>` : ''}${answer.translation ? `<small lang="${answer.language}">${esc(answer.translation)}</small>` : ''}</p>` : ''}` : ''}</article>${flipped && answer.contentNote ? notice(`<strong>${translate("Ghi chú nội dung")}</strong><br>${esc(answer.contentNote)}`) : ''}`
  }
  function ensureDemoSession(trial = false) {
    if (!state.session || state.session.completed || (state.session.mode === 'trial') !== trial) M.startSession(state, 'n5', trial ? 'trial' : 'new', state.settings)
    return state.session
  }
  function study() {
    const trial = current.name === 'trial'
    const s = ensureDemoSession(trial)
    if (!s) return empty(translate("Chưa có phiên học"), translate("Chọn bộ thẻ và thiết lập phiên trước khi học."), link('library', translate("Về thư viện")))
    if (s.completed) return results(trial)
    if (s.paused) return paused()
    const d = M.deckById(state, s.deckId), c = d.cards.find(x => x.id === s.cards[s.index])
    if (!c || c.archived || d.withdrawn) return empty(translate("Thẻ không còn khả dụng"), translate("Nội dung đã được gỡ. Quay lại thư viện để chọn bộ khác."), link('library', translate("Về thư viện")))
    const flipped = s.flipped || current.name === 'answer'
    return `<div class="study-context"><span>${trial ? translate("HỌC THỬ · KHÔNG LƯU TIẾN ĐỘ") : s.mode === 'review' ? translate("ÔN ĐẾN HẠN") : s.mode === 'practice' ? translate("LUYỆN TỰ DO") : translate("HỌC THẺ MỚI")}</span><span>${s.index + 1} / ${s.cards.length}</span></div>${progressBar(s.index, s.cards.length)}<p class="result-count">${localizedDeck(d, 'title')}</p>${studyCard(c, flipped, s.settings, s.hint)}${flipped ? `<p class="study-tip">${trial ? translate("Trải nghiệm thử không thay đổi lịch ôn của bạn.") : translate("Bạn nhớ từ này ở mức nào? Tự đánh giá nhé.")}</p>${trial ? button('trial-next', translate("Thẻ tiếp theo →")) : `<div class="ratings">${labels.map((label, i) => button('rate', `${translate(label)}<small>${[translate("10 phút"), translate("1 ngày"), translate("3 ngày"), translate("7 ngày")][i]} · demo</small>`, 'rating', `data-rating="${i}"`)).join('')}</div>`}` : `<p class="study-tip">${translate("Thử nhớ đáp án trước khi lật thẻ.")}</p>${button('flip', (translate("Lật thẻ") + ' <span aria-hidden="true">↻</span>'))}`}${!trial && flipped ? `<div class="actions">${link('note', translate("✎ Ghi chú của tôi"), { id: d.id, card: c.id, from: 'study' }, 'button outline')}</div>` : ''}${!trial ? button('pause', translate("Tạm dừng phiên học"), 'text-link') : link('deck', translate("Kết thúc học thử"), { id: d.id }, 'text-link')}`
  }
  function preview() {
    const c = (current.params.has('draft') && ui.previewCard) || card() || M.activeCards(state.decks[0])[0]
    const settings = { front: 'japanese', reading: current.params.get('reading') || 'tap' }
    const flipped = current.params.get('side') === 'back'
    return `${notice(translate("Xem trước nội dung. Không ghi lượt học hoặc lịch ôn."))}${studyCard(c, flipped, settings, !!ui.previewHint, true)}<div class="actions">${button('preview-flip', flipped ? translate("Xem mặt trước ↻") : translate("Xem mặt sau ↻"), 'button secondary')}<a class="button outline" href="${href('preview', { id: id(), ...(current.params.get('card') ? { card: current.params.get('card') } : {}), ...(current.params.has('draft') ? { draft: '1' } : {}), reading: settings.reading === 'hide' ? 'show' : 'hide', side: flipped ? 'back' : 'front' })}">${settings.reading === 'hide' ? translate("Hiện Hiragana") : translate("Ẩn Hiragana")}</a></div>`
  }
  function results(trial = false) {
    const s = state.session
    const real = s?.completed && (s.mode === 'trial') === trial
    const ratings = real ? s.ratings : [0, 1, 2, 2, 3].map((rating, i) => ({ cardId: `example-${i}`, rating }))
    const d = real ? M.deckById(state, s.deckId) : deck()
    if (trial) return `<div class="result-medal" aria-hidden="true">✧</div><div class="center">${intro(translate("Một khởi đầu thật đẹp!"), `${real ? ratings.length : 5} ${translate("thẻ thử · một bước gần tiếng Nhật hơn.")}`, translate("HỌC THỬ HOÀN TẤT"))}</div>${notice(translate("Lượt thử không được chuyển thành tiến độ chính thức. Đăng nhập để thêm bộ và bắt đầu học."))}<div class="actions">${state.signedIn ? button('enroll', translate("Thêm bộ & bắt đầu học"), 'button', `data-deck="${d.id}"`) : link('register', translate("Tạo tài khoản miễn phí"))}${link('deck', translate("Xem lại bộ thẻ"), { id: d.id }, 'button secondary')}</div>`
    return `${!real ? notice(translate("Kết quả minh họa để review bố cục. Không cộng vào tiến độ của bạn.")) : ''}<div class="result-medal" aria-hidden="true">✓</div><div class="center">${intro(translate("Phiên học hoàn tất"), '')}</div><div class="stats-row"><div class="stat"><strong>${new Set(ratings.map(r => r.cardId)).size}</strong><small>${translate("Thẻ hoàn thành")}</small></div><div class="stat"><strong>${ratings.length}</strong><small>${translate("Lượt đánh giá")}</small></div><div class="stat"><strong>${M.progress(state, d).due}</strong><small>${translate("Còn đến hạn")}</small></div></div><div class="rating-summary">${labels.map((label, i) => { const n = ratings.filter(r => r.rating === i).length; return `<div><span>${translate(label)}</span>${progressBar(n, ratings.length)}<strong>${n}</strong></div>` }).join('')}</div>${notice(real && s.mode === 'practice' ? translate("Luyện tự do không cập nhật lịch ôn chính thức.") : translate("Kết quả là mức nhớ bạn tự đánh giá, không phải tỷ lệ trả lời đúng."))}<div class="actions">${link('home', translate("Về trang chủ"))}${link('deck-progress', translate("Xem tiến độ bộ này"), { id: d.id }, 'button secondary')}</div>`
  }
  function paused() {
    if (!state.session && state.signedIn) { ensureDemoSession(false); if (state.session) state.session.paused = true }
    const s = state.session
    return empty(translate("Nghỉ một chút nhé."), s && !s.completed ? `${s.index}/${s.cards.length} ${translate("thẻ đã xác nhận. Bạn sẽ tiếp tục từ thẻ chưa hoàn thành, không làm lại các thẻ đã lưu.")}` : translate("Bạn có thể bắt đầu một phiên mới bất cứ khi nào sẵn sàng."), s && !s.completed ? button('resume', translate("Tiếp tục học")) + link('home', translate("Để lúc khác"), {}, 'button secondary') : link('library', translate("Chọn bộ thẻ")))
  }
  function note() {
    const c = card()
    if (!c) return empty(translate("Chưa có thẻ"), translate("Thêm thẻ trước khi viết ghi chú."), link('cards', translate("Quản lý thẻ"), { id: id() }))
    const v = values({ note: state.notes[c.id] || '' })
    return `${intro(translate("Một cách nhớ của riêng bạn"), `${c.front} · ${M.localizedCard(c, preferences.locale).meaning || ''}`, translate("GHI CHÚ CÁ NHÂN"))}${notice(translate("Chỉ bạn nhìn thấy ghi chú này. Tác giả bộ và admin không đọc được."))}${form('note', field('note', translate("Ghi chú của tôi"), v.note, 'textarea', translate("Tối đa 5.000 ký tự.")), translate("Lưu ghi chú"), state.notes[c.id] ? button('delete-note', translate("Xóa ghi chú"), 'button danger') : '')}`
  }
  function chart() {
    const zone = state.user.timezone
    const day = at => new Date(at).toLocaleDateString(preferences.locale, { timeZone: zone })
    const days = Array.from({ length: 7 }, (_, i) => { const at = Date.now() - (6 - i) * 86400000; return { at, n: state.events.filter(e => day(e.at) === day(at)).length } })
    const max = Math.max(1, ...days.map(d => d.n))
    return `<div class="chart" role="img" aria-label="Lượt đánh giá 7 ngày: ${days.map(d => `${day(d.at)}: ${d.n}`).join('; ')}">${days.map((d, i) => `<div class="chart-column ${i === 6 ? 'today' : ''}"><strong>${d.n}</strong><div class="bar" style="height:${Math.max(3, d.n / max * 80)}px"></div><small>${i === 6 ? 'Nay' : new Date(d.at).toLocaleDateString(preferences.locale, { day: 'numeric', month: 'numeric', timeZone: zone })}</small></div>`).join('')}</div>`
  }
  function progress() {
    const s = M.stats(state)
    return `${intro(translate("Tiến độ học"), '')}<section class="hero"><span class="eyebrow">${translate("CHUỖI NGÀY HỌC")}</span><h2>${s.streak} ${translate("ngày liên tiếp")}</h2></section><div class="stats-row"><div class="stat"><strong>${s.learned}</strong><small>${translate("Thẻ đã học")}</small></div><div class="stat"><strong>${s.reviews}</strong><small>${translate("Lượt ôn hiện tại")}</small></div><div class="stat"><strong>${s.due}</strong><small>${translate("Đến hạn")}</small></div></div><div class="section-title"><h2>${translate("7 ngày gần đây")}</h2><span class="pill gray">${translate("Lượt đánh giá")}</span></div>${chart()}<div class="section-title"><h2>${translate("Theo bộ thẻ")}</h2>${link('history', translate("Lịch sử →"), {}, 'text-link')}</div><div class="deck-list">${state.decks.filter(d => d.enrolled && !d.archived).map(d => `<a href="${href('deck-progress', { id: d.id })}" class="deck-item"><div class="deck-info"><h3>${localizedDeck(d, 'title')}</h3>${progressBar(M.progress(state, d).learned, M.progress(state, d).total)}<p>${M.progress(state, d).learned}/${M.progress(state, d).total} ${translate("thẻ đã học")}</p></div><span aria-hidden="true">›</span></a>`).join('')}</div>${notice(translate("Tiến độ hiện tại tính từ lần reset gần nhất. Biểu đồ và lịch sử vẫn giữ các lượt trước reset."))}`
  }
  function history() {
    const list = state.events.slice().reverse()
    return `${intro(translate("Nhìn lại từng bước nhỏ"), `${state.history.length} ${translate("phiên hoàn thành trong demo ·")} ${list.length} ${translate("lượt đánh giá lịch sử")}`, translate("LỊCH SỬ HỌC"))}${state.history.map(s => `<article class="history-item"><strong>${esc(M.deckById(state, s.deckId)?.title)}</strong><small>${translate("Phiên")} ${s.mode === 'review' ? translate("ôn") : s.mode === 'practice' ? translate("luyện tự do") : translate("học mới")} · ${s.ratings.length} ${translate("thẻ ·")} ${formatDate(s.at)}</small></article>`).join('')}${list.map(e => { const c = M.deckById(state, e.deckId)?.cards.find(c => c.id === e.cardId); return `<article class="history-item"><span class="pill">${labels[e.rating]}</span> <strong class="japanese">${esc(c?.front || translate("Thẻ đã lưu trữ"))}</strong><small>${esc(M.deckById(state, e.deckId)?.title)} · ${formatDate(e.at)}${e.cycle !== (state.cycles[e.deckId] || 0) ? (' ' + translate("· Chu kỳ trước reset")) : ''}</small></article>` }).join('') || empty(translate("Trang đầu tiên còn trống"), translate("Lịch sử sẽ xuất hiện sau lượt học đầu tiên."), link('library', translate("Bắt đầu học")))}`
  }
  const formatDate = at => esc(new Date(at).toLocaleString(preferences.locale, { timeZone: state.user.timezone, dateStyle: 'short', timeStyle: 'short' }))
  function deckProgress() {
    const d = deck(), p = M.progress(state, d)
    return `${intro(d.titleEn && preferences.locale === "en" && !d.owned ? d.titleEn : d.title, translate("Tiến độ của riêng bạn · chu kỳ hiện tại"), translate("THEO BỘ THẺ"))}<div class="stats-row"><div class="stat"><strong>${p.learned}</strong><small>${translate("Đã học")}</small></div><div class="stat"><strong>${p.fresh}</strong><small>${translate("Thẻ mới")}</small></div><div class="stat"><strong>${p.due}</strong><small>${translate("Đến hạn")}</small></div></div>${progressBar(p.learned, p.total)}<p class="description">${p.learned}/${p.total} ${translate("thẻ đã có lượt đánh giá.")}</p><div class="section-title"><h2>${translate("Lịch ôn sắp tới")}</h2></div>${M.activeCards(d).map(c => { const events = M.currentEvents(state, d.id).filter(e => e.cardId === c.id), e = events[events.length - 1]; return `<div class="word-row"><span class="japanese">${esc(c.front || translate("Thẻ ảnh"))}</span><span>${e ? e.due < Date.now() ? translate("Đã đến hạn") : formatDate(e.due) : translate("Chưa học")}</span></div>` }).join('')}<div class="actions">${link('session-config', translate("Tiếp tục học"), { id: d.id })}${button('reset-progress', translate("Học lại từ đầu"), 'button danger')}</div>`
  }
  function menuLink(name, title, icon, params = {}) { return `<a href="${href(name, params)}"><span class="menu-icon" aria-hidden="true">${icon}</span>${title}<span class="chevron" aria-hidden="true">›</span></a>` }
  function personal() {
    return `<div class="profile-card">${avatar()}<h2>${esc(state.user.name)}</h2><p>${esc(state.user.email)}</p><span class="pill">${translate("Người học · Tài khoản demo")}</span></div><div class="menu">${menuLink('profile', translate("Hồ sơ của tôi"), '☺')}${menuLink('study-settings', translate("Thiết lập học"), 'あ')}${menuLink('settings', translate("Cài đặt chung"), '⚙')}${menuLink('history', translate("Lịch sử học"), '◷')}${menuLink('change-password', translate("Đổi mật khẩu"), '⌑')}<button data-action="logout"><span class="menu-icon">↪</span>${translate("Đăng xuất")}<span class="chevron">›</span></button></div><div class="actions">${link('delete-account', translate("Xóa tài khoản"), {}, 'text-link danger-text')}</div><p class="field-help center">Nihongo Cards · Mobile MVP<br>${translate("Bản mô phỏng, không kết nối tài khoản thật.")}</p>`
  }
  function profile() {
    const v = values(state.user)
    return `${intro(translate("Một góc nhỏ về bạn"), translate("Hồ sơ hiển thị trong không gian học của riêng bạn."))}${form('profile', upload('avatar', v.avatar) + field('name', translate("Tên hiển thị"), v.name) + ('<div class="field"><span class="field-label">' + translate("Email tài khoản") + '</span><div class="readonly">') + esc(state.user.email) + '</div></div>')}`
  }
  function languagePicker(flags = false) {
    if (web) return preferences.control()
    const title = translate("Ngôn ngữ giao diện")
    const globe = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/></svg>'
    const options = [['vi', 'Tiếng Việt'], ['en', 'English']].map(([code, name]) => {
      const icon = code === 'vi'
        ? '<path fill="#da251d" d="M0 0h30v30H0z"/><path fill="#ff0" d="M15 6l5.29 16.28L6.44 12.22h17.12L9.71 22.28z"/>'
        : '<path fill="#012169" d="M0 0h30v30H0z"/><path stroke="white" stroke-width="6" d="M-15 0l60 30M-15 30L45 0"/><path stroke="#c8102e" stroke-width="2" d="M-15 1l60 30M-15 29L45 -1"/><path stroke="white" stroke-width="10" d="M15 0v30M0 15h30"/><path stroke="#c8102e" stroke-width="6" d="M15 0v30M0 15h30"/>'
      const content = flags ? `<svg aria-hidden="true" viewBox="0 0 30 30">${icon}</svg>` : `<b aria-hidden="true">✓</b>${name}`
      return `<label lang="${code}" title="${name}"><input type="radio" aria-label="${name}" name="interfaceLanguage" data-interface-language value="${code}" ${preferences.locale === code ? 'checked' : ''}><span>${content}</span></label>`
    }).join('')
    if (flags) return `<div class="language-options flags" role="radiogroup" aria-label="${title}">${options}</div>`
    return `<div class="language-picker" role="radiogroup" aria-label="${title}">${state.signedIn ? `<span class="field-label">${title}</span>` : globe}<div class="language-options">${options}</div></div>`
  }
  function settings() {
    const v = values(state.user)
    const timezone = select('timezone', translate("Múi giờ"), [['Asia/Ho_Chi_Minh', translate("Việt Nam · UTC+7")], ['Asia/Tokyo', translate("Nhật Bản · UTC+9")], ['UTC', 'UTC']], v.timezone)
    return `${intro(translate("Thiết lập chung"), translate("Múi giờ dùng để nhóm ngày học và giữ nguyên thời điểm ôn đã lưu."))}${form('settings', timezone + languagePicker())}`
  }
  function studySettings() { return `${intro(translate("Học theo cách của bạn"), translate("Thiết lập mặc định cho phiên mới. Phiên đang học giữ nguyên lựa chọn ban đầu."))}${form('study-settings', studyOptions(values(state.settings)), translate("Lưu thiết lập mặc định"))}` }
  function auth() {
    const kind = current.name
    const config = {
      login: [translate("Mừng bạn trở lại."), translate("Tiếp tục hành trình tiếng Nhật của riêng bạn."), translate("Đăng nhập")],
      register: [translate("Bắt đầu từ hôm nay."), translate("Một tài khoản cho những điều bạn muốn nhớ."), translate("Tạo tài khoản")],
      forgot: [translate("Quên mật khẩu?"), translate("Nhập email để nhận liên kết đặt lại mật khẩu."), translate("Gửi yêu cầu")],
      'reset-password': [translate("Một mật khẩu mới."), translate("Đặt mật khẩu mới rồi đăng nhập lại để tiếp tục."), translate("Đặt lại mật khẩu")],
      'change-password': [translate("Bảo vệ góc học của bạn"), translate("Xác thực lại trước khi đổi mật khẩu."), translate("Đổi mật khẩu")],
    }[kind]
    const v = values({ name: '', email: kind === 'login' ? 'demo@nihongo.test' : '', password: kind === 'login' ? 'demo1234' : '', confirm: '', current: '', terms: false })
    let fields = ''
    if (kind === 'register') fields += field('name', translate("Tên của bạn"), v.name)
    if (['login', 'register', 'forgot'].includes(kind)) fields += field('email', 'Email', v.email, 'email')
    if (kind === 'change-password') fields += field('current', translate("Mật khẩu hiện tại · demo1234"), v.current, 'password')
    if (kind !== 'forgot') fields += field('password', ['reset-password', 'change-password'].includes(kind) ? translate("Mật khẩu mới") : translate("Mật khẩu"), v.password, 'password', translate("Demo: ít nhất 8 ký tự. Không nhập mật khẩu thật."))
    if (['register', 'reset-password', 'change-password'].includes(kind)) fields += field('confirm', translate("Nhập lại mật khẩu"), v.confirm, 'password')
    if (kind === 'register') fields += `<div class="field"><label class="checkbox" for="terms"><input id="terms" name="terms" type="checkbox" aria-describedby="terms-error" ${v.terms ? 'checked' : ''}><span>${translate("Tôi đồng ý điều khoản và chính sách dữ liệu của bản demo.")}</span></label><p class="field-error" id="terms-error"></p>${button('terms', translate("Xem điều khoản mẫu"), 'text-link')}</div>`
    return `<div class="auth-logo" aria-hidden="true">日</div>${intro(config[0], config[1], 'NIHONGO CARDS')}${form(kind, fields, config[2])}${kind === 'login' ? `<div class="auth-footer">${link('forgot', translate("Quên mật khẩu?"), {}, '')}</div><div class="auth-footer">${translate("Bạn mới ở đây?")} ${link('register', translate("Tạo tài khoản"), {}, '')}</div>${link('discover', translate("Khám phá trước khi đăng nhập →"), {}, 'text-link')}<div class="demo-info">${translate("Tài khoản mẫu đã điền sẵn.")}<br>demo@nihongo.test / demo1234<br>${translate("Không gửi email hoặc xác thực thật.")}</div>` : kind === 'register' ? `<div class="auth-footer">${translate("Đã có tài khoản?")} ${link('login', translate("Đăng nhập"), {}, '')}</div>${notice(translate("Đăng ký không cần xác minh email. Hoàn tất xong chuyển sang đăng nhập."))}` : ''}`
  }
  function emailSent() { return empty(translate("Hãy kiểm tra hộp thư"), translate("Nếu email đủ điều kiện, bạn sẽ nhận được liên kết khôi phục. Demo không gửi email thật."), link('reset-password', translate("Mở liên kết mẫu")) + link('forgot', translate("Gửi yêu cầu khác"), {}, 'button secondary')) }
  function deleteAccount() { return `${intro(translate("Trước khi bạn rời đi"), translate("Yêu cầu xóa tài khoản sẽ chặn sử dụng và bắt đầu xử lý dữ liệu riêng."), translate("TÀI KHOẢN"))}${notice(translate("Sau khi được xử lý, thao tác không thể hoàn tác."), 'warning')}<ul class="help-list"><li>${translate("Xóa bộ thẻ riêng, ảnh riêng không còn dùng.")}</li><li>${translate("Xóa ghi chú và tiến độ học cá nhân.")}</li><li>${translate("Nội dung chính thức không bị xóa.")}</li></ul>${form('delete-account', field('current', translate("Xác thực lại · mật khẩu demo1234"), '', 'password') + ('<div class="field"><label class="checkbox" for="confirmDelete"><input id="confirmDelete" type="checkbox" name="confirmDelete" aria-describedby="confirmDelete-error"><span>' + translate("Tôi hiểu ảnh hưởng và muốn yêu cầu xóa tài khoản demo.") + '</span></label><p class="field-error" id="confirmDelete-error"></p></div>'), translate("Tiếp tục xác nhận"))}` }
  function deletionStatus() { return empty(translate("Đã ghi nhận yêu cầu"), translate("Tài khoản demo đã ngừng sử dụng. Dữ liệu đang chờ xử lý; đây chưa phải thông báo đã xóa hoàn tất."), notice(translate("Trạng thái mẫu: Đang xử lý. Bản production cần chính sách thời hạn và kênh hỗ trợ đã công bố."), 'warning') + button('reset-demo', translate("Khôi phục dữ liệu demo"), 'button secondary')) }
  function scenarioView() {
    if (ui.scenario === 'loading') return `<p class="field-help" role="status">${translate("Đang tải nội dung…")}</p><div class="skeleton heading"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>${button('retry', translate("Hoàn tất tải mẫu"), 'button secondary')}`
    if (ui.scenario === 'empty') return empty(current.name === 'library' ? translate("Thư viện còn trống") : current.name === 'history' || current.name === 'progress' ? translate("Hành trình đang bắt đầu") : translate("Chưa có dữ liệu phù hợp"), translate("Chưa có nội dung để hiển thị trong tình huống mẫu này."), button('retry', translate("Trở về dữ liệu mẫu")) + link('deck-form', translate("Tạo bộ thẻ riêng"), {}, 'button secondary'))
    if (ui.scenario === 'network') return empty(translate("Kết nối đang gián đoạn"), translate("Giữ lại bộ lọc và nội dung đã nhập. Kết nối lại để thử tiếp."), button('retry', translate("Thử lại")))
    if (ui.scenario === 'expired') return empty(translate("Đăng nhập lại nhé"), translate("Phiên đăng nhập đã hết hạn. Tiếp tục sau khi xác thực lại."), button('reauth', translate("Đăng nhập lại")))
    if (ui.scenario === 'locked' || ui.locked) return empty(translate("Tài khoản tạm bị khóa"), translate("Bạn chưa thể truy cập dữ liệu cá nhân. Hãy liên hệ hỗ trợ của sản phẩm."), button('guest', translate("Tiếp tục với tư cách khách"), 'button secondary'))
    if (ui.scenario === 'withdrawn') return empty(translate("Nội dung đã được gỡ"), translate("Bộ hoặc thẻ này không còn được cấp để học. Tiến độ và ghi chú không bị xóa."), button('leave-content', translate("Chọn bộ khác")))
    if (ui.scenario === 'expired-link' && ['reset-password', 'forgot', 'email-sent'].includes(current.name)) return empty(translate("Liên kết không còn hiệu lực"), translate("Liên kết có thể đã hết hạn hoặc đã được sử dụng. Yêu cầu một liên kết mới để tiếp tục."), button('new-reset-link', translate("Yêu cầu liên kết mới")))
    return ''
  }
  function conflictBanner() {
    if (ui.scenario !== 'conflict') return ''
    const learning = ['study', 'answer', 'paused'].includes(current.name)
    return notice(learning ? `${translate("Phiên đang được mở trên thiết bị khác. Chuyển quyền học trước khi tiếp tục.")}${button('takeover', translate("Chuyển phiên sang thiết bị này"), 'text-link')}` : `${translate("Có bản mới từ thiết bị khác. Nội dung bạn nhập được giữ lại.")}${button('use-latest', translate("Dùng bản mới nhất"), 'text-link')}${button('merge', translate("Giữ bản nhập để hợp nhất"), 'text-link')}`, 'warning')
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
    $('#review').innerHTML = `<button class="mobile-review" type="button" data-action="toggle-review" aria-expanded="${ui.reviewOpen}" aria-controls="review-panel" ${web ? `aria-label="${translate('Công cụ review mockup')}"` : ''}>${web ? '' : `<span>Nihongo Cards · ${routes.length} ${translate("màn")}</span>`}<span>${ui.reviewOpen ? translate("Đóng −") : 'Review ＋'}</span></button><div class="review-body" id="review-panel">${web ? ('<p>' + translate("Chọn màn hình và tình huống để review.") + '</p>') : ('<div class="review-brand"><span class="brand-glyph">日</span>Nihongo Cards</div><p>' + translate("Mobile MVP / Bản thiết kế tương tác") + '<br>' + translate("Chọn màn hình và tình huống để review.") + '</p>')}<label class="review-label" for="scenario">${translate("TÌNH HUỐNG XEM TRƯỚC")}</label><select id="scenario">${scenarios.map(([v, t]) => `<option value="${v}" ${ui.scenario === v ? 'selected' : ''}>${translate(t)}</option>`).join('')}</select><p class="review-footer">${translate("Tình huống áp dụng màn hiện tại. “Lưu thất bại” xuất hiện khi thực hiện thao tác lưu; link hết hạn áp dụng luồng mật khẩu.")}</p><div class="review-buttons">${button('guest', translate("Xem khách"), '')}${button('demo-user', translate("Người học"), '')}</div><div class="review-buttons">${button('reset-demo', translate("↻ Reset dữ liệu mẫu"), '')}</div>${groups.map(group => `<details open><summary>${translate(group)}</summary><nav class="review-links" aria-label="${translate(group)}">${routes.filter(r => r[2] === group).map(([name, title]) => `<a href="${href(name, routeParams(name))}" ${current.name === name ? 'aria-current="page"' : ''}>${esc(translate(title))}</a>`).join('')}</nav></details>`).join('')}<div class="review-footer">${translate("Tải lại trang để khôi phục dữ liệu mẫu.")}<br>${translate("Chỉ nhập thông tin demo.")}</div></div>`
  }
  function bottomNav() {
    const active = ['history', 'deck-progress'].includes(current.name) ? 'progress' : current.name
    const items = web && !state.signedIn
      ? [['discover', '⌕', translate("Khám phá")], ['login', '→', translate("Đăng nhập")]]
      : [['home', '⌂', translate("Trang chủ")], ['discover', '⌕', translate("Khám phá")], ['library', '▤', translate("Thư viện")], ['progress', '↗', translate("Tiến độ")], ['personal', '☺', translate("Cá nhân")]]
    return `<nav class="bottom-nav" aria-label="${translate("Điều hướng chính")}">${items.map(([name, icon, title]) => `<a href="${href(name)}" ${active === name ? 'aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon}</span>${title}</a>`).join('')}</nav>`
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
    state.user.language = preferences.locale
    const title = translate(routes.find(r => r[0] === current.name)[1])
    const gate = !state.signedIn && !publicRoutes.has(current.name)
    const top = ['home', 'discover', 'library', 'progress', 'personal'].includes(current.name)
    const fullStudy = ['study', 'answer', 'trial'].includes(current.name)
    let content = scenarioView()
    if (!content && gate) content = empty(translate("Góc học này dành cho bạn"), translate("Đăng nhập để lưu thư viện, ghi chú và tiến độ học."), button('login-gate', translate("Đăng nhập")) + link('discover', translate("Khám phá trước"), {}, 'button secondary'))
    if (!content) content = views[current.name]()
    const back = backRoute()
    const flags = !web && ['login', 'register'].includes(current.name)
    const header = top ? '' : current.name === 'preview' ? `<header class="top-nav">${button('preview-back', '‹', 'back', ('aria-label="' + translate("Quay lại") + '"'))}<h1>${translate("Xem trước thẻ")}</h1></header>` : fullStudy ? `<header class="top-nav">${button('pause', '×', 'back', ('aria-label="' + translate("Tạm dừng hoặc thoát học thử") + '"'))}<h1>${current.name === 'trial' ? translate("Học thử") : translate("Khoảng học của bạn")}</h1></header>` : heading(title, back[0], back[1], flags)
    const main = `${!state.signedIn && !flags ? languagePicker() : ''}${header}<main class="screen" id="screen-content" tabindex="-1"><div class="content">${!gate && !scenarioView() ? conflictBanner() : ''}${ui.scenario === 'saving' ? ('<div class="pending" role="status">' + translate("Đang lưu… Vui lòng chờ xác nhận.") + '</div>') : ''}${content}</div></main>`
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
    if (ui.busy) return toast(translate("Đang chờ xác nhận lưu."))
    if (target === location.hash) { render(); return }
    if (ui.dirty && !allowDirty) return confirmDialog(translate("Rời khi chưa lưu?"), translate("Những thay đổi chưa được xác nhận sẽ bị bỏ. Bạn có thể quay lại để tiếp tục chỉnh sửa."), translate("Bỏ thay đổi & rời đi"), () => { delete ui.drafts[draftKey()]; ui.dirty = false; ui.errors = {}; navigate(target, true) })
    ui.dirty = false; ui.errors = {}; ui.reviewOpen = false
    if (!target.includes('scenario=')) ui.scenario = 'normal'
    location.hash = target.slice(1)
  }
  const go = (name, params = {}, allowDirty = false) => navigate(url(name, params), allowDirty)
  function toast(message) { clearTimeout(ui.toastTimer); $('#toast').textContent = message; $('#toast').hidden = false; ui.toastTimer = setTimeout(() => { $('#toast').hidden = true }, 3800) }
  function confirmDialog(title, message, cta, action, dangerous = false) {
    const dialog = $('#dialog')
    ui.modalAction = action
    dialog.innerHTML = `<h2 id="dialog-title">${esc(title)}</h2><p>${esc(message)}</p><div class="actions">${button('confirm-modal', esc(cta), `button ${dangerous ? 'danger' : ''}`)}${button('cancel-modal', translate("Quay lại"), 'button outline')}</div>`
    if (!dialog.open) dialog.showModal()
    dialog.querySelector('[data-action="cancel-modal"]').focus()
  }
  function paintErrors() {
    $('#app').querySelectorAll('.field-error').forEach(el => { el.textContent = '' })
    $('#app').querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'))
    for (const [key, message] of Object.entries(ui.errors)) {
      const el = document.getElementById(`${key}-error`)
      if (el) el.textContent = translate(message)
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
    if (ui.imagePending) return toast(translate("Đang kiểm tra ảnh. Chờ ảnh xem trước rồi lưu nhé."))
    if (ui.scenario === 'conflict') return toast(translate("Giải quyết bản mới từ thiết bị khác trước khi lưu."))
    if (['saving', 'network', 'expired', 'locked', 'withdrawn'].includes(ui.scenario)) return toast(translate("Thao tác chưa được xác nhận trong tình huống này."))
    const previousRoute = location.hash
    ui.busy = true
    const f = $('#form-feedback')
    if (f) f.innerHTML = ('<p class="pending" role="status">' + translate("Đang lưu…") + '</p>')
    $('#app').querySelectorAll('button[type=submit],button[data-action=rate],button[data-action=trial-next]').forEach(e => { e.disabled = true })
    await new Promise(resolve => setTimeout(resolve, 350))
    ui.busy = false
    if (ui.scenario === 'save-error') {
      if (f) f.innerHTML = ('<p class="notice error" role="alert">' + translate("Chưa lưu được thay đổi. Nội dung vẫn được giữ. Chọn “Bình thường” trong công cụ review rồi thử lại.") + '</p>')
      toast(translate("Chưa lưu được. Hãy thử lại; thẻ chưa chuyển tiếp."))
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
      if (kind === 'login' && !((data.email === 'demo@nihongo.test' && data.password === 'demo1234') || (ui.registeredEmail && data.email === ui.registeredEmail && data.password === ui.registeredPassword))) return showErrors({ password: translate("Dùng tài khoản demo đã điền sẵn hoặc tài khoản vừa đăng ký giả lập.") })
      return commit(() => {
        if (kind === 'register') { ui.registeredEmail = data.email; ui.registeredName = data.name.trim(); ui.registeredPassword = data.password; go('login'); toast(translate("Đã tạo tài khoản mẫu. Bạn có thể đăng nhập ngay.")); return }
        if (kind === 'login') {
          const returnTo = state.returnTo || url('home')
          if (!ui.reauth) state = M.freshState()
          state.signedIn = true; ui.reauth = false; state.returnTo = ''
          if (data.email === ui.registeredEmail) { state.user.name = ui.registeredName; state.user.email = ui.registeredEmail; state.decks = state.decks.filter(d => !d.owned).map(d => ({ ...d, enrolled: false })); state.events = []; state.notes = {} }
          ui.scenario = 'normal'; navigate(returnTo, true); toast(translate("Đã đăng nhập vào không gian demo.")); return
        }
        if (kind === 'forgot') { go('email-sent'); return }
        state.returnTo = ''; logout(); go('login'); toast(translate("Đã cập nhật mật khẩu giả lập. Đăng nhập lại bằng tài khoản demo."));
      })
    }
    if (kind === 'deck') {
      data.cover = ui.drafts[draftKey()]?.cover ?? (current.name === 'deck-edit' ? deck().cover : '')
      if (showErrors(M.validateDeck(data))) return
      const editId = current.name === 'deck-edit' ? deck().id : undefined
      return commit(() => { const d = M.saveDeck(state, data, editId); if (!d) return toast(translate("Bộ không còn được phép chỉnh sửa.")); go('cards', { id: d.id }); toast(translate("Đã lưu bộ riêng. Thêm những thẻ đầu tiên nhé.")) })
    }
    if (kind === 'card') {
      data.image = ui.drafts[draftKey()]?.image ?? (current.name === 'card-edit' ? card().image : '')
      if (showErrors(M.validateCard(data))) return
      const deckId = deck().id, cardId = current.name === 'card-edit' ? card().id : undefined
      return commit(() => { const c = M.saveCard(state, deckId, data, cardId); if (!c) return toast(translate("Thẻ không còn được phép chỉnh sửa.")); ui.previewCard = null; go('cards', { id: deckId }); toast(translate("Đã lưu thẻ. Tiến độ trước đó được giữ nguyên.")) })
    }
    if (kind === 'start' || kind === 'study-settings') {
      const settings = { front: data.front, reading: data.reading, order: data.order, count: Number(data.count) }
      if (kind === 'study-settings') return commit(() => { state.settings = settings; go('personal'); toast(translate("Đã lưu thiết lập học mặc định.")) })
      const mode = current.params.get('mode') || 'new', deckId = deck().id
      const start = () => commit(() => { const session = M.startSession(state, deckId, mode, settings); if (!session) return toast(translate("Không có thẻ phù hợp với chế độ đã chọn.")); go('study', { id: deckId }) })
      if (state.session && !state.session.completed) return confirmDialog(translate("Bắt đầu phiên mới?"), translate("Kết thúc phiên đang dở. Các lượt đã xác nhận vẫn được giữ."), translate("Kết thúc & học phiên mới"), start)
      return start()
    }
    if (kind === 'note') {
      if ((data.note || '').length > 5000) return showErrors({ note: translate("Ghi chú tối đa 5.000 ký tự.") })
      const cardId = card().id
      return commit(() => { state.notes[cardId] = data.note.trim(); const studyBack = current.params.get('from') === 'study'; go(studyBack ? 'answer' : deck().owned ? 'owned-deck' : 'deck', { id: id() }); toast(translate("Đã lưu ghi chú của riêng bạn.")) })
    }
    if (kind === 'profile') {
      if (!data.name?.trim() || data.name.trim().length > 100) return showErrors({ name: translate("Tên cần từ 1 đến 100 ký tự.") })
      const image = ui.drafts[draftKey()]?.avatar ?? state.user.avatar
      return commit(() => { state.user.name = data.name.trim(); state.user.avatar = image; go('personal'); toast(translate("Đã lưu hồ sơ.")) })
    }
    if (kind === 'settings') return commit(() => { state.user.timezone = data.timezone; go('personal'); toast(translate("Đã lưu thiết lập chung.")) })
    if (kind === 'delete-account') {
      const errors = {}
      if (data.current !== 'demo1234') errors.current = translate("Dùng mật khẩu demo1234 để xác thực lại.")
      if (!data.confirmDelete) errors.confirmDelete = translate("Cần xác nhận đã hiểu ảnh hưởng.")
      if (showErrors(errors)) return
      return confirmDialog(translate("Yêu cầu xóa tài khoản?"), translate("Tài khoản mẫu sẽ ngừng sử dụng. Bộ riêng, ghi chú và tiến độ nằm trong phạm vi xử lý xóa."), translate("Gửi yêu cầu xóa"), () => commit(() => { logout(); go('deletion-status', {}, true) }), true)
    }
  }
  const actions = {
    'skip-to-content': () => $('#screen-content').focus(),
    'toggle-review': () => { ui.reviewOpen = !ui.reviewOpen; review(); $('[data-action="toggle-review"]').focus() },
    'cancel-modal': () => { $('#dialog').close(); ui.modalAction = null },
    'confirm-modal': () => { const fn = ui.modalAction; ui.modalAction = null; $('#dialog').close(); fn?.() },
    'terms': () => confirmDialog(translate("Điều khoản mẫu"), translate("Đây là mockup cục bộ, không thu thập hoặc gửi dữ liệu. Chỉ nhập thông tin giả. Điều khoản và thời hạn xóa dữ liệu production phải được chốt trước phát hành."), translate("Đã hiểu"), () => {}),
    'login-gate': () => { state.returnTo = location.hash; go('login') },
    'reauth': () => { const params = Object.fromEntries(current.params); delete params.scenario; state.returnTo = url(current.name, params); ui.reauth = true; ui.scenario = 'normal'; state.signedIn = false; go('login', {}, true) },
    'retry': () => { ui.scenario = 'normal'; syncScenario(); render() },
    'new-reset-link': () => { ui.scenario = 'normal'; go('forgot') },
    'leave-content': () => { state.session = null; go('discover') },
    'guest': () => { if (ui.dirty) return confirmDialog(translate("Chuyển sang khách?"), translate("Thay đổi chưa lưu sẽ bị bỏ. Dữ liệu riêng trong phiên demo sẽ được xóa khỏi bộ nhớ."), translate("Chuyển sang khách"), logout); logout() },
    'demo-user': () => { const run = () => { state = M.freshState(); ui.dirty = false; ui.drafts = {}; ui.scenario = 'normal'; ui.locked = false; go('home', {}, true); render() }; if (ui.dirty) return confirmDialog(translate("Mở người học mẫu?"), translate("Thay đổi chưa lưu sẽ bị bỏ."), translate("Mở người học mẫu"), run); run() },
    'reset-demo': () => confirmDialog(translate("Bắt đầu lại bản demo?"), translate("Toàn bộ thay đổi mẫu sẽ được thay bằng dữ liệu ban đầu."), translate("Reset dữ liệu mẫu"), () => { state = M.freshState(); Object.assign(ui, { drafts: {}, image: {}, dirty: false, scenario: 'normal', locked: false, previewCard: null, registeredEmail: '', registeredName: '', registeredPassword: '' }); go('home', {}, true); render(); toast(translate("Đã khôi phục dữ liệu mẫu.")) }),
    'try': () => { const s = M.startSession(state, deck().id, 'trial', { ...state.settings, count: 5 }); if (!s) return toast(translate("Không có thẻ để học thử.")); go('trial', { id: deck().id }) },
    'enroll': el => {
      const deckId = el.dataset.deck || deck().id
      if (!state.signedIn) { state.returnTo = url('deck', { id: deckId }); go('login'); toast(translate("Đăng nhập để thêm bộ vào thư viện.")); return }
      commit(() => { M.setEnrollment(state, deckId, true); go('deck', { id: deckId }); toast(translate("Đã thêm bộ vào thư viện. Tiến độ cũ được giữ.")) })
    },
    'remove-deck': () => confirmDialog(translate("Gỡ khỏi thư viện?"), translate("Bộ sẽ ngừng xuất hiện trong danh sách ôn. Tiến độ và ghi chú được giữ để khôi phục khi thêm lại."), translate("Gỡ bộ"), () => commit(() => { M.setEnrollment(state, id(), false); go('library'); toast(translate("Đã gỡ bộ khỏi thư viện.")) })),
    'archive-deck': () => confirmDialog(translate("Lưu trữ bộ riêng?"), translate("Bộ ngừng tham gia phiên học mới. Tiến độ được giữ lại và bạn có thể khôi phục sau."), translate("Lưu trữ"), () => commit(() => { M.archiveDeck(state, id(), true); go('library', { scope: 'archived' }) })),
    'restore-deck': () => commit(() => { M.archiveDeck(state, id(), false); toast(translate("Đã khôi phục bộ. Thẻ lưu trữ riêng vẫn giữ nguyên.")) }),
    'remove-card': el => { const cardId = el.dataset.card; const learned = state.events.some(e => e.cardId === cardId); confirmDialog(learned ? translate("Lưu trữ thẻ đã học?") : translate("Xóa thẻ này?"), learned ? translate("Thẻ ngừng tham gia phiên mới. Tiến độ vẫn được giữ.") : translate("Thẻ chưa có lượt học sẽ bị xóa vĩnh viễn khỏi dữ liệu demo."), learned ? translate("Lưu trữ thẻ") : translate("Xóa thẻ"), () => commit(() => { M.removeCard(state, id(), cardId); toast(learned ? translate("Đã lưu trữ thẻ.") : translate("Đã xóa thẻ chưa học.")) }), !learned) },
    'restore-card': el => commit(() => { const c = deck().cards.find(c => c.id === el.dataset.card); if (c) c.archived = false; toast(translate("Đã khôi phục thẻ.")) }),
    'reset-progress': () => confirmDialog(translate("Học lại từ đầu?"), `${M.progress(state, deck()).total} ${translate("thẻ sẽ được đưa về chu kỳ học mới. Phiên liên quan kết thúc. Ghi chú và lịch sử trước đó vẫn được giữ.")}`, translate("Đặt lại tiến độ"), () => commit(() => { M.resetProgress(state, id()); toast(translate("Đã đặt lại tiến độ của bộ này.")) }), true),
    'flip': () => { M.flip(state); if (current.name === 'trial') render(); else go('answer', { id: state.session.deckId }) },
    'hint': () => { if (state.session) state.session.hint = true; render() },
    'rate': el => commit(() => { const s = state.session; if (!M.rate(state, Number(el.dataset.rating))) return; go(s.completed ? 'result' : 'study', { id: s.deckId }); if (!s.completed) render() }),
    'trial-next': () => commit(() => { const s = state.session; M.rate(state, 2); if (s.completed) go('trial-result', { id: s.deckId }); else render() }),
    'pause': () => {
      if (current.name === 'trial') return confirmDialog(translate("Kết thúc học thử?"), translate("Lượt thử không lưu tiến độ. Bạn có thể bắt đầu lại bất cứ lúc nào."), translate("Kết thúc lượt thử"), () => { const d = state.session?.deckId || id(); state.session = null; go('deck', { id: d }) })
      if (state.session && !state.session.completed) state.session.paused = true
      go('paused')
    },
    'resume': () => { const s = state.session; if (!s || s.completed) return go('result'); s.paused = false; go(s.mode === 'trial' ? 'trial' : s.flipped ? 'answer' : 'study', { id: s.deckId }) },
    'preview-draft': () => { capture(); const d = ui.drafts[draftKey()]; d.image = d.image ?? (current.name === 'card-edit' ? card().image : ''); if (showErrors(M.validateCard(d))) return; ui.previewCard = { ...d }; ui.previewBack = location.hash; ui.previewHint = false; ui.dirty = false; go('preview', { id: id(), draft: '1' }, true) },
    'preview-back': () => { const target = ui.previewBack || url(deck().owned ? 'cards' : 'deck', { id: id() }); ui.previewHint = false; navigate(target, true) },
    'preview-flip': () => { const params = Object.fromEntries(current.params); params.side = params.side === 'back' ? 'front' : 'back'; go('preview', params, true) },
    'preview-hint': () => { ui.previewHint = true; render() },
    'remove-image': el => { capture(); const k = el.dataset.key; ui.drafts[draftKey()][k] = ''; delete ui.errors[k]; ui.dirty = true; render() },
    'delete-note': () => confirmDialog(translate("Xóa ghi chú riêng?"), translate("Nội dung thẻ gốc và tiến độ học không thay đổi."), translate("Xóa ghi chú"), () => commit(() => { delete state.notes[card().id]; go('deck', { id: id() }); toast(translate("Đã xóa ghi chú riêng.")) }), true),
    'logout': () => confirmDialog(translate("Đăng xuất khỏi thiết bị?"), translate("Dữ liệu riêng trong bộ nhớ demo sẽ được xóa khỏi thiết bị. Không mô phỏng đăng xuất tất cả thiết bị."), translate("Đăng xuất"), logout),
    'takeover': () => { ui.scenario = 'normal'; syncScenario(); render(); toast(translate("Đã chuyển quyền học giả lập sang thiết bị này.")) },
    'use-latest': () => { delete ui.drafts[draftKey()]; ui.dirty = false; ui.scenario = 'normal'; syncScenario(); render(); toast(translate("Đã tải bản mẫu mới nhất.")) },
    'merge': () => { capture(); ui.scenario = 'normal'; ui.dirty = true; syncScenario(); render(); toast(translate("Bản nhập được giữ để bạn hợp nhất và lưu lại.")) },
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
  document.addEventListener('input', e => { if (!e.target.matches('[data-interface-language]') && e.target.closest('#app form') && e.target.closest('form').dataset.form !== 'filter') { capture(); ui.dirty = true } })
  document.addEventListener('change', async e => {
    if (e.target.matches('[data-interface-language]')) {
      if (ui.busy) {
        if (web) e.target.value = preferences.locale
        else $(`[data-interface-language][value="${preferences.locale}"]`).checked = true
        return
      }
      capture()
      preferences.set(e.target.value)
      render()
      $('select[data-interface-language], [data-interface-language]:checked')?.focus()
      return
    }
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
      try { const probe = new Image(); probe.src = image; await probe.decode() } catch { URL.revokeObjectURL(image); ui.errors[key] = translate("Không đọc được nội dung ảnh."); paintErrors(); return }
      if (formKey !== draftKey()) { URL.revokeObjectURL(image); return }
      capture(); ui.drafts[formKey][key] = image; delete ui.errors[key]; ui.dirty = true; render()
    } catch { ui.errors[key] = translate("Không đọc được tệp ảnh. Hãy chọn lại."); paintErrors() }
    finally { ui.imagePending = false }
  })
  $('#dialog').addEventListener('close', () => { ui.modalAction = null })
  window.addEventListener('hashchange', () => {
    const next = route()
    if (ui.busy) { window.history.replaceState(null, '', url(current.name, Object.fromEntries(current.params))); return }
    if (ui.dirty) {
      const target = location.hash
      window.history.replaceState(null, '', url(current.name, Object.fromEntries(current.params)))
      confirmDialog(translate("Rời khi chưa lưu?"), translate("Nội dung đang nhập chưa được lưu. Bạn muốn bỏ thay đổi?"), translate("Bỏ thay đổi"), () => { delete ui.drafts[draftKey()]; ui.dirty = false; navigate(target, true) })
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
