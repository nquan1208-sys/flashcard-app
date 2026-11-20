const initialDecks = [
  { title: '600 từ vựng TOEIC thiết yếu', category: 'Tiếng Anh', cards: 600, learners: 428, status: 'published', updated: '10 phút trước', initials: 'Aa', tone: 'purple' },
  { title: 'Tiếng Nhật N5 · Bước khởi đầu', category: 'Tiếng Nhật', cards: 120, learners: 256, status: 'published', updated: '1 giờ trước', initials: 'あ', tone: 'orange' },
  { title: 'Khám phá hệ Mặt Trời', category: 'Khoa học', cards: 48, learners: 182, status: 'published', updated: '3 giờ trước', initials: '☼', tone: 'blue' },
  { title: 'English for everyday life', category: 'Tiếng Anh', cards: 86, learners: 0, status: 'draft', updated: 'Hôm qua', initials: 'En', tone: 'green' },
  { title: 'Những điều thú vị về thế giới', category: 'Kiến thức chung', cards: 64, learners: 134, status: 'published', updated: 'Hôm qua', initials: 'W', tone: 'pink' },
]

function filterDecks(decks, query, status) {
  const term = query.trim().toLocaleLowerCase('vi-VN')
  return decks.filter(deck => (status === 'all' || deck.status === status)
    && `${deck.title} ${deck.category}`.toLocaleLowerCase('vi-VN').includes(term))
}

function makeDeck(title, category) {
  const name = title.trim()
  if (!name || name.length > 100) return null
  return { title: name, category, cards: 0, learners: 0, status: 'draft', updated: 'Vừa xong', initials: name.slice(0, 2).toUpperCase(), tone: 'purple' }
}

if (typeof document !== 'undefined') {
  // shortcut: data lives in memory for the mockup, add persistence when implementing the real admin.
  const decks = [...initialDecks]
  let status = 'all'
  const search = document.querySelector('#search')
  const dialog = document.querySelector('#create-dialog')
  const form = document.querySelector('#create-form')
  const title = document.querySelector('#deck-title')

  function render() {
    const visible = filterDecks(decks, search.value, status)
    const rows = visible.map(deck => {
      const row = document.querySelector('#deck-row').content.cloneNode(true)
      row.querySelectorAll('[data-field]').forEach(cell => {
        const value = deck[cell.dataset.field]
        cell.textContent = typeof value === 'number' ? value.toLocaleString('vi-VN') : value
      })
      const cover = row.querySelector('.deck-cover')
      cover.textContent = deck.initials
      cover.classList.add(deck.tone)
      const badge = row.querySelector('.status')
      badge.textContent = deck.status === 'published' ? 'Công khai' : 'Bản nháp'
      badge.classList.toggle('draft', deck.status === 'draft')
      return row
    })
    document.querySelector('#deck-rows').replaceChildren(...rows)
    document.querySelector('#empty').hidden = visible.length > 0
    document.querySelector('#result-count').textContent = `Hiển thị ${visible.length} / ${decks.length} bộ thẻ`
    document.querySelector('#deck-total').textContent = decks.length
    document.querySelector('#nav-count').textContent = decks.length
    document.querySelector('#published-total').textContent = `${decks.filter(deck => deck.status === 'published').length} công khai`
    document.querySelectorAll('[data-status]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.status === status)))
  }

  function navigate() {
    const isOverview = location.hash !== '#decks'
    document.querySelector('#overview').hidden = !isOverview
    document.querySelector('#breadcrumb').textContent = isOverview ? 'Tổng quan' : 'Bộ thẻ'
    document.querySelector('#page-title').textContent = isOverview ? 'Một góc nhìn, mọi hoạt động.' : 'Thư viện bộ thẻ'
    document.querySelector('#page-description').textContent = isOverview ? 'Chào bạn, cùng chăm chút trải nghiệm học tập hôm nay nhé.' : 'Quản lý và sắp xếp nội dung học tập ở một nơi.'
    document.querySelectorAll('[data-page]').forEach(link => {
      if (link.dataset.page === (isOverview ? 'overview' : 'decks')) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    })
  }

  search.addEventListener('input', render)
  document.querySelectorAll('[data-status]').forEach(button => button.addEventListener('click', () => {
    status = button.dataset.status
    render()
  }))
  window.addEventListener('hashchange', navigate)
  document.querySelector('#view-toeic').addEventListener('click', () => {
    search.value = 'TOEIC'
    status = 'all'
    location.hash = 'decks'
    navigate()
    render()
  })
  document.querySelector('#open-create').addEventListener('click', () => dialog.showModal())
  document.querySelector('#close-dialog').addEventListener('click', () => dialog.close())
  document.querySelector('#cancel-create').addEventListener('click', () => dialog.close())
  title.addEventListener('input', () => title.setCustomValidity(''))
  form.addEventListener('submit', event => {
    event.preventDefault()
    const deck = makeDeck(title.value, document.querySelector('#deck-category').value)
    if (!deck) {
      title.setCustomValidity('Vui lòng nhập tên bộ thẻ từ 1 đến 100 ký tự.')
      title.reportValidity()
      return
    }
    decks.unshift(deck)
    form.reset()
    search.value = ''
    status = 'all'
    location.hash = 'decks'
    navigate()
    render()
    dialog.close()
  })
  navigate()
  render()
}

if (typeof module !== 'undefined') module.exports = { initialDecks, filterDecks, makeDeck }
