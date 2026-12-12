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
    const dtFile = async invalid => evaluate(`(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 2;
      const blob = ${invalid ? '"not an image"' : 'await new Promise(resolve => canvas.toBlob(resolve, "image/png"))'};
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], 'example.png', { type: 'image/png' }));
      const input = document.querySelector('#dialog input[type=file]');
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

    for (const width of [1280, 768, 375, 320]) {
      await size(width)
      for (const [hash, title] of [['#overview', 'Tổng quan nội dung'], ['#decks', 'Bộ thẻ chính thức'], ['#deck/n5', 'N5 · Một ngày ở trường'], ['#users', 'Người dùng'], ['#audit', 'Nhật ký quản trị']]) {
        await route(hash)
        await onPage(title)
        assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false, width + 'px overflow: ' + hash)
        assert.equal(await evaluate('[...document.querySelectorAll("main input, main select, main textarea")].some(e => !e.labels.length && !e.getAttribute("aria-label"))'), false)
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
      const widths = [1280, 1050, 800, 560, 320]
      const style = (selector, property) => evaluate(`getComputedStyle(${element(selector)})[${JSON.stringify(property)}]`)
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
      for (const width of widths) {
        await size(width)
        const desktop = width > 800
        assert.equal(await style('.sidebar', 'position'), desktop ? 'sticky' : 'static')
        assert.equal(await style('.sidebar', 'width'), (desktop ? width > 1050 ? 236 : 190 : width) + 'px')
        assert.equal(await style('.sidebar nav', 'flexWrap'), desktop ? 'nowrap' : 'wrap')
        assert.equal(await style('.identity', 'display'), desktop ? 'flex' : 'none')
        assert.equal(await style('[aria-current=page]', 'backgroundColor'), 'rgb(223, 246, 234)')
        assert.equal(await style('.admin-main', 'paddingTop'), desktop ? '32px' : '24px')
        await noPageOverflow(width)
      }
      await size(1280)
      await route('#overview')
      await until('document.activeElement.id === "main" && !!document.querySelector(".hero")')
      assert.ok((await text('.identity')).includes(fixture.admin.email))
      await language('.topbar select', 'en')
      assert.equal(await evaluate('document.documentElement.lang'), 'en')
      for (const width of widths) {
        await size(width)
        await noPageOverflow(width)
      }
      await size(1280)
      await route('#decks/new')
      await until(`!!${element(dialog)} && ${element(dialog)}.contains(document.activeElement) && !!${element(dialog + ' input')}`)
      await evaluate('Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {})))')
      assert.equal(await style(dialog, 'width'), '600px')
      assert.equal(await style(dialog, 'borderRadius'), '20px')
      await size(320)
      assert.equal(await style(dialog, 'width'), '292px')
      await press('Escape', 27)
      await until(`!${element(dialog)} && location.hash === "#decks" && document.activeElement.matches("main h1")`)

      let accessRequest
      const captureAccessRequest = event => {
        const message = JSON.parse(event.data)
        if (message.method === 'Fetch.requestPaused') accessRequest = message.params.requestId
      }
      socket.addEventListener('message', captureAccessRequest)
      await send('Fetch.enable', { patterns: [{ urlPattern: '*/rest/v1/account_access*' }] })
      await send('Page.reload')
      for (let attempt = 0; attempt < 100 && !accessRequest; attempt++) await wait(40)
      assert.ok(accessRequest, 'Session recovery checks admin access after reload')
      await send('Fetch.fulfillRequest', {
        requestId: accessRequest,
        responseCode: 500,
        responseHeaders: [{ name: 'access-control-allow-origin', value: url.origin }],
      })
      await send('Fetch.disable')
      socket.removeEventListener('message', captureAccessRequest)
      await until('document.querySelector(".login [role=alert]")?.textContent.includes("Could not verify admin access")')
      await click('.login .button-primary')
      await until('!!document.querySelector(".shell")')
      assert.equal(await evaluate('document.documentElement.lang'), 'en')
      await click('.logout')
      await until(`!!${element(form)}`)
      assert.equal(await evaluate('!!document.querySelector(".shell")'), false)
      console.log('✓ Local admin login, access denial, session retry, shell, direct create and locale at 320–1280px.')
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
