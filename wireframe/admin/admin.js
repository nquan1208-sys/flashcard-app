const mock = typeof module === 'undefined' ? window.Mock : require('../app/mock.js')
const levels = ['N5', 'N4', 'N3', 'N2', 'N1']
const topics = ['Trường học', 'Công việc', 'Đời sống']
const statuses = {
  draft: 'Nháp', published: 'Đã xuất bản', archived: 'Lưu trữ', withdrawn: 'Gỡ khẩn cấp',
  active: 'Hoạt động', locked: 'Bị khóa', deleting: 'Đang xóa', deleted: 'Đã xóa',
}
const roles = { admin: 'Quản trị viên', learner: 'Người học' }
const password = 'demo1234'
const day = 86400000

function freshAdminState() {
  const now = Date.now()
  const [school, work] = mock.freshState().decks.filter(deck => !deck.owned)
  const seedDeck = (deck, status, offset) => ({
    id: deck.id, title: deck.title, description: deck.description, level: deck.level, topic: deck.topic,
    status, cover: '', updated: now - offset * day,
    cards: deck.cards.map(card => ({
      ...card, status: status === 'published' ? 'active' : 'draft',
      image: card.image ? '../app/' + card.image : '', learned: status === 'published',
    })),
  })
  const decks = [
    seedDeck(school, 'published', 0), seedDeck(work, 'draft', 1),
    { id: 'daily', title: 'N5 · Lời chào hằng ngày', description: 'Từ vựng và mẫu câu dùng khi gặp gỡ.', level: 'N5', topic: 'Đời sống', cover: '', status: 'archived', updated: now - 2 * day,
      cards: [{ ...school.cards[6], id: 'daily-1', status: 'active', learned: true }] },
    { id: 'library', title: 'N5 · Trong thư viện', description: 'Từ vựng khi đọc và mượn sách.', level: 'N5', topic: 'Trường học', cover: '', status: 'draft', updated: now - 3 * day, cards: [] },
  ]
  const users = [
    { id: 'u-01', email: 'admin@nihongo.test', role: 'admin', status: 'active', created: now - 30 * day },
    { id: 'u-02', email: 'learner@nihongo.test', role: 'learner', status: 'active', created: now - 21 * day },
    { id: 'u-03', email: 'locked@nihongo.test', role: 'learner', status: 'locked', created: now - 14 * day },
  ]
  return {
    decks, users, nextId: 1,
    audit: [
      { action: 'Xuất bản bộ', actor: users[0].email, target: school.title, href: '#deck/n5', when: decks[0].updated, reason: 'Đã kiểm tra nội dung mẫu.' },
      { action: 'Lưu trữ bộ', actor: users[0].email, target: decks[2].title, href: '#deck/daily', when: decks[2].updated, reason: 'Ngừng giới thiệu bộ trong Khám phá.' },
      { action: 'Khóa tài khoản', actor: users[0].email, target: users[2].email, href: '#users/u-03', when: now - 4 * day, reason: 'Tài khoản mẫu cho trạng thái bị khóa.' },
    ],
  }
}

function login(users, email, enteredPassword) {
  const user = users.find(item => item.email === email.trim().toLowerCase())
  if (!user || enteredPassword !== password) return { error: 'Email hoặc mật khẩu chưa đúng.' }
  if (user.status !== 'active') return { error: 'Tài khoản này hiện không thể đăng nhập.' }
  if (user.role !== 'admin') return { error: 'Tài khoản này không có quyền quản trị.' }
  return { user }
}

const searchMatches = (text, query) => text.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))

function filterDecks(decks, query, status, level = '', topic = '') {
  return decks.filter(deck => (!status || deck.status === status) &&
    (!level || deck.level === level) && (!topic || deck.topic === topic) &&
    searchMatches(deck.title + ' ' + deck.topic, query))
}

function publicationError(cards) {
  if (!cards.length) return 'Thêm ít nhất một thẻ đủ điều kiện để xuất bản.'
  if (cards.some(card => Object.keys(mock.validateCard(card)).length)) return 'Sửa các trường bắt buộc còn lỗi trước khi xuất bản.'
  return ''
}

function accountChangeError(users, user, change, reason, reauth) {
  if (!reason.trim()) return 'Nhập lý do thay đổi.'
  const roleChange = 'role' in change
  if (roleChange && (user.status !== 'active' || reauth !== password)) {
    return user.status === 'active' ? 'Mật khẩu xác thực lại chưa đúng.' : 'Chỉ đổi vai trò của tài khoản hoạt động.'
  }
  if (user.role === 'admin' && user.status === 'active' && (change.role === 'learner' || change.status === 'locked') &&
      !users.some(other => other !== user && other.role === 'admin' && other.status === 'active')) {
    return 'Cần giữ ít nhất một quản trị viên hoạt động.'
  }
  return ''
}

if (typeof module !== 'undefined') module.exports = { freshAdminState, login, filterDecks, publicationError, accountChangeError }
else mountAdmin()

function mountAdmin() {
  // shortcut: demo state resets on reload, use the authenticated backend for production.
  const state = freshAdminState()
  const app = document.querySelector('#app')
  const dialog = document.querySelector('#dialog')
  const notice = document.querySelector('#notice')
  const routes = { overview: 'Tổng quan', decks: 'Bộ thẻ', users: 'Người dùng', audit: 'Nhật ký' }
  const symbols = { overview: '▦', decks: '▤', users: '♙', audit: '≡' }
  const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' })
  const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
  let session
  let noticeTimer
  let dialogOrigin

  function escape(value = '') {
    return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
  }

  const badge = status => '<span class="badge ' + status + '">' + statuses[status] + '</span>'
  const symbol = value => '<span class="symbol" aria-hidden="true">' + value + '</span>'
  const brand = '<span class="mark" aria-hidden="true">あ</span><span>Nihongo Cards<small>Quản trị nội dung</small></span>'
  const options = (choices, selected) => Object.entries(choices).map(([value, label]) =>
    '<option value="' + escape(value) + '"' + (value === selected ? ' selected' : '') + '>' + escape(label) + '</option>').join('')
  const choices = values => Object.fromEntries(values.map(value => [value, value]))
  const formValues = form => Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, typeof value === 'string' && key !== 'password' && key !== 'reauth' ? value.trim() : value]))
  const field = (label, html, wide = false) => '<label class="field' + (wide ? ' full' : '') + '">' + label + html + '</label>'
  const input = (key, value = '', attributes = '') => '<input name="' + key + '" value="' + escape(value) + '" ' + attributes + '>'
  const textarea = (key, value = '', max = 2000) => '<textarea name="' + key + '" maxlength="' + max + '">' + escape(value) + '</textarea>'
  const action = (label, name, data = '', style = '') => '<button type="button" class="button ' + style + '" data-action="' + name + '" data-id="' + escape(data) + '">' + label + '</button>'
  const link = (label, href, style = '') => '<a class="button ' + style + '" href="' + escape(href) + '">' + label + '</a>'
  const heading = (title, description, actions = '') => '<div class="heading"><div><h1 id="page-title">' + escape(title) +
    '</h1>' + (description ? '<p>' + description + '</p>' : '') + '</div><div class="actions">' + actions + '</div></div>'
  const table = (columns, rows) => '<div class="table-scroll" tabindex="0" role="region" aria-label="' + escape(columns[0] + ' và các cột liên quan') +
    '"><table><thead><tr>' + columns.map(column => '<th scope="col">' + column + '</th>').join('') +
    '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'
  const empty = message => '<p class="empty">' + message + '</p>'
  const sampleArt = '<div class="hero-art" aria-hidden="true"><div class="sample-stack"><div class="sample-card"><strong lang="ja">学校</strong><small lang="ja">がっこう</small></div></div></div>'
  const rowTitle = (title, meta, mark, image) => '<div class="item"><span class="thumb" aria-hidden="true">' +
    (image ? '<img src="' + escape(image) + '" alt="">' : escape(mark)) +
    '</span><div><strong>' + escape(title) + '</strong>' + (meta ? '<small>' + escape(meta) + '</small>' : '') + '</div></div>'
  const deckMeta = deck => [deck.level, deck.topic].filter(Boolean).join(' · ')

  function showNotice(message) {
    clearTimeout(noticeTimer)
    notice.textContent = message
    noticeTimer = setTimeout(() => { notice.textContent = '' }, 4500)
  }

  function loginView(message = '') {
    app.innerHTML = '<main class="login" id="main" tabindex="-1"><section class="login-main"><div class="brand">' + brand +
      '</div><h1 id="page-title">Đăng nhập</h1><p class="muted">Truy cập web quản trị bộ thẻ tiếng Nhật.</p>' +
      '<form class="form" id="login-form">' +
      field('Email', input('email', 'admin@nihongo.test', 'type="email" required autocomplete="off"')) +
      field('Mật khẩu', input('password', password, 'type="password" required autocomplete="off"')) +
      '<p class="hint">Dùng dữ liệu mẫu. Có thể thử <strong>learner@nihongo.test</strong> hoặc <strong>locked@nihongo.test</strong> với mật khẩu demo1234.</p>' +
      '<p role="alert" class="error form-error">' + escape(message) + '</p><button class="button primary">Đăng nhập</button></form></section>' +
      '<section class="login-side">' + sampleArt + '<h2>Bộ thẻ tiếng Nhật</h2><p>Soạn thẻ, kiểm tra hai mặt và xuất bản.</p></section></main>'
    app.querySelector('form').onsubmit = event => {
      event.preventDefault()
      const values = formValues(event.currentTarget)
      const result = login(state.users, values.email, values.password)
      if (result.error) {
        app.querySelector('.form-error').textContent = result.error
        return
      }
      session = result.user
      if (!location.hash || location.hash === '#main') location.hash = 'overview'
      else render(true)
    }
  }

  function overviewView() {
    const stats = [
      ['Bộ thẻ chính thức', state.decks.length, '▤'],
      ['Bộ đang nháp', state.decks.filter(deck => deck.status === 'draft').length, '◷'],
      ['Bộ đã xuất bản', state.decks.filter(deck => deck.status === 'published').length, '✓'],
      ['Tổng số thẻ', state.decks.reduce((sum, deck) => sum + deck.cards.length, 0), '▥'],
    ]
    return '<section class="hero"><div class="hero-copy"><h1 id="page-title">Tổng quan nội dung</h1><p>Quản lý bộ thẻ tiếng Nhật từ bản nháp đến thư viện người học.</p>' +
      action('＋ Tạo bộ thẻ', 'deck-form', '', 'primary') + '</div>' + sampleArt + '</section>' +
      '<dl class="stats" aria-label="Tổng quan nội dung">' + stats.map(([title, value, icon]) =>
        '<div class="stat"><dt>' + title + symbol(icon) + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>' +
      '<section class="panel" aria-labelledby="recent-title"><div class="section-head"><h2 id="recent-title">Bộ thẻ vừa cập nhật</h2>' +
      link('Xem tất cả →', '#decks') + '</div>' + deckTable([...state.decks].sort((a, b) => b.updated - a.updated).slice(0, 4)) + '</section>'
  }

  function deckTable(decks) {
    if (!decks.length) return empty('Không tìm thấy bộ thẻ phù hợp.')
    return table(['Bộ thẻ', 'Số thẻ', 'Trạng thái', 'Cập nhật', 'Thao tác'], decks.map(deck =>
      '<tr><td>' + rowTitle(deck.title, deckMeta(deck), 'あ', deck.cover) + '</td><td>' + deck.cards.length +
      '</td><td>' + badge(deck.status) + '</td><td>' + date.format(deck.updated) + '</td><td>' +
      link('Mở bộ <span aria-hidden="true">→</span><span class="sr-only"> ' + escape(deck.title) + '</span>', '#deck/' + deck.id) + '</td></tr>'))
  }

  function selectFilter(name, label, items) {
    return '<select name="' + name + '" aria-label="' + label + '">' + options(items, '') + '</select>'
  }

  function decksView() {
    return heading('Bộ thẻ chính thức', 'Tìm, biên tập và kiểm tra nội dung trước khi xuất bản.', action('＋ Tạo bộ thẻ', 'deck-form', '', 'primary')) +
      '<section class="panel" aria-label="Danh sách bộ thẻ"><form class="toolbar filters" id="deck-filters">' +
      input('query', '', 'type="search" aria-label="Tìm bộ thẻ" placeholder="Tìm theo tên hoặc chủ đề"') +
      selectFilter('status', 'Trạng thái bộ', { '': 'Mọi trạng thái', draft: statuses.draft, published: statuses.published, archived: statuses.archived, withdrawn: statuses.withdrawn }) +
      selectFilter('level', 'Cấp độ', { '': 'Mọi cấp độ', ...choices(levels) }) +
      selectFilter('topic', 'Chủ đề', { '': 'Mọi chủ đề', ...choices(topics) }) +
      '</form><div id="results"></div><p class="table-footer" id="count" aria-live="polite"></p></section>'
  }

  function deckView(deck) {
    const held = ['archived', 'withdrawn'].includes(deck.status)
    const controls = [
      action('Xem trước bộ', 'deck-preview', deck.id, 'soft'),
      action('Sửa thông tin', 'deck-form', deck.id),
      ...(held ? [action('Khôi phục về nháp', 'deck-status', 'draft')] : []),
      ...(deck.status === 'draft' ? [action('Xuất bản bộ', 'deck-status', 'published', 'primary')] : []),
      ...(!held ? [action('Lưu trữ bộ', 'deck-status', 'archived')] : []),
      ...(deck.status === 'published' || deck.status === 'archived' ? [action('Gỡ khẩn cấp', 'deck-status', 'withdrawn', 'danger')] : []),
    ]
    const rows = deck.cards.map((card, index) => {
      const canEdit = !held && !['archived', 'withdrawn'].includes(card.status)
      const buttons = [
        action('Xem trước', 'card-preview', card.id),
        ...(canEdit ? [action('Sửa', 'card-form', card.id)] : []),
        action('Trạng thái', 'card-status-menu', card.id),
      ]
      const move = (offset, label, arrow) => '<button type="button" class="icon-button" data-action="move-card" data-id="' + card.id +
        '" data-offset="' + offset + '" aria-label="' + label + ' ' + escape(card.front || 'thẻ ảnh') + '"' +
        (held || !deck.cards[index + offset] ? ' disabled' : '') + '>' + arrow + '</button>'
      return '<tr><td>' + rowTitle(card.front || 'Thẻ ảnh', card.reading, String(index + 1), card.image) +
        '</td><td class="card-meaning">' + escape(card.meaning) + '</td><td>' + badge(card.status) +
        '</td><td><div class="row-actions">' + move(-1, 'Đưa lên', '↑') + move(1, 'Đưa xuống', '↓') +
        '</div></td><td><div class="row-actions">' + buttons.join('') + '</div></td></tr>'
    })
    return '<a class="back-link" href="#decks">← Tất cả bộ thẻ</a>' +
      heading(deck.title, escape(deckMeta(deck)) + ' ' + badge(deck.status)) +
      '<div class="deck-detail"><div class="deck-summary">' + (deck.cover ? '<img src="' + escape(deck.cover) + '" alt="Ảnh bìa bộ thẻ">' : '') +
      (deck.description ? '<p>' + escape(deck.description) + '</p>' : '') + '</div><div class="actions">' + controls.join('') + '</div></div>' +
      '<section class="panel"><div class="section-head"><h2>Thẻ trong bộ</h2>' + (!held ? action('＋ Thêm thẻ', 'card-form', '', 'primary') : '') + '</div>' +
      (rows.length ? table(['Mặt trước', 'Nghĩa / đáp án', 'Trạng thái', 'Thứ tự', 'Thao tác'], rows) : empty('Bộ chưa có thẻ. Thêm thẻ đầu tiên để xem trước nội dung.')) + '</section>'
  }

  function usersView(selected) {
    return heading('Người dùng', 'Quản lý trạng thái tài khoản và quyền truy cập web admin.') +
      '<section class="panel" aria-label="Danh sách tài khoản"><form class="toolbar filters" id="user-filters">' +
      input('query', selected?.email || '', 'type="search" aria-label="Tìm tài khoản" placeholder="Tìm theo email hoặc mã tài khoản"') +
      selectFilter('role', 'Vai trò', { '': 'Mọi vai trò', ...roles }) +
      selectFilter('status', 'Trạng thái tài khoản', { '': 'Mọi trạng thái', active: statuses.active, locked: statuses.locked, deleting: statuses.deleting, deleted: statuses.deleted }) +
      '</form><div id="results"></div><p class="table-footer" id="count" aria-live="polite"></p></section>'
  }

  function userTable(users) {
    if (!users.length) return empty('Không tìm thấy tài khoản phù hợp.')
    return table(['Tài khoản', 'Vai trò', 'Trạng thái', 'Ngày tạo', 'Thao tác'], users.map(user =>
      '<tr><td>' + rowTitle(user.email, user.id, user.role === 'admin' ? 'AD' : 'NH') +
      '</td><td>' + roles[user.role] + '</td><td>' + badge(user.status) + '</td><td>' + date.format(user.created) +
      '</td><td><div class="row-actions">' +
      (['active', 'locked'].includes(user.status) ? action(user.status === 'active' ? 'Khóa' : 'Mở khóa', 'account-status', user.id, user.status === 'active' ? 'danger' : '') : '') +
      (user.status === 'active' ? action('Đổi vai trò', 'account-role', user.id) : '') + '</div></td></tr>'))
  }

  function auditView() {
    const actors = [...new Set(state.audit.map(entry => entry.actor))]
    const actions = [...new Set(state.audit.map(entry => entry.action))]
    return heading('Nhật ký quản trị', 'Theo dõi các thay đổi nội dung và quyền truy cập.') +
      '<section class="panel" aria-label="Danh sách nhật ký"><form class="toolbar filters" id="audit-filters">' +
      selectFilter('actor', 'Người thực hiện', { '': 'Mọi người thực hiện', ...choices(actors) }) +
      selectFilter('action', 'Hành động', { '': 'Mọi hành động', ...choices(actions) }) +
      input('target', '', 'type="search" aria-label="Tìm đối tượng" placeholder="Tìm theo đối tượng"') +
      field('Từ ngày', input('from', '', 'type="date"')) + field('Đến ngày', input('to', '', 'type="date"')) +
      '</form><div id="results"></div><div class="table-footer audit-footer"><span id="count" aria-live="polite"></span><div id="pagination" class="actions"></div></div></section>'
  }

  function bindFilters() {
    const form = app.querySelector('.filters')
    if (!form) return
    const results = app.querySelector('#results')
    const count = app.querySelector('#count')
    let page = 0
    function update() {
      const values = formValues(form)
      if (form.id === 'deck-filters') {
        const visible = filterDecks(state.decks, values.query, values.status, values.level, values.topic)
        results.innerHTML = deckTable(visible)
        count.textContent = visible.length + ' / ' + state.decks.length + ' bộ thẻ'
      } else if (form.id === 'user-filters') {
        const visible = state.users.filter(user => searchMatches(user.email + ' ' + user.id, values.query) &&
          (!values.role || user.role === values.role) && (!values.status || user.status === values.status))
        results.innerHTML = userTable(visible)
        count.textContent = visible.length + ' / ' + state.users.length + ' tài khoản'
      } else {
        const pagination = app.querySelector('#pagination')
        if (values.from && values.to && values.from > values.to) {
          results.innerHTML = empty('Ngày kết thúc phải từ ngày bắt đầu trở đi.')
          count.textContent = ''
          pagination.replaceChildren()
          return
        }
        const start = values.from ? new Date(values.from + 'T00:00:00').getTime() : -Infinity
        const end = values.to ? new Date(values.to + 'T23:59:59.999').getTime() : Infinity
        const entries = state.audit.filter(entry => (!values.actor || entry.actor === values.actor) &&
          (!values.action || entry.action === values.action) && searchMatches(entry.target, values.target) &&
          entry.when >= start && entry.when <= end)
        const pageSize = 8
        const total = Math.ceil(entries.length / pageSize)
        results.innerHTML = entries.length ? table(['Hành động', 'Đối tượng', 'Người thực hiện', 'Thời điểm', 'Lý do'],
          entries.slice(page * pageSize, (page + 1) * pageSize).map(entry => '<tr><td><strong>' + escape(entry.action) +
            '</strong></td><td><a class="text-link" href="' + escape(entry.href) + '">' + escape(entry.target) + '</a></td><td>' +
            escape(entry.actor) + '</td><td>' + dateTime.format(entry.when) + '</td><td>' + escape(entry.reason || '—') + '</td></tr>')) :
          empty('Không tìm thấy nhật ký phù hợp.')
        count.textContent = entries.length + ' mục' + (total > 1 ? ' · Trang ' + (page + 1) + '/' + total : '')
        pagination.replaceChildren()
        if (total > 1) {
          for (const [label, offset] of [['Trang trước', -1], ['Trang sau', 1]]) {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'button'
            button.textContent = label
            button.disabled = page + offset < 0 || page + offset >= total
            button.onclick = () => { page += offset; update(); count.tabIndex = -1; count.focus() }
            pagination.append(button)
          }
        }
      }
    }
    form.oninput = () => { page = 0; update() }
    form.onsubmit = event => event.preventDefault()
    update()
  }

  function render(focus = false) {
    if (dialog.open) dialog.close()
    if (!session || session.role !== 'admin' || session.status !== 'active') {
      const message = session ? 'Phiên quản trị đã kết thúc do thay đổi quyền hoặc trạng thái tài khoản.' : ''
      session = null
      document.title = 'Đăng nhập · Nihongo Cards'
      loginView(message)
    } else {
      const [page, id] = location.hash.slice(1).split('/')
      const navPage = page === 'deck' ? 'decks' : Object.hasOwn(routes, page) ? page : 'overview'
      const deck = page === 'deck' && state.decks.find(item => item.id === id)
      const selected = page === 'users' && state.users.find(user => user.id === id)
      let body
      if (page === 'deck') {
        body = deck ? deckView(deck) : heading('Không tìm thấy bộ thẻ', '', link('Về danh sách bộ', '#decks'))
      } else {
        body = { overview: overviewView, decks: decksView, users: () => usersView(selected), audit: auditView }[navPage]()
      }
      app.innerHTML = '<div class="shell"><aside class="sidebar"><a class="brand" href="#overview">' + brand +
        '</a><nav aria-label="Điều hướng quản trị">' + Object.entries(routes).map(([route, label]) =>
          '<a href="#' + route + '"' + (navPage === route ? ' aria-current="page"' : '') + '>' + symbol(symbols[route]) + label + '</a>').join('') +
        '</nav><div class="account"><div class="identity"><span class="avatar" aria-hidden="true">AD</span><div><strong>Quản trị viên</strong><small>' +
        escape(session.email) + '</small></div></div><button type="button" class="logout" data-action="logout">Đăng xuất</button></div></aside>' +
        '<div class="workspace"><header class="topbar"><div class="crumb">Quản trị <span aria-hidden="true">/</span><strong>' +
        routes[navPage] + '</strong></div><span class="demo">Dữ liệu mẫu · Lưu trong phiên</span></header>' +
        '<main id="main" tabindex="-1">' + body + '</main></div></div>'
      document.title = (deck?.title || routes[navPage]) + ' · Nihongo Cards'
      bindFilters()
    }
    if (focus) app.querySelector('#main').focus()
  }

  function openDialog(title, body) {
    if (!dialog.open) dialogOrigin = document.activeElement
    dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + escape(title) +
      '</h2><button class="icon-button" type="button" data-close aria-label="Đóng">×</button></div>' + body
    dialog.querySelector('[data-close]').onclick = () => dialog.close()
    if (!dialog.open) dialog.showModal()
    else dialog.querySelector('[data-close]').focus()
  }

  function formDialog(title, fields, submit, save) {
    openDialog(title, '<form class="form" novalidate>' + fields + '<p id="form-error" class="error form-error" role="alert"></p>' +
      '<div class="dialog-actions"><button class="button" type="button" data-cancel>Hủy</button><button class="button primary">' +
      submit + '</button></div></form>')
    const form = dialog.querySelector('form')
    form.querySelector('[data-cancel]').onclick = () => dialog.close()
    form.onsubmit = event => {
      event.preventDefault()
      form.querySelectorAll('[aria-invalid]').forEach(control => {
        control.removeAttribute('aria-invalid')
        control.removeAttribute('aria-errormessage')
      })
      errors(form, save(formValues(form)) || {})
    }
    return form
  }

  function errors(form, validation) {
    const entries = Object.entries(validation)
    form.querySelector('#form-error').textContent = entries.map(([, message]) => message).join(' ')
    for (const [key] of entries) {
      const control = form.elements.namedItem(key)
      if (control) {
        control.setAttribute('aria-invalid', 'true')
        control.setAttribute('aria-errormessage', 'form-error')
      }
    }
    if (entries.length) form.elements.namedItem(entries[0][0])?.focus()
  }

  function imageField(name, label) {
    return '<div class="field full">' + field(label, '<input type="file" name="' + name + '" accept="image/jpeg,image/png,image/webp" aria-describedby="image-hint image-error">') +
      '<p id="image-hint" class="hint">JPEG, PNG hoặc WebP · Tối đa 5 MB</p><p id="image-error" class="error" role="alert"></p>' +
      '<div class="media" hidden><img alt="' + escape(label) + ' xem trước"><button type="button" class="button" data-remove-image>Gỡ ảnh</button></div></div>'
  }

  function bindImage(form, name, initial) {
    const control = form.elements.namedItem(name)
    const media = form.querySelector('.media')
    const preview = media.querySelector('img')
    const remove = media.querySelector('button')
    const error = form.querySelector('#image-error')
    let value = initial || ''
    let pending = false
    let selection = 0
    function update() {
      media.hidden = !value && !error.textContent && !pending
      preview.hidden = !value
      remove.textContent = error.textContent || pending ? 'Bỏ tệp đang chọn' : 'Gỡ ảnh'
      if (value) preview.src = value
      else preview.removeAttribute('src')
    }
    update()
    control.onchange = async () => {
      const file = control.files[0]
      if (!file) return
      const current = ++selection
      pending = true
      error.textContent = ''
      control.removeAttribute('aria-invalid')
      update()
      try {
        let problem = mock.validateImage(file)
        if (!problem) {
          const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer())
          problem = mock.validateImage(file, signature)
        }
        if (problem) throw new Error(problem)
        const source = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'))
          reader.readAsDataURL(file)
        })
        const image = new Image()
        image.src = source
        await image.decode().catch(() => { throw new Error('Tệp ảnh không thể hiển thị.') })
        if (selection === current) {
          value = source
          form.dispatchEvent(new Event('imagechange'))
        }
      } catch (problem) {
        if (selection === current) {
          control.value = ''
          error.textContent = problem.message
          control.setAttribute('aria-invalid', 'true')
        }
      } finally {
        if (selection === current) {
          pending = false
          update()
        }
      }
    }
    remove.onclick = () => {
      selection++
      if (!pending && !error.textContent) value = ''
      pending = false
      control.value = ''
      error.textContent = ''
      control.removeAttribute('aria-invalid')
      update()
      control.focus()
      form.dispatchEvent(new Event('imagechange'))
    }
    return {
      value: () => value,
      issue: () => pending ? 'Đang kiểm tra ảnh. Hãy thử lại sau giây lát.' : error.textContent,
    }
  }

  function finish(message, hash = '') {
    dialog.close()
    if (hash && location.hash !== hash) location.hash = hash
    else render(true)
    showNotice(message)
  }

  function deckForm(deck) {
    const title = deck ? 'Sửa thông tin bộ thẻ' : 'Tạo bộ thẻ'
    const fields = '<div class="fields">' +
      field('Tên bộ thẻ (bắt buộc)', input('title', deck?.title, 'required maxlength="100" placeholder="Ví dụ: Từ vựng ở nhà ga"'), true) +
      field('Mô tả', textarea('description', deck?.description), true) +
      field('Cấp độ', '<select name="level">' + options(choices(levels), deck?.level || 'N5') + '</select>') +
      field('Chủ đề', '<select name="topic">' + options({ '': 'Không chọn chủ đề', ...choices(topics) }, deck?.topic || '') + '</select>') +
      imageField('cover', 'Ảnh bìa') + '</div>'
    const form = formDialog(title, fields, deck ? 'Lưu thay đổi' : 'Tạo bản nháp', values => {
      const { title, description, level, topic } = values
      const validation = mock.validateDeck({ title, level, topic })
      if (!topic) delete validation.topic
      if (image.issue()) validation.cover = image.issue()
      if (Object.keys(validation).length) return validation
      const metadata = { title, description, level, topic, cover: image.value(), updated: Date.now() }
      const item = deck || { id: 'deck-' + state.nextId++, status: 'draft', cards: [] }
      Object.assign(item, metadata)
      if (!deck) state.decks.unshift(item)
      finish(deck ? 'Đã lưu thông tin bộ thẻ.' : 'Đã tạo bộ thẻ nháp.', '#deck/' + item.id)
    })
    const image = bindImage(form, 'cover', deck?.cover)
  }

  function previewUI(card, flipped, reading) {
    if (!card) return empty('Bộ chưa có thẻ để xem trước.')
    if (!flipped) return '<div class="preview-face"><small>Mặt trước</small>' +
      (card.image ? '<img src="' + escape(card.image) + '" alt="Ảnh minh họa thẻ">' : '') +
      (card.front ? '<strong' + (card.type === 'vocab' ? ' lang="ja"' : '') + '>' + escape(card.front) + '</strong>' : '') +
      (reading && card.reading ? '<p lang="ja">' + escape(card.reading) + '</p>' : '') + '</div>'
    return '<div class="preview-face back"><small>Mặt sau</small><strong>' + escape(card.meaning) + '</strong>' +
      (card.reading ? '<p lang="ja">' + escape(card.reading) + '</p>' : '') +
      (card.example ? '<p lang="ja">' + escape(card.example) + '</p>' : '') +
      (card.exampleReading ? '<p lang="ja">' + escape(card.exampleReading) + '</p>' : '') +
      (card.translation ? '<p>' + escape(card.translation) + '</p>' : '') +
      (card.contentNote ? '<p class="muted">' + escape(card.contentNote) + '</p>' : '') + '</div>'
  }

  function bindPreview(container, getCard) {
    container.innerHTML = '<div class="preview-content" aria-live="polite"></div><div class="actions">' +
      '<button type="button" class="button soft" data-flip>Lật thẻ</button><label class="reading-toggle">' +
      '<input type="checkbox" data-reading checked> Hiện cách đọc ở mặt trước</label></div>'
    const face = container.querySelector('.preview-content')
    const flip = container.querySelector('[data-flip]')
    const reading = container.querySelector('[data-reading]')
    let flipped = false
    function draw() {
      face.innerHTML = previewUI(getCard(), flipped, reading.checked)
      flip.textContent = flipped ? 'Về mặt trước' : 'Lật thẻ'
    }
    flip.onclick = () => { flipped = !flipped; draw() }
    reading.onchange = draw
    draw()
    return () => { flipped = false; draw() }
  }

  function cardForm(deck, card) {
    const fields = '<div class="fields">' +
      field('Loại thẻ', '<select name="type">' + options({ vocab: 'Từ vựng tiếng Nhật', general: 'Chữ hoặc ảnh' }, card?.type || 'vocab') + '</select>', true) +
      field('Mặt trước', input('front', card?.front, 'maxlength="500" placeholder="Ví dụ: 学校"')) +
      field('Cách đọc (bắt buộc với Kanji)', input('reading', card?.reading, 'maxlength="500" placeholder="Ví dụ: がっこう"')) +
      field('Nghĩa / đáp án (bắt buộc)', textarea('meaning', card?.meaning), true) +
      field('Câu ví dụ', input('example', card?.example, 'maxlength="2000"')) +
      field('Cách đọc câu ví dụ', input('exampleReading', card?.exampleReading, 'maxlength="2000"')) +
      field('Dịch câu ví dụ', input('translation', card?.translation, 'maxlength="2000"'), true) +
      field('Ghi chú nội dung', textarea('contentNote', card?.contentNote), true) +
      imageField('image', 'Ảnh thẻ') + '</div>' +
      '<div><button class="button soft" type="button" data-preview aria-expanded="false" aria-controls="draft-preview">Xem trước hai mặt</button></div>' +
      '<section class="preview" id="draft-preview" aria-label="Xem trước thẻ đang sửa" hidden></section>'
    const form = formDialog(card ? 'Sửa thẻ' : 'Thêm thẻ', fields, card ? 'Lưu thay đổi' : 'Lưu thẻ nháp', values => {
      const validation = mock.validateCard({ ...values, image: image.value() })
      if (image.issue()) validation.image = image.issue()
      if (Object.keys(validation).length) return validation
      const item = card || { id: 'card-' + state.nextId++, status: 'draft', learned: false }
      Object.assign(item, values, { image: image.value() })
      if (!card) deck.cards.push(item)
      deck.updated = Date.now()
      finish(card ? 'Đã lưu nội dung thẻ.' : 'Đã thêm thẻ nháp.')
    })
    const image = bindImage(form, 'image', card?.image)
    const preview = form.querySelector('#draft-preview')
    const toggle = form.querySelector('[data-preview]')
    const reset = bindPreview(preview, () => ({ ...formValues(form), image: image.value() }))
    toggle.onclick = () => {
      preview.hidden = !preview.hidden
      toggle.setAttribute('aria-expanded', String(!preview.hidden))
      toggle.textContent = preview.hidden ? 'Xem trước hai mặt' : 'Ẩn xem trước'
      if (!preview.hidden) reset()
    }
    form.addEventListener('input', () => { if (!preview.hidden) reset() })
    form.addEventListener('imagechange', () => { if (!preview.hidden) reset() })
  }

  function savedPreview(deck, card) {
    const cards = card ? [card] : deck.cards.filter(item => item.status === 'active' || item.status === 'draft')
    const select = cards.length > 1 ? field('Thẻ xem trước', '<select data-pick>' +
      options(Object.fromEntries(cards.map(item => [item.id, (item.front || 'Thẻ ảnh') + ' · ' + statuses[item.status]])), cards[0].id) +
      '</select>') : ''
    openDialog(card ? 'Xem trước thẻ' : 'Xem trước bộ thẻ',
      '<div class="preview">' + select + '<div class="preview" data-preview-area></div></div>')
    const container = dialog.querySelector('[data-preview-area]')
    if (!cards.length) {
      container.innerHTML = empty('Bộ chưa có thẻ đủ điều kiện để xem trước.')
      return
    }
    const picker = dialog.querySelector('[data-pick]')
    const reset = bindPreview(container, () => cards.find(item => item.id === picker?.value) || cards[0])
    if (picker) picker.onchange = reset
  }

  function record(action, target, href, reason) {
    state.audit.unshift({ action, target, href, reason, actor: session.email, when: Date.now() })
  }

  function contentStatus(deck, card, status) {
    const target = card || deck
    const kind = card ? 'thẻ' : 'bộ'
    const label = {
      active: 'Xuất bản', published: 'Xuất bản', archived: 'Lưu trữ', withdrawn: 'Gỡ khẩn cấp', draft: 'Khôi phục',
    }[status] + ' ' + kind
    const eligible = deck.cards.filter(item => item.status === 'active' || item.status === 'draft')
    const impact = {
      published: 'Kiểm tra các thẻ đủ điều kiện trong phần xem trước. Khi xác nhận, bộ và các thẻ nháp đủ điều kiện sẽ được công khai.',
      active: 'Kiểm tra hai mặt trước khi công khai thẻ trong bộ đã xuất bản.',
      archived: card ? 'Thẻ ngừng xuất hiện trong phiên học mới. Lịch sử được giữ lại.' :
        'Bộ ngừng xuất hiện trong Khám phá và không thể thêm mới. Người đang theo học có thể tiếp tục.',
      withdrawn: 'Ngừng cấp nội dung cho mọi người học, kể cả người đang theo học.',
      draft: 'Nội dung trở về Nháp và phải được duyệt lại trước khi công khai.',
    }
    formDialog(label, '<p class="muted">' + impact[status] + '</p>' +
      (['active', 'published'].includes(status) ? '<div class="preview" id="publish-preview"></div>' : '') +
      (status === 'withdrawn' ? field('Lý do (bắt buộc)', textarea('reason', '', 500)) : ''), label, values => {
      if (status === 'withdrawn' && !values.reason) return { reason: 'Nhập lý do gỡ khẩn cấp.' }
      if ((status === 'active' && deck.status !== 'published') || (card && ['archived', 'withdrawn'].includes(deck.status))) {
        return { general: 'Khôi phục hoặc xuất bản bộ trước khi thay đổi trạng thái thẻ.' }
      }
      if (['active', 'published'].includes(status)) {
        const error = publicationError(card ? [card] : eligible)
        if (error) return { general: error }
      }
      target.status = status
      if (status === 'published') {
        for (const item of eligible) item.status = 'active'
      }
      deck.updated = Date.now()
      record(label, card ? (card.front || 'Thẻ ảnh') + ' · ' + deck.title : deck.title, '#deck/' + deck.id, values.reason)
      finish('Đã cập nhật trạng thái ' + kind + '.')
    })
    const preview = dialog.querySelector('#publish-preview')
    if (!preview) return
    const cards = card ? [card] : eligible
    if (!cards.length) {
      preview.innerHTML = '<p class="error">' + publicationError(cards) + '</p>'
      return
    }
    let picker
    if (cards.length > 1) {
      preview.insertAdjacentHTML('beforebegin', field('Thẻ cần kiểm tra', '<select id="publish-picker">' +
        options(Object.fromEntries(cards.map(item => [item.id, item.front || 'Thẻ ảnh'])), cards[0].id) + '</select>'))
      picker = dialog.querySelector('#publish-picker')
    }
    const reset = bindPreview(preview, () => cards.find(item => item.id === picker?.value) || cards[0])
    if (picker) picker.onchange = reset
  }

  function cardStatusMenu(deck, card) {
    const allowed = !['archived', 'withdrawn'].includes(deck.status)
    const controls = []
    if (allowed && card.status === 'draft' && deck.status === 'published') controls.push(action('Xuất bản thẻ', 'card-status', 'active', 'primary'))
    if (allowed && ['draft', 'active'].includes(card.status)) controls.push(action('Lưu trữ thẻ', 'card-status', 'archived'))
    if (allowed && ['active', 'archived'].includes(card.status)) controls.push(action('Gỡ khẩn cấp', 'card-status', 'withdrawn', 'danger'))
    if (allowed && ['archived', 'withdrawn'].includes(card.status)) controls.push(action('Khôi phục về nháp', 'card-status', 'draft'))
    if (allowed && card.status === 'draft' && !card.learned) controls.push(action('Xóa thẻ nháp', 'delete-card', card.id, 'danger'))
    openDialog('Trạng thái thẻ', '<div class="form"><p>' + escape(card.front || 'Thẻ ảnh') + ' ' + badge(card.status) +
      '</p>' + (controls.length ? '<div class="actions">' + controls.join('') + '</div>' :
        '<p class="muted">Khôi phục bộ để thay đổi trạng thái thẻ.</p>') + '</div>')
    dialog.querySelectorAll('[data-action="card-status"]').forEach(button => {
      button.onclick = () => contentStatus(deck, card, button.dataset.id)
    })
    dialog.querySelector('[data-action="delete-card"]')?.addEventListener('click', () => {
      formDialog('Xóa thẻ nháp', '<p>Thẻ “' + escape(card.front || 'Thẻ ảnh') + '” sẽ bị xóa khỏi bản nháp.</p>', 'Xác nhận xóa', () => {
        deck.cards.splice(deck.cards.indexOf(card), 1)
        deck.updated = Date.now()
        finish('Đã xóa thẻ nháp.')
      })
    })
  }

  function accountForm(user, roleChange) {
    const change = roleChange ? { role: user.role === 'admin' ? 'learner' : 'admin' } :
      { status: user.status === 'active' ? 'locked' : 'active' }
    const label = roleChange ? (change.role === 'admin' ? 'Cấp quyền quản trị' : 'Thu hồi quyền quản trị') :
      (change.status === 'locked' ? 'Khóa tài khoản' : 'Mở khóa tài khoản')
    const impact = roleChange ?
      (change.role === 'admin' ? 'Tài khoản sẽ được truy cập quản lý nội dung, người dùng và nhật ký.' : 'Tài khoản sẽ mất quyền truy cập web admin.') :
      (change.status === 'locked' ? 'Tài khoản sẽ mất quyền đăng nhập và các phiên hiện tại bị thu hồi.' : 'Tài khoản có thể đăng nhập lại bằng một phiên mới.')
    formDialog(label, '<div><p><strong>' + escape(user.email) + '</strong></p><p class="muted">' + impact + '</p></div>' +
      field('Lý do (bắt buộc)', textarea('reason', '', 500)) +
      (roleChange ? field('Mật khẩu demo để xác thực lại', input('reauth', '', 'type="password" autocomplete="off" required')) : ''),
    'Xác nhận', values => {
      const error = accountChangeError(state.users, user, change, values.reason, values.reauth)
      if (error) return { [!values.reason ? 'reason' : roleChange && values.reauth !== password ? 'reauth' : 'general']: error }
      record(label, user.email, '#users/' + user.id, values.reason)
      Object.assign(user, change)
      finish('Đã cập nhật tài khoản.')
    })
  }

  app.addEventListener('click', event => {
    const button = event.target.closest('[data-action]')
    if (!button || !session) return
    const { action, id } = button.dataset
    const deck = state.decks.find(item => location.hash === '#deck/' + item.id)
    const card = deck?.cards.find(item => item.id === id)
    const user = state.users.find(item => item.id === id)
    switch (action) {
      case 'logout':
        session = null
        history.replaceState(null, '', location.pathname + location.search)
        render(true)
        showNotice('Đã đăng xuất.')
        break
      case 'deck-form': deckForm(state.decks.find(item => item.id === id)); break
      case 'deck-preview': savedPreview(deck); break
      case 'deck-status': contentStatus(deck, null, id); break
      case 'card-form': cardForm(deck, card); break
      case 'card-preview': savedPreview(deck, card); break
      case 'card-status-menu': cardStatusMenu(deck, card); break
      case 'move-card': {
        const index = deck.cards.indexOf(card)
        const next = index + Number(button.dataset.offset)
        if (!deck.cards[next]) break
        deck.cards[index] = deck.cards[next]
        deck.cards[next] = card
        deck.updated = Date.now()
        render(true)
        showNotice('Đã lưu thứ tự thẻ.')
        break
      }
      case 'account-status': accountForm(user, false); break
      case 'account-role': accountForm(user, true); break
    }
  })

  dialog.addEventListener('close', () => {
    if (!dialog.open && dialogOrigin?.isConnected) dialogOrigin.focus()
    dialogOrigin = null
  })
  document.querySelector('.skip').addEventListener('click', event => {
    event.preventDefault()
    app.querySelector('#main').focus()
  })
  window.addEventListener('hashchange', () => render(true))
  render()
}
