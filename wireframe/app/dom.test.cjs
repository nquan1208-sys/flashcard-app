// No packages: Chrome's DevTools protocol plus Node's built-in WebSocket.
// Reads DOM/layout metrics only; never captures screenshots.
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { mkdtemp, readFile, rm, access } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const web = process.argv.includes('--web')

async function main() {
  const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  await access(chrome)
  const profile = await mkdtemp(join(tmpdir(), 'nihongo-dom-'))
  const processChrome = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--remote-allow-origins=*', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' })
  let socket
  try {
    let port
    for (let i = 0; i < 150; i++) {
      try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break } catch {}
      if (processChrome.exitCode !== null) throw new Error('Chrome exited before DevTools was ready')
      await new Promise(r => setTimeout(r, 100))
    }
    assert.ok(port, 'Chrome DevTools started')
    const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
    socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
    await new Promise((res, rej) => { socket.addEventListener('open', res, { once: true }); socket.addEventListener('error', rej, { once: true }) })
    let next = 1
    const pending = new Map(), exceptions = []
    socket.addEventListener('message', e => {
      const data = JSON.parse(e.data)
      if (data.id) { const p = pending.get(data.id); pending.delete(data.id); if (data.error) p.reject(new Error(JSON.stringify(data.error))); else p.resolve(data.result) }
      if (data.method === 'Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.text + ': ' + (data.params.exceptionDetails.exception?.description || ''))
      if (data.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {})
    })
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = next++
        pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }))
      })
    }
    async function evaluate(expression) {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
      return r.result.value
    }
    const wait = ms => new Promise(r => setTimeout(r, ms))
    async function until(expression, message) {
      for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await wait(50) }
      throw new Error(`Timed out: ${message}`)
    }
    const appURL = pathToFileURL(resolve(__dirname, web ? '../web-user/index.html' : 'index.html')).href
    async function open(hash = '/home') {
      await send('Page.navigate', { url: `${appURL}?test=${next}#${hash}` })
      await until('!!window.NihongoMockup && document.readyState === "complete"', 'page ready')
      await wait(60)
    }
    async function click(selector) {
      assert.ok(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`), `found ${selector}`)
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)
      await wait(70)
    }
    async function field(name, value) {
      await evaluate(`{const e=document.querySelector('[name=${name}]');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));}`)
    }
    async function submit() { await evaluate(`document.querySelector('#app form').requestSubmit()`); await wait(450) }
    async function scenario(value) { await evaluate(`{const e=document.querySelector('#scenario');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));}`); await wait(40) }
    const overflow = () => evaluate('({body:document.body.scrollWidth>innerWidth, screen:document.querySelector(".screen").scrollWidth>document.querySelector(".screen").clientWidth})')
    const getState = () => evaluate('NihongoMockup.getState()')
    const text = () => evaluate('document.querySelector("#app").innerText')
    await send('Page.enable'); await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false })
    await open()
    const routes = await evaluate('NihongoMockup.routes')
    const routeLink = name => `.review-links a[href="#/${name}"], .review-links a[href^="#/${name}?"]`
    assert.equal(routes.length, 34)
    assert.equal(await evaluate('document.fonts.ready.then(() => [...document.fonts].some(font => font.family.includes("Plus Jakarta Sans") && font.status === "loaded"))'), true)
    await until('Array.from(document.querySelectorAll(".deck-thumb img")).some(img => img.complete && img.naturalWidth > 0)', 'shared deck illustration loaded')

    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
    assert.equal(await evaluate('document.activeElement.matches(".skip:focus-visible") && getComputedStyle(document.activeElement).outlineStyle === "solid"'), true)

    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    assert.equal(await evaluate('document.activeElement.id'), 'screen-content')
    assert.equal(await evaluate('location.hash'), '#/home')

    if (web) {
      await click('[data-action=toggle-review]')
      assert.equal(await evaluate('document.activeElement.getAttribute("aria-expanded")'), 'true')
      const panel = '#review-panel'
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('${panel}')).display`), 'block')
      assert.equal(await evaluate('document.querySelectorAll("#scenario option").length'), 11)
      await scenario('loading')
      assert.equal(await evaluate('document.activeElement.id'), 'scenario')
      await scenario('normal')
      await click('[data-action=toggle-review]')
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('${panel}')).display`), 'none')
      assert.equal(await evaluate('document.querySelector(".phone, .statusbar")'), null)
      await click('.bottom-nav a[href="#/discover"]')
      assert.equal(await evaluate('document.activeElement.id'), 'screen-content')
      assert.equal(await evaluate('document.querySelector(".bottom-nav [aria-current=page]").hash'), '#/discover')
      await open('/trial')
      assert.equal(await evaluate('document.querySelector(".bottom-nav")'), null)
      assert.ok(await evaluate('!!document.querySelector("[data-action=pause]")'))
      await open()
    }

    const due = await evaluate('document.querySelector(".hero .button").innerText')
    assert.match(due, /Ôn 4 thẻ · N5 · Một ngày ở trường/)
    await click('.hero .button')
    assert.match(await text(), /N5 · Một ngày ở trường · 4 thẻ phù hợp/)
    assert.match(await evaluate('location.hash'), /id=n5&mode=review/)
    await click(routeLink('settings'))
    const language = locale => !web ? click(`[data-interface-language][value="${locale}"]`) : evaluate(`{
      const select = document.querySelector('[data-interface-language]');
      select.value = '${locale}';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }`)
    assert.equal(await evaluate('document.querySelector("select[data-interface-language], [data-interface-language]:checked").value'), 'vi')
    await language('en')
    if (!web) assert.ok(await evaluate('document.activeElement.matches("[data-interface-language]:checked")'))
    assert.equal(await evaluate('document.documentElement.lang'), 'en')
    assert.match(await text(), /General settings/)
    await open('/preview?id=n5&card=n5-7&side=back')
    assert.match(await text(), /Vở ghi.*Shown in Vietnamese/s)
    await open('/preview?id=n5&card=n5-0&side=back')
    assert.match(await text(), /School.*I go to school every day/s)
    for (const name of routes) {
      await click(routeLink(name))
      assert.ok((await text()).trim(), name + ' renders in English')
      assert.equal(await evaluate('document.documentElement.lang'), 'en')
    }
    await open('/session-config?id=n5&mode=review')
    await field('front', 'meaning')
    await submit()
    await until('!!document.querySelector(".flashcard .word")', 'English meaning-first prompt')
    assert.equal(await evaluate('document.querySelector(".flashcard .word").innerText'), 'School')
    await click('#app [data-action=pause]')
    const session = (await getState()).session
    await click(routeLink('settings'))
    await language('vi')
    assert.match(await text(), /Ngôn ngữ giao diện/)
    await click(routeLink('home'))
    await click('[data-action=resume]')
    assert.equal(await evaluate('document.querySelector(".flashcard .word").innerText'), 'Trường học')
    assert.equal((await getState()).session.id, session.id)
    assert.equal((await getState()).session.index, session.index)
    await open('/settings')
    console.log('✓ language persists across reloads and all English routes render')
    for (const name of routes) {
      await click(routeLink(name))
      const problems = await evaluate(`(() => {
        const issues=[];
        if (!document.querySelector('#screen-content')?.innerText.trim()) issues.push('empty screen');
        for(const e of document.querySelectorAll('#app input:not([type=hidden]),#app textarea,#app select')) {
          if(!e.labels?.length && !e.getAttribute('aria-label')) issues.push('unlabelled '+e.outerHTML);
          const d=e.getAttribute('aria-describedby'); if(d && !document.getElementById(d)) issues.push('missing description '+d);
        }
        for(const a of document.querySelectorAll('a[href^="#/"]')) if(!NihongoMockup.routes.includes(a.hash.slice(2).split('?')[0])) issues.push('broken route '+a.hash);
        const ids=[...document.querySelectorAll('[id]')].map(e=>e.id); if(new Set(ids).size!==ids.length) issues.push('duplicate IDs');
        return issues;
      })()`)
      assert.deepEqual(problems, [], name)
    }
    console.log(`✓ ${routes.length} routes render with labels, unique IDs and valid links`)

    await open('/card-form?id=mine')
    await field('front', '学校'); await field('meaning', 'Trường học')
    await submit()
    assert.match(await text(), /Từ có Kanji cần có cách đọc/)
    await field('reading', 'がっこう')
    await evaluate(`(() => {
      const image = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ncZsAAAAASUVORK5CYII='), c => c.charCodeAt(0))
      const transfer = new DataTransfer()
      transfer.items.add(new File([image], 'sample.png', { type: 'image/png' }))
      const input = document.querySelector('input[type=file]')
      input.files = transfer.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
    await until('document.querySelector(".upload img")?.naturalWidth === 1', 'local image preview')
    await click('[data-action=preview-draft]')
    assert.match(await text(), /学校/)
    await click('[data-action=preview-flip]')
    assert.match(await text(), /Trường học/)
    assert.equal(await evaluate('!!document.querySelector(".flashcard img")'), true)
    await click('[data-action=preview-back]')
    assert.equal(await evaluate('document.querySelector("[name=front]").value'), '学校')
    await scenario('save-error'); await submit()
    assert.equal((await getState()).decks.find(d => d.id === 'mine').cards.length, 3)
    assert.match(await text(), /Chưa lưu được/)
    await scenario('normal'); await submit()
    assert.equal((await getState()).decks.find(d => d.id === 'mine').cards.length, 4)
    console.log('✓ card validation, two-sided draft preview, save failure and retry')

    await open('/deck-form')
    await field('title', '<img src=x onerror=alert(1)>')
    await submit()
    assert.match(await text(), /<img src=x onerror=alert\(1\)>/)
    assert.equal(await evaluate('!!document.querySelector("#app img[src=x]")'), false)
    assert.equal((await getState()).decks.at(-1).cards.length, 0)
    await click('#app a[href^="#/card-form"]')
    await field('front', 'ありがとう'); await field('meaning', 'Cảm ơn')
    await submit()
    assert.equal((await getState()).decks.at(-1).cards.length, 1)
    await click('#app .top-nav a')
    assert.match(await text(), /Chỉ mình bạn/)
    console.log('✓ private deck → card → deck flow; escaped user text')

    await open('/session-config?id=n5&mode=review')
    await field('reading', 'hide')
    await submit()
    assert.equal(await evaluate('!!document.querySelector(".reading, [data-action=hint]")'), false)
    await click('[data-action=flip]')
    assert.match(await text(), /がっこう/)
    assert.match(await text(), /Ghi chú nội dung/)
    await click('#app a[href^="#/note"]')
    await field('note', 'Ghi chú riêng để nhớ trường học')
    await submit()
    assert.match(await text(), /Ghi chú nội dung/)
    assert.doesNotMatch(await text(), /Ghi chú riêng để nhớ trường học/)
    assert.equal((await getState()).notes['n5-0'], 'Ghi chú riêng để nhớ trường học')
    console.log('✓ hidden Hiragana, answer and separate personal note')

    await open('/session-config?id=n5&mode=new')
    await submit()
    assert.equal((await getState()).session.flipped, false)
    assert.equal(await evaluate('document.querySelectorAll(".rating").length'), 0)
    assert.equal(await evaluate('document.querySelectorAll(".reading").length'), 0)
    await click('[data-action=hint]')
    assert.equal(await evaluate('document.querySelectorAll(".reading").length'), 1)
    await click('[data-action=flip]')
    assert.equal(await evaluate('document.querySelectorAll(".rating").length'), 4)
    const originalEvents = (await getState()).events.length
    await scenario('save-error'); await click('[data-action=rate][data-rating="2"]'); await wait(400)
    assert.equal((await getState()).events.length, originalEvents)
    assert.equal((await getState()).session.index, 0)
    await scenario('normal')
    await evaluate('document.querySelectorAll(".rating")[2].click();document.querySelectorAll(".rating")[2].click()')
    await wait(450)
    assert.equal((await getState()).events.length, originalEvents + 1)
    assert.equal((await getState()).session.index, 1)
    await click('[data-action=pause]')
    assert.equal((await getState()).session.paused, true)
    await click('[data-action=resume]')
    assert.equal((await getState()).session.index, 1)
    while (!(await getState()).session.completed) {
      await click('[data-action=flip]')
      await click('[data-action=rate][data-rating="2"]'); await wait(400)
    }
    assert.match(await text(), /Phiên học hoàn tất/)
    console.log('✓ reveal, flip, failed save, double tap, pause/resume and results')

    await open('/deck?id=n4')
    await click('[data-action=guest]')
    await click('.review-links a[href^="#/deck?"]')
    if (!web) {
      await language('en')
      assert.equal(await evaluate('document.documentElement.lang'), 'en')
      for (const width of [320, 390]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: true })
        assert.ok(await evaluate(`[...document.querySelectorAll('.language-options label')].every(el => {
          const rect = el.getBoundingClientRect()
          return rect.left >= 0 && rect.right <= innerWidth && rect.height >= 44
        })`))
      }
      await send('Emulation.clearDeviceMetricsOverride')
      await language('vi')
    }
    const eventsBefore = (await getState()).events.length
    await click('[data-action=try]')
    for (let i = 0; i < 5; i++) {
      await click('[data-action=flip]')
      await click('[data-action=trial-next]'); await wait(400)
    }
    assert.match(await text(), /HỌC THỬ HOÀN TẤT/)
    assert.equal((await getState()).events.length, eventsBefore)
    await click('.review-links a[href^="#/deck?"]')
    await click('[data-action=enroll]')
    assert.match(await text(), /Mừng bạn trở lại/)
    await submit()
    assert.match(await text(), /N5 · Một ngày ở trường/)
    await click('[data-action=remove-deck]'); await click('[data-action=confirm-modal]'); await wait(400)
    assert.equal((await getState()).decks.find(d => d.id === 'n5').enrolled, false)
    assert.ok((await getState()).notes['n5-0'])
    await click('.review-links a[href^="#/deck?"]')
    await click('[data-action=enroll]'); await wait(400)
    assert.equal((await getState()).decks.find(d => d.id === 'n5').enrolled, true)
    console.log('✓ guest trial, login return path, remove and re-enroll')

    await open('/profile')
    await field('name', 'Tên chưa lưu')
    await click('.review-links a[href="#/home"]')
    assert.equal(await evaluate('document.querySelector("dialog").open'), true)
    await click('[data-action=cancel-modal]')
    assert.equal(await evaluate('document.querySelector("[name=name]").value'), 'Tên chưa lưu')
    await scenario('conflict')
    await submit()
    assert.equal((await getState()).user.name, 'Minh Anh')
    await click('[data-action=merge]')
    await submit()
    assert.equal((await getState()).user.name, 'Tên chưa lưu')
    console.log('✓ dirty-form guard and conflict merge keep typed content')

    await open('/session-config?id=n5&mode=new')
    await submit(); await click('[data-action=flip]')
    await click('[data-action=rate][data-rating="2"]'); await wait(400)
    const confirmed = (await getState()).events.length
    await scenario('expired'); await click('[data-action=reauth]'); await submit()
    assert.equal((await getState()).events.length, confirmed)
    assert.equal((await getState()).session.index, 1)
    assert.match(await text(), /2 \/ 4/)
    console.log('✓ reauthentication returns to saved session without resetting confirmed progress')

    await open('/deck-progress?id=n5')
    const originalNotes = (await getState()).notes
    const historicalEvents = (await getState()).events.length
    await click('[data-action=reset-progress]'); await click('[data-action=confirm-modal]'); await wait(400)
    const reset = await getState()
    assert.equal(reset.cycles.n5, 1)
    assert.equal(reset.events.length, historicalEvents)
    assert.deepEqual(reset.notes, originalNotes)
    assert.match(await text(), /0\/8 thẻ/)
    await click('.review-links a[href^="#/owned-deck"]')
    await click('[data-action=archive-deck]'); await click('[data-action=confirm-modal]'); await wait(400)
    assert.equal((await getState()).decks.find(d => d.id === 'mine').archived, true)
    await click('#app a[href="#/owned-deck?id=mine"]')
    await click('[data-action=restore-deck]'); await wait(400)
    assert.equal((await getState()).decks.find(d => d.id === 'mine').archived, false)
    console.log('✓ reset retains notes/history; personal archive and restore')

    if (!web) {
      for (const route of ['/login', '/register']) {
        await open(route)
        assert.equal(await evaluate('document.querySelectorAll(".top-nav .flags svg").length'), 2)
        await field('email', 'test@example.com')
        await language('en')
        assert.equal(await evaluate('document.querySelector(".flags input:checked").value'), 'en')
        assert.equal(await evaluate('document.querySelector("#email").value'), 'test@example.com')
        await language('vi')
      }
    }
    await open('/register')
    await field('name', 'Học viên mới'); await field('email', 'new@example.test')
    await field('password', 'newpass123'); await field('confirm', 'newpass123')
    await evaluate('document.querySelector("#terms").click()')
    await submit()
    assert.match(await text(), /Mừng bạn trở lại/)
    await field('email', 'new@example.test'); await field('password', 'newpass123'); await submit()
    assert.equal((await getState()).user.name, 'Học viên mới')
    assert.equal((await getState()).events.length, 0)
    assert.ok(!(await getState()).decks.some(d => d.owned))
    await click('.review-links a[href="#/delete-account"]')
    await field('current', 'demo1234')
    await evaluate('document.querySelector("[name=confirmDelete]").click()')
    await submit(); await click('[data-action=confirm-modal]'); await wait(400)
    assert.match(await text(), /Đang xử lý/)
    assert.equal((await getState()).signedIn, false)
    assert.deepEqual((await getState()).notes, {})
    console.log('✓ registration without verification, isolated new account and deletion request')

    await open('/forgot')
    await field('email', 'anyone@example.test'); await submit()
    assert.match(await text(), /Nếu email đủ điều kiện/)
    await click('#app a[href="#/reset-password"]')
    await scenario('expired-link')
    assert.match(await text(), /Liên kết không còn hiệu lực/)
    await click('[data-action=new-reset-link]')
    assert.match(await text(), /Quên mật khẩu/)
    console.log('✓ password recovery acknowledgement and expired link')

    for (const value of ['loading', 'empty', 'network', 'saving', 'expired', 'locked', 'withdrawn']) {
      await open('/home')
      await scenario(value)
      assert.equal(await evaluate('NihongoMockup.getScenario()'), value)
      assert.ok((await text()).trim())
    }
    await open('/home')
    for (const width of [1280, 1024, 768, 375, 320]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: width <= 375 })
      if (web) {
        await click(routeLink('home'))
        const layout = await evaluate(`(() => {
          const rect = selector => document.querySelector(selector).getBoundingClientRect()
          const nav = rect('.bottom-nav'), screen = rect('.screen')
          const hero = rect('.hero'), stats = rect('.stats-row')
          const columns = getComputedStyle(document.querySelector('.deck-list')).gridTemplateColumns.split(' ').length
          return { sidebar: nav.right <= screen.left, bottom: nav.top >= screen.bottom, overview: stats.left >= hero.right, columns }
        })()`)
        const desktop = width >= 1024
        assert.deepEqual(layout, { sidebar: desktop, bottom: !desktop, overview: desktop, columns: width >= 1280 ? 3 : width >= 768 ? 2 : 1 }, `${width}px web layout`)
      }
      for (const name of routes) {
        await click(routeLink(name))
        assert.deepEqual(await overflow(), { body: false, screen: false }, `${width}px overflow: ${name}`)
      }
      if (web) {
        const options = await evaluate('Array.from(document.querySelector("#scenario").options, option => option.value)')
        const scenarioRoutes = { 'save-error': '/profile', conflict: '/profile', withdrawn: '/deck', 'expired-link': '/reset-password' }
        for (const value of options) {
          await open(`${scenarioRoutes[value] || '/home'}?scenario=${value}`)
          assert.equal(await evaluate('NihongoMockup.getScenario()'), value)
          assert.ok((await text()).trim(), value)
          assert.deepEqual(await overflow(), { body: false, screen: false }, `${width}px overflow: ${value}`)
        }
      }
    }
    await open('/profile')
    await field('name', 'あ'.repeat(100)); await submit()
    assert.equal(await evaluate('document.querySelector(".screen").scrollWidth > document.querySelector(".screen").clientWidth'), false, 'long profile name at 320px')
    assert.deepEqual(exceptions, [], 'No uncaught browser exceptions')
    console.log(`✓ all routes and ${web ? '11 review scenarios' : 'responsive mobile layout'} at 320, 375, 768, 1024 and 1280px without horizontal overflow`)
  } finally {
    socket?.close()
    processChrome.kill('SIGTERM')
    await new Promise(r => { processChrome.once('exit', r); setTimeout(r, 2000) })
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
