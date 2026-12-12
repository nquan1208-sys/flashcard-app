const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { mkdtemp, readFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { setTimeout: wait } = require('node:timers/promises')

async function run() {
  const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const profile = await mkdtemp(join(tmpdir(), 'nihongo-admin-'))
  const browser = spawn(chrome, ['--headless=new', '--no-first-run', '--remote-debugging-port=0', '--remote-allow-origins=*', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' })
  let launchError
  browser.once('error', error => { launchError = error })
  let socket
  try {
    let port
    for (let attempt = 0; attempt < 100 && !port; attempt++) {
      if (launchError) throw launchError
      if (browser.exitCode !== null) throw new Error('Chrome exited before DevTools started.')
      try {
        port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]
      } catch {
        await wait(50)
      }
    }
    assert.ok(port, 'Chrome DevTools started')
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json')).json()
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true })
      socket.addEventListener('error', reject, { once: true })
    })
    const pending = new Map()
    const exceptions = []
    let sequence = 0
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data)
      if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails)
      const call = pending.get(message.id)
      if (!call) return
      pending.delete(message.id)
      if (message.error) call.reject(new Error(message.error.message))
      else call.resolve(message.result)
    })
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++sequence
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
    async function evaluate(expression) {
      const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text)
      return response.result.value
    }
    async function until(expression) {
      for (let attempt = 0; attempt < 60; attempt++) {
        if (await evaluate(expression)) return
        await wait(40)
      }
      throw new Error('Timed out: ' + expression)
    }
    const element = selector => 'document.querySelector(' + JSON.stringify(selector) + ')'
    async function click(selector) {
      assert.ok(await evaluate('!!' + element(selector)), 'found ' + selector)
      await evaluate(element(selector) + '.click()')
    }
    const field = (selector, value) => evaluate('(() => { const input = ' + element(selector) +
      '; input.value = ' + JSON.stringify(value) + '; input.dispatchEvent(new Event("input", { bubbles: true })); })()')
    const text = selector => evaluate(element(selector) + '.innerText')
    const submit = selector => evaluate(element(selector) + '.requestSubmit()')
    const close = () => click('#dialog [data-close]')
    const action = (name, id) => click('[data-action="' + name + '"]' + (id === undefined ? '' : '[data-id="' + id + '"]'))
    const onPage = title => until('document.querySelector("#page-title")?.innerText === ' + JSON.stringify(title))
    const route = hash => evaluate('location.hash = ' + JSON.stringify(hash))
    const size = width => send('Emulation.setDeviceMetricsOverride', { width, height: 850, deviceScaleFactor: 1, mobile: false })
    const widths = [1280, 1050, 800, 560, 320]
    const style = (selector, property) => evaluate(`getComputedStyle(${element(selector)})[${JSON.stringify(property)}]`)
    const dtFile = async (invalid, selector = '#dialog input[type=file]', color = '#79d39d') => evaluate(`(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 2;
      const context = canvas.getContext('2d');
      context.fillStyle = ${JSON.stringify(color)};
      context.fillRect(0, 0, 2, 2);
      const blob = ${invalid ? '"not an image"' : 'await new Promise(resolve => canvas.toBlob(resolve, "image/png"))'};
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], 'example.png', { type: 'image/png' }));
      const input = ${element(selector)};
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`)

    await send('Runtime.enable')
    await size(1280)
    await send('Page.navigate', { url: pathToFileURL(join(__dirname, 'index.html')).href + '#decks' })
    await until('!!document.querySelector("#login-form")')
    assert.equal(await evaluate('!!document.querySelector(".shell")'), false)
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
    assert.equal(await evaluate('document.activeElement.className'), 'skip')
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    assert.equal(await evaluate('document.activeElement.id'), 'main')
    assert.equal(await evaluate('location.hash'), '#decks')
    const language = (selector, locale) => evaluate(`{
      const select = document.querySelector('${selector}');
      select.value = '${locale}';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }`)
    await field('[name=email]', 'pending@example.test')
    await language('[data-interface-language]', 'en')
    await onPage('Sign in')
    assert.equal(await evaluate('document.querySelector("[name=email]").value'), 'pending@example.test')
    await language('[data-interface-language]', 'vi')
    await onPage('Đăng nhập')
    for (const [email, error] of [['learner@nihongo.test', /không có quyền/], ['locked@nihongo.test', /không thể đăng nhập/]]) {
      await field('[name=email]', email)
      await submit('#login-form')
      assert.match(await text('#login-form [role=alert]'), error)
      assert.equal(await evaluate('!!document.querySelector(".shell")'), false)
    }
    await field('[name=email]', 'admin@nihongo.test')
    await submit('#login-form')
    await onPage('Bộ thẻ chính thức')
    await language('[data-interface-language]', 'en')
    await onPage('Official decks')
    await route('#deck/n5')
    await until('!!document.querySelector("[data-action=deck-preview]")')
    await action('deck-preview', 'n5')
    await click('[data-flip]')
    assert.match(await text('#dialog'), /School/)
    await language('[data-preview-language]', 'vi')
    assert.match(await text('#dialog'), /Trường học/)
    assert.equal(await evaluate('document.documentElement.lang'), 'en')
    await close()
    await language('[data-interface-language]', 'vi')
    await route('#decks')
    await onPage('Bộ thẻ chính thức')
    assert.equal(await evaluate('document.fonts.ready.then(() => [...document.fonts].some(font => font.family.includes("Plus Jakarta Sans") && font.status === "loaded"))'), true)
    await field('#deck-filters [name=query]', 'công việc')
    assert.match(await text('#results'), /Chuyện công việc/)
    assert.doesNotMatch(await text('#results'), /Một ngày ở trường/)

    await action('deck-form', '')
    await field('#dialog [name=title]', 'N5 · Nhà ga <mẫu>')
    await submit('#dialog form')
    await onPage('N5 · Nhà ga <mẫu>')
    assert.equal(await evaluate('!!document.querySelector("#main mẫu")'), false)
    await action('deck-status', 'published')
    await submit('#dialog form')
    assert.match(await text('#form-error'), /ít nhất một thẻ/)
    await close()
    await action('card-form', '')
    await field('#dialog [name=front]', '駅')
    await field('#dialog [name=meaning]', 'Nhà ga')
    await submit('#dialog form')
    assert.match(await text('#form-error'), /Kanji/)
    await field('#dialog [name=reading]', 'えき')

    await dtFile(true)
    await until('document.querySelector("#image-error")?.innerText.includes("không khớp")')
    await submit('#dialog form')
    assert.match(await text('#form-error'), /không khớp/)
    await dtFile(false)
    await until('document.querySelector(".media img")?.naturalWidth === 2 && document.querySelector("[data-remove-image]").textContent === "Gỡ ảnh"')
    await dtFile(true)
    await until('document.querySelector("[data-remove-image]").textContent === "Bỏ tệp đang chọn"')
    await click('[data-remove-image]')
    assert.equal(await evaluate('document.querySelector(".media img").naturalWidth'), 2)
    await click('#dialog [data-preview]')
    assert.match(await text('#draft-preview .preview-face'), /駅/)
    await click('#draft-preview [data-reading]')
    assert.doesNotMatch(await text('#draft-preview .preview-face'), /えき/)
    await click('#draft-preview [data-flip]')
    assert.match(await text('#draft-preview .preview-face'), /Nhà ga/)
    await submit('#dialog form')
    assert.match(await text('#main tbody'), /Nhà ga/)
    assert.match(await text('#main tbody'), /Nháp/)

    await action('deck-status', 'published')
    await click('#dialog [data-flip]')
    assert.match(await text('#publish-preview'), /Nhà ga/)
    await submit('#dialog form')
    assert.match(await text('.heading'), /Đã xuất bản/)
    assert.match(await text('#main tbody'), /Hoạt động/)
    await action('card-form', '')
    await field('#dialog [name=front]', 'きっぷ')
    await field('#dialog [name=meaning]', 'Vé')
    await submit('#dialog form')
    assert.match(await text('#main tbody tr:last-child'), /Nháp/)
    await click('#main tbody tr:last-child [data-action=move-card]:not([disabled])')
    assert.match(await text('#main tbody tr:first-child'), /きっぷ/)
    await click('#main tbody tr:first-child [data-action=card-status-menu]')
    await action('card-status', 'active')
    await submit('#dialog form')
    assert.match(await text('#main tbody tr:first-child'), /Hoạt động/)
    await action('deck-status', 'archived')
    assert.match(await text('#dialog'), /Người đang theo học có thể tiếp tục/)
    await submit('#dialog form')
    await action('deck-status', 'withdrawn')
    await submit('#dialog form')
    assert.match(await text('#form-error'), /lý do/)
    await field('#dialog [name=reason]', 'Kiểm tra thông tin')
    await submit('#dialog form')
    assert.match(await text('.heading'), /Gỡ khẩn cấp/)
    await action('deck-status', 'draft')
    await submit('#dialog form')
    assert.match(await text('.heading'), /Nháp/)

    await route('#users')
    await onPage('Người dùng')
    await action('account-status', 'u-01')
    await field('#dialog [name=reason]', 'Kiểm tra quyền')
    await submit('#dialog form')
    assert.match(await text('#form-error'), /ít nhất một/)
    await close()
    await action('account-role', 'u-02')
    await field('#dialog [name=reason]', 'Biên soạn nội dung')
    await field('#dialog [name=reauth]', 'wrong')
    await submit('#dialog form')
    assert.match(await text('#form-error'), /xác thực lại/)
    await field('#dialog [name=reauth]', 'demo1234')
    await submit('#dialog form')
    assert.match(await text('#main tbody tr:nth-child(2)'), /Quản trị viên/)
    await action('account-status', 'u-03')
    await field('#dialog [name=reason]', 'Đã kiểm tra')
    await submit('#dialog form')
    assert.match(await text('#main tbody tr:last-child'), /Hoạt động/)
    await route('#audit')
    await onPage('Nhật ký quản trị')
    assert.match(await text('#results'), /Cấp quyền quản trị/)
    await click('#pagination button:last-child')
    assert.match(await text('#count'), /Trang 2\/2/)
    await click('#pagination button:first-child')
    await field('#audit-filters [name=target]', 'nhà ga')
    assert.match(await text('#results'), /Kiểm tra thông tin/)
    assert.doesNotMatch(await text('#results'), /Cấp quyền quản trị/)
    await field('#audit-filters [name=action]', 'Gỡ khẩn cấp bộ')
    assert.match(await text('#count'), /1 mục/)
    await field('#audit-filters [name=from]', '2099-01-01')
    assert.match(await text('#results'), /Không tìm thấy/)
    await field('#audit-filters [name=to]', '2098-01-01')
    assert.match(await text('#results'), /Ngày kết thúc/)

    for (const width of widths) {
      await size(width)
      for (const [hash, title] of [['#overview', 'Tổng quan nội dung'], ['#decks', 'Bộ thẻ chính thức'], ['#deck/n5', 'N5 · Một ngày ở trường'], ['#users', 'Người dùng'], ['#audit', 'Nhật ký quản trị']]) {
        await route(hash)
        await onPage(title)
        assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false, width + 'px overflow: ' + hash)
        assert.equal(await evaluate('[...document.querySelectorAll("main input, main select, main textarea")].some(e => !e.labels.length && !e.getAttribute("aria-label"))'), false)
        if (hash === '#overview') {
          assert.equal((await style('.stats', 'gridTemplateColumns')).split(' ').length, width <= 560 ? 2 : 4)
          assert.equal(await style('.hero-art', 'display'), width <= 560 ? 'none' : 'grid')
          assert.equal(await style('.stat dt span', 'display'), width <= 1050 ? 'none' : 'grid')
        }
      }
      await route('#deck/n5')
      await onPage('N5 · Một ngày ở trường')
      await action('card-form', '')
      assert.equal(await evaluate('document.querySelector("dialog").scrollWidth > document.querySelector("dialog").clientWidth'), false, width + 'px dialog overflow')
      await close()
    }
    await route('#users')
    await onPage('Người dùng')
    await action('account-role', 'u-01')
    await field('#dialog [name=reason]', 'Bàn giao quản trị')
    await field('#dialog [name=reauth]', 'demo1234')
    await submit('#dialog form')
    await onPage('Đăng nhập')
    assert.match(await text('#login-form [role=alert]'), /Phiên quản trị đã kết thúc/)
    await field('[name=email]', 'learner@nihongo.test')
    await submit('#login-form')
    await onPage('Người dùng')
    await action('logout')
    await onPage('Đăng nhập')
    assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false)
    console.log('✓ Đăng nhập và quyền, biên tập ảnh/thẻ, xuất bản và vòng đời, tài khoản, audit, kiểm tra DOM ở 320–1280px.')

    if (process.env.ADMIN_DOM_FIXTURE) {
      const fixture = JSON.parse(await readFile(process.env.ADMIN_DOM_FIXTURE, 'utf8'))
      const url = new URL(process.env.ADMIN_DOM_URL || 'http://127.0.0.1:5173/')
      assert.equal(url.hostname, '127.0.0.1', 'Use a local admin server')
      url.hash = '#decks'
      await send('Page.navigate', { url: url.href })
      const form = '.login form'
      const email = '[name=email]'
      const password = '[name=password]'
      const dialog = '[role=dialog]'
      const count = selector => evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`)
      const headers = selector => evaluate(`[...document.querySelectorAll(${JSON.stringify(selector + ' thead th')})].map(th => th.textContent.trim())`)
      const noDialogOverflow = async () => {
        assert.equal(await evaluate(`${element(dialog)}.scrollWidth > ${element(dialog)}.clientWidth`), false)
        const body = element(dialog + ' [data-slot=body]')
        assert.equal(await evaluate(`${body}.scrollWidth > ${body}.clientWidth`), false)
      }
      const sameRow = (first, second) => evaluate(`${element(first)}.getBoundingClientRect().top === ${element(second)}.getBoundingClientRect().top`)
      const dialogReady = async () => {
        await until(`!!${element(dialog)} && ${element(dialog)}.contains(document.activeElement)`)
        await evaluate('Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {})))')
      }
      const noPageOverflow = async width => {
        assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false, width + 'px page overflow')
      }
      const press = async (key, keyCode) => {
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: keyCode })
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: keyCode })
      }
      const signIn = async credentials => {
        await field(email, credentials.email)
        await field(password, credentials.password)
        await submit(form)
      }
      async function interceptResponse(path, check, requestStage = 'Response') {
        const requests = []
        const capture = event => {
          const { method, params } = JSON.parse(event.data)
          if (method !== 'Fetch.requestPaused') return
          if (params.request.method === 'OPTIONS') {
            void send(requestStage === 'Response' ? 'Fetch.continueResponse' : 'Fetch.continueRequest', { requestId: params.requestId })
          }
          else requests.push(params)
        }
        socket.addEventListener('message', capture)
        await send('Fetch.enable', { patterns: [{ urlPattern: '*/rest/v1/' + path, requestStage }] })
        try {
          await check(async () => {
            for (let attempt = 0; attempt < 100 && !requests.length; attempt++) await wait(40)
            assert.ok(requests.length, 'Received response for ' + path)
            return requests.shift()
          })
        } finally {
          await send('Fetch.disable')
          socket.removeEventListener('message', capture)
        }
      }
      const failResponse = ({ requestId }, responseCode) => send('Fetch.fulfillRequest', {
        requestId, responseCode,
        responseHeaders: [
          { name: 'access-control-allow-origin', value: url.origin },
          { name: 'content-type', value: 'application/json' },
        ],
        body: Buffer.from(JSON.stringify({ message: 'Injected response for DOM test' })).toString('base64'),
      })

      await until(`!!${element(form)}`)
      assert.deepEqual(await evaluate(`[${element(email)}.value, ${element(password)}.value]`), ['', ''])
      assert.equal(await evaluate(`${element(email)}.autocomplete`), 'username')
      assert.equal(await evaluate(`${element(password)}.autocomplete`), 'current-password')
      for (const width of widths) {
        await size(width)
        assert.equal(await style('.login', 'width'), Math.min(960, width - 32) + 'px')
        assert.equal(await style('.login-side', 'display'), width > 560 ? 'grid' : 'none')
        assert.equal(await style('.login h1', 'fontSize'), '36px')
        assert.equal(await style(email, 'minHeight'), '42px')
        assert.equal(await style(email, 'borderRadius'), '10px')
        await noPageOverflow(width)
      }
      await press('Tab', 9)
      assert.equal(await evaluate('document.activeElement.className'), 'skip')
      await press('Enter', 13)
      assert.equal(await evaluate('document.activeElement.id'), 'main')
      await evaluate(`${element(email)}.focus()`)
      await until(`getComputedStyle(${element(email)}).outlineColor === "rgb(113, 52, 14)"`)
      assert.equal(await style(email, 'outlineWidth'), '3px')
      const submitButton = '.login button[type=submit]'
      const pointer = await evaluate(`(() => {
        const { x, y, width, height } = ${element(submitButton)}.getBoundingClientRect()
        return { x: x + width / 2, y: y + height / 2 }
      })()`)
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...pointer })
      await until(`getComputedStyle(${element(submitButton)}).backgroundColor === "rgb(242, 167, 121)"`)

      await signIn({ ...fixture.admin, password: 'invalid-password' })
      await until('document.querySelector(".login [role=alert]")?.textContent.includes("không đúng")')
      await signIn(fixture.learner)
      await until('document.querySelector(".login [role=alert]")?.textContent.includes("không có quyền")')
      await until('!document.querySelector(".login button[type=submit]").disabled')
      await signIn(fixture.admin)
      await until('!!document.querySelector("tbody img") && document.querySelector("tbody img").naturalWidth > 0')
      const coveredDeck = fixture.workflow ? '#deck/' + fixture.workflow.coveredDeck
        : await evaluate('document.querySelector("tbody img").closest("tr").querySelector("a").hash')
      await expectDeckColumns('vi')
      for (const width of widths) {
        await size(width)
        const desktop = width > 800
        assert.equal(await style('.sidebar', 'position'), desktop ? 'sticky' : 'static')
        assert.equal(await style('.sidebar', 'width'), (desktop ? width > 1050 ? 236 : 190 : width) + 'px')
        assert.equal(await style('.sidebar nav', 'flexWrap'), desktop ? 'nowrap' : 'wrap')
        assert.equal(await style('.identity', 'display'), desktop ? 'flex' : 'none')
        assert.equal(await style('[aria-current=page]', 'backgroundColor'), 'rgb(223, 246, 234)')
        assert.equal(await style('.admin-main', 'paddingTop'), desktop ? '32px' : '24px')
        assert.equal(await style('.toolbar input[type=search]', 'minHeight'), '42px')
        assert.equal(await style('.toolbar [role=combobox]', 'borderRadius'), '10px')
        assert.equal(await style('.thumb', 'width'), '44px')
        assert.equal(await style('.table-scroll', 'overflowX'), 'auto')
        await noPageOverflow(width)
      }
      async function expectDeckColumns(lang) {
        assert.deepEqual(await headers('main'), lang === 'vi'
          ? ['Bộ thẻ', 'Số thẻ', 'Trạng thái', 'Cập nhật', 'Thao tác']
          : ['Deck', 'Cards', 'Status', 'Updated', 'Actions'])
      }
      await size(1280)
      await route('#overview')
      await until('document.activeElement.id === "main" && !!document.querySelector(".hero")')
      await until('!!document.querySelector(".stats")')
      assert.ok((await text('.identity')).includes(fixture.admin.email))
      assert.deepEqual(await evaluate('[...document.querySelectorAll(".stat dt")].map(dt => dt.firstChild.textContent.trim())'),
        ['Bộ thẻ chính thức', 'Bộ đang nháp', 'Bộ đã xuất bản', 'Tổng số thẻ'])
      assert.ok(await count('#recent-title') && await count('main tbody tr') <= 4)
      assert.equal(await style('.hero', 'backgroundColor'), 'rgb(252, 240, 232)')
      assert.equal(await style('.hero .button-primary', 'backgroundColor'), 'rgb(235, 149, 97)')
      await language('.topbar select', 'en')
      assert.equal(await evaluate('document.documentElement.lang'), 'en')
      await expectDeckColumns('en')
      for (const width of widths) {
        await size(width)
        assert.equal((await style('.stats', 'gridTemplateColumns')).split(' ').length, width <= 560 ? 2 : 4)
        assert.equal(await style('.hero .hero-art', 'display'), width <= 560 ? 'none' : 'grid')
        assert.equal(await style('.stat dt span', 'display'), width <= 1050 ? 'none' : 'grid')
        assert.equal(await style('.stat:nth-child(2) dt span', 'backgroundColor'), 'rgb(223, 246, 234)')
        await noPageOverflow(width)
      }
      await size(1280)
      const overviewCreate = '.hero .button-primary'
      await evaluate(`${element(overviewCreate)}.focus()`)
      await click(overviewCreate)
      await dialogReady()
      assert.equal(await evaluate('location.hash'), '#overview')
      await press('Escape', 27)
      await until(`!${element(dialog)} && document.activeElement === ${element(overviewCreate)}`)

      await size(1280)
      await route('#decks/new')
      await until(`!!${element(dialog)} && ${element(dialog)}.contains(document.activeElement) && !!${element(dialog + ' input')}`)
      await dialogReady()
      assert.deepEqual(await evaluate(`[...document.querySelectorAll(".fields > *")].map(e => {
        const control = e.querySelector("input,textarea,button");
        return control.getAttribute("name") || control.getAttribute("role") || control.type;
      })`), ['title', 'title_en', 'description', 'description_en', 'combobox', 'combobox', 'file'])
      for (const width of widths) {
        await size(width)
        assert.equal(await style(dialog, 'width'), Math.min(600, width - 28) + 'px')
        assert.equal(await style(dialog, 'borderRadius'), '20px')
        assert.equal(await sameRow(dialog + ' .fields > :nth-child(5)', dialog + ' .fields > :nth-child(6)'), width > 560)
        await noDialogOverflow()
      }
      await press('Escape', 27)
      await until(`!${element(dialog)} && location.hash === "#decks" && document.activeElement.matches("main h1")`)

      await route(coveredDeck)
      await until('!!document.querySelector(".deck-summary img") && document.activeElement.matches(".deck-heading h1")')
      assert.deepEqual(await evaluate('[...document.querySelector(".content").children].slice(0, 4).map(e => e.className)'),
        ['back-link', 'deck-heading', 'deck-detail', 'card-panel'])
      assert.equal(await style('.deck-detail', 'backgroundColor'), 'rgb(252, 240, 232)')
      for (const width of widths) {
        await size(width)
        assert.equal(await style('.deck-summary', 'flexDirection'), width <= 560 ? 'column' : 'row')
        assert.equal(await style('.deck-summary img', 'maxHeight'), '110px')
        await noPageOverflow(width)
      }

      if (fixture.workflow) {
        const { prefix, peer, backend, key } = fixture.workflow
        assert.equal(new URL(backend).hostname, '127.0.0.1')
        const button = (container, label) => `${container} button[aria-label=${JSON.stringify(label)}]`
        const findText = (selector, value) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find(e => e.textContent.trim().replace(/^＋\\s*/, '') === ${JSON.stringify(value)})`
        const clickText = async (selector, value) => {
          const match = findText(selector, value)
          await until(`!!${match} && !${match}.disabled`)
          await evaluate(`${match}.focus(); ${match}.click()`)
        }
        async function selectOption(selector, option) {
          await evaluate(`${element(selector)}.focus()`)
          await press('Enter', 13)
          const match = findText('[role=option]', option)
          await until(`!!${match}`)
          await evaluate(`${match}.focus()`)
          await press('Enter', 13)
          await until('!document.querySelector("[role=listbox]")')
        }
        const waitText = (selector, value) => until(`${element(selector)}?.textContent.includes(${JSON.stringify(value)})`)
        const dismiss = async label => {
          await clickText(dialog + ' button', label)
          await until(`!${element(dialog)}`)
        }
        const search = '.toolbar input[type=search]'
        const detailActions = '.deck-detail .actions'
        const titleField = dialog + ' [name=title]'
        const cardFront = dialog + ' [name=front_text]'
        const cardAnswer = dialog + ' [name=back_text]'
        const dialogForm = dialog + ' form'
        const row = '.card-panel tbody tr'
        const resultCount = '.table-footer [role=status]'
        const coverPicker = dialog + ' input[type=file]'
        const cardFrontPicker = dialog + ' .fields > :nth-last-child(2) input[type=file]'
        const cardBackPicker = dialog + ' .fields > :last-child input[type=file]'

        await size(1280)
        await route('#decks')
        await until(`!!${element(search)}`)
        await field(search, prefix)
        await waitText(resultCount, '26 decks')
        assert.equal(await count('main tbody tr'), 25)
        assert.match(await text('main tbody tr:first-child'), /\(Vietnamese\)/)
        const firstCover = 'main tbody tr:first-child .thumb img'
        await until(`${element(firstCover)}?.naturalWidth > 0`)
        await evaluate(`${element(firstCover)}.src = 'data:image/png,broken'`)
        await waitText('main tbody tr:first-child .thumb', 'あ')
        await clickText('.table-footer button', 'Next page')
        await until('document.querySelectorAll("main tbody tr").length === 1')
        await selectOption(button('.toolbar', 'Status'), 'Draft')
        await waitText(resultCount, '25 decks')
        assert.equal(await count('main tbody tr'), 25)
        assert.equal(await count('.table-footer button'), 0)
        await selectOption(button('.toolbar', 'Level'), 'JLPT N5')
        await waitText(resultCount, '25 decks')
        const topic = (await text('main tbody tr:first-child .item small:last-child')).split(' · ').at(-1)
        await selectOption(button('.toolbar', 'Topic'), topic)
        await waitText(resultCount, '25 decks')
        await interceptResponse('rpc/admin_list_decks', async next => {
          await field(search, prefix + ' 01')
          const older = await next()
          const filter = JSON.parse(older.request.postData)
          assert.equal(filter.p_query, prefix + ' 01')
          assert.equal(filter.p_status, 'draft')
          assert.equal(filter.p_page, 1)
          assert.ok(filter.p_level_id && filter.p_topic_id)
          await field(search, prefix + ' 02')
          const newer = await next()
          assert.equal(JSON.parse(newer.request.postData).p_query, prefix + ' 02')
          await waitText('.panel-feedback[role=status]', 'Loading content')
          await send('Fetch.continueResponse', { requestId: newer.requestId })
          await waitText('.empty', 'No matching decks.')
          await send('Fetch.continueResponse', { requestId: older.requestId })
          await wait(150)
          assert.equal(await count('.empty'), 1)
        })
        await selectOption(button('.toolbar', 'Status'), 'Published')
        await waitText('main tbody', prefix + ' 02')
        await interceptResponse('rpc/admin_list_decks', async next => {
          await field(search, prefix + ' 0')
          await failResponse(await next(), 500)
          await waitText('.panel-feedback [role=alert]', 'Could not load content.')
        })
        await clickText('.panel-feedback button', 'Try again')
        await waitText('main tbody', prefix + ' 02')

        await route('#deck/10000000-0000-4000-8000-000000000000')
        await waitText('main [role=alert]', 'Deck not found.')
        await route('#decks/new')
        await until(`!!${element(titleField)}`)
        const draftName = 'Biên tập DOM ' + prefix.split(' ').at(-1)
        await field(titleField, draftName)
        await language('.topbar select', 'vi')
        assert.equal(await evaluate(`${element(titleField)}.value`), draftName)
        await language('.topbar select', 'en')
        await selectOption(dialog + ' button[role=combobox]', 'JLPT N5')
        await dtFile(false, coverPicker)
        await interceptResponse('rpc/admin_create_deck', async next => {
          await submit(dialogForm)
          await failResponse(await next(), 500)
          await waitText(dialog + ' [role=alert]', 'Could not save deck details.')
        }, 'Request')
        assert.equal(await evaluate(`${element(titleField)}.value`), draftName)
        await submit(dialogForm)
        await waitText('.deck-heading h1', draftName)
        await until('document.querySelector(".deck-summary img")?.naturalWidth === 2')
        const createdDeck = await evaluate('location.hash')
        await waitText('.card-panel', 'This deck has no cards yet.')

        for (const [front, answer] of [['学校', 'Trường học'], ['駅', 'Nhà ga']]) {
          await clickText('.panel-head button', 'Add card')
          await dialogReady()
          for (const width of widths) {
            await size(width)
            await noDialogOverflow()
            assert.equal(await sameRow(dialog + ' .fields > :nth-child(2)', dialog + ' .fields > :nth-child(3)'), width > 560)
          }
          await field(cardFront, front)
          await field(dialog + ' [name=reading]', front === '学校' ? 'がっこう' : 'えき')
          await field(cardAnswer, answer)
          if (front === '学校') {
            await dtFile(false, cardFrontPicker)
            await dtFile(false, cardBackPicker, '#eb9561')
            await clickText(dialog + ' button', 'Preview both sides')
            assert.equal(await style(dialog + ' .face', 'backgroundColor'), 'rgb(252, 240, 232)')
            await clickText(dialog + ' button', 'Flip to back')
            assert.equal(await style(dialog + ' .face', 'backgroundColor'), 'rgb(223, 246, 234)')
            await waitText(dialog + ' .face', '(Vietnamese)')
            await clickText(dialog + ' button', 'Hide preview')
          }
          await submit(dialogForm)
          await until(`!${element(dialog)}`)
          await waitText(row + ':last-child', front)
          await size(1280)
        }
        assert.deepEqual(await headers('.card-panel'), ['Front', 'Meaning / answer', 'Status', 'Order', 'Actions'])
        assert.equal(await style('.card-thumb', 'width'), '44px')
        assert.equal(await style('.move-button', 'minHeight'), '38px')
        for (const width of widths) {
          await size(width)
          await noPageOverflow(width)
        }
        const cardTable = element('.card-panel .table-scroll')
        assert.equal(await evaluate(`${cardTable}.scrollWidth > ${cardTable}.clientWidth`), true)
        await size(1280)
        await click(button(row + ':last-child', 'Move card 2 up'))
        await waitText(row + ':first-child', '駅')

        await clickText(detailActions + ' button', 'Preview deck')
        await dialogReady()
        await until(`!!${element(dialog + ' .preview-cover img')}`)
        await clickText(dialog + ' button', 'Flip to back')
        await language(dialog + ' .dialog-section > label select', '1')
        await waitText(dialog + ' .face', '学校')
        assert.equal(await style(dialog + ' .face', 'backgroundColor'), 'rgb(252, 240, 232)')
        await click(dialog + ' .reading-toggle input')
        assert.doesNotMatch(await text(dialog + ' .face'), /がっこう/)
        await dismiss('Close preview')
        await until(`document.activeElement === ${findText(detailActions + ' button', 'Preview deck')}`)

        await clickText(detailActions + ' button', 'Publish deck')
        await waitText(dialog, 'Some answers are available in only one language.')
        await clickText(dialog + ' button', 'Confirm deck publication')
        await waitText('.deck-meta', 'Published')
        await until(`!${element(dialog)}`)
        await click(button(row + ':first-child', 'Edit card 1'))
        await dialogReady()
        await field(cardAnswer, 'Nhà ga mới')
        await submit(dialogForm)
        await until(`!${element(dialog)}`)
        await click(button(row + ':first-child', 'Review card 1 for publication'))
        await waitText(dialog, 'Publishing makes this saved revision')
        await clickText(dialog + ' button', 'Confirm card publication')
        await until(`!${element(dialog)}`)
        await waitText('.card-panel [role=status]', 'Card revision published.')

        await clickText(detailActions + ' button', 'Edit deck details')
        await dialogReady()
        await dtFile(false, coverPicker, '#eb9561')
        await submit(dialogForm)
        await until(`!${element(dialog)}`)
        await clickText(detailActions + ' button', 'Edit deck details')
        await dialogReady()
        await click(button(dialog, 'Remove image: Cover image'))
        await submit(dialogForm)
        await until(`!${element(dialog)} && !document.querySelector(".deck-summary img")`)

        await clickText(detailActions + ' button', 'Edit deck details')
        await dialogReady()
        async function peerRequest(path, payload, token = key) {
          const response = await fetch(backend + path, {
            method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          assert.ok(response.ok, path + ' returned ' + response.status)
          return response.json()
        }
        const { access_token: token } = await peerRequest('/auth/v1/token?grant_type=password', peer)
        const deckId = createdDeck.slice(6)
        const { deck: latest } = await peerRequest('/rest/v1/rpc/admin_deck_detail', { p_id: deckId }, token)
        await peerRequest('/rest/v1/rpc/admin_update_deck', {
          p_id: deckId, p_expected_version: latest.row_version, p_title: draftName + ' · peer', p_title_en: '',
          p_description: '', p_description_en: '', p_level_id: latest.level_id, p_topic_id: null,
        }, token)
        await field(titleField, draftName + ' · pending')
        await submit(dialogForm)
        await waitText(dialog + ' [role=alert]', 'This deck was updated.')
        assert.equal(await evaluate(`${element(titleField)}.value`), draftName + ' · pending')
        await clickText(dialog + ' button', 'Load latest version')
        await until(`${element(titleField)}.value === ${JSON.stringify(draftName + ' · peer')}`)
        await dismiss('Cancel')

        await clickText(detailActions + ' button', 'Archive deck')
        await waitText(dialog, 'Learners with the deck in their library can continue studying.')
        await submit(dialogForm)
        await waitText('.deck-meta', 'Archived')
        await until(`!${element(dialog)}`)
        assert.deepEqual(await evaluate(`[...document.querySelectorAll(${JSON.stringify(detailActions + ' button')})].map(e => e.textContent.trim()).slice(-2)`),
          ['Restore to draft', 'Emergency withdrawal'])
        await clickText(detailActions + ' button', 'Emergency withdrawal')
        await waitText(dialog, 'Emergency withdrawal reason')
        assert.equal(await evaluate(`${element(dialog + ' button[type=submit]')}.disabled`), true)
        await field(dialog + ' textarea', 'Local DOM test')
        await submit(dialogForm)
        await waitText('.deck-meta', 'Withdrawn')
        await until(`!${element(dialog)}`)
        await clickText(detailActions + ' button', 'Restore to draft')
        await submit(dialogForm)
        await waitText('.deck-meta', 'Draft')
        await until(`!${element(dialog)}`)
      }

      await interceptResponse('account_access*', async next => {
        await send('Page.reload')
        await failResponse(await next(), 500)
        await until('document.querySelector(".login [role=alert]")?.textContent.includes("Could not verify admin access")')
      })
      await click('.login .button-primary')
      await until('!!document.querySelector(".shell")')
      assert.equal(await evaluate('document.documentElement.lang'), 'en')
      await interceptResponse('rpc/admin_list_decks', async next => {
        await route('#decks')
        await failResponse(await next(), 401)
        await until('document.querySelector(".login [role=alert]")?.textContent.includes("Your session has expired")')
      })
      await until('!document.querySelector(".login button[type=submit]").disabled')
      await signIn(fixture.admin)
      await until('!!document.querySelector(".shell")')
      await click('.logout')
      await until(`!!${element(form)}`)
      assert.equal(await evaluate('!!document.querySelector(".shell")'), false)
      console.log('✓ Local admin overview, list, detail, dialogs, locale and session at 320–1280px.')
      if (fixture.workflow) console.log('✓ Local admin filtering, pagination, editing, media, review, publication, lifecycle and conflict recovery.')
    }
    assert.deepEqual(exceptions, [])
  } finally {
    socket?.close()
    if (browser.pid && browser.exitCode === null) {
      await new Promise(resolve => {
        browser.once('exit', resolve)
        browser.kill('SIGTERM')
      })
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
