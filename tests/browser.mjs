import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Run after npm run build, or set BASE_URL to a running site including its base path.
let server, browser
const errors = []

async function open(url, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 375, height: 812 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'reduce',
    locale: 'en-US',
  })
  page.setDefaultTimeout(6000)
  page.on('pageerror', (error) => errors.push(error.stack))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(url).origin)
      errors.push('External request ' + request.url())
  })
  await page.goto(url)
  await page.locator('#map').waitFor()
  return page
}

const params = (page) => new URLSearchParams(new URL(page.url()).hash.slice(1))
const count = async (page) => Number((await page.locator('#total').textContent()).replaceAll(',', ''))

async function explorer(page) {
  const total = await count(page)
  assert(total > 1000)
  await page.getByRole('button', { name: 'Layers' }).click()
  await page.locator('#meteors').check()
  await page.locator('#legend').getByText('Fireballs').waitFor()
  await page.locator('#launches').check()
  await page.locator('#reports').uncheck()
  assert.deepEqual(await page.locator('#legend span').allTextContents(), ['Fireballs', 'Launches'])
  await page.locator('#reports').check()
  await page.locator('#meteors').uncheck()
  await page.locator('#launches').uncheck()
  await page.keyboard.press('Escape')
  await page.locator('#layers-menu').waitFor({ state: 'hidden' })

  await page.locator('[data-year="2009"]').click()
  assert.equal(await page.locator('#year-label').innerText(), '2009')
  assert((await count(page)) > 0 && (await count(page)) < total)
  await page.locator('#end').press('ArrowRight')
  assert.equal(params(page).get('end'), '2010')
  await page.locator('#reset-time').click()
  assert.equal(await count(page), total)
  await page.getByRole('button', { name: 'Play timeline' }).click()
  await page.waitForFunction(() => Number(document.querySelector('#year-label').textContent) > 1942)
  await page.getByRole('button', { name: 'Pause timeline' }).click()
  await page.locator('#reset-time').click()
  await page.locator('#random').click()
  const first = params(page).get('id')
  await page.locator('#another').click()
  assert.notEqual(first, params(page).get('id'))
  await page.locator('#back-list').click()

  await page.keyboard.press('/')
  await page.keyboard.insertText('Blairgowrie')
  const reports = page.locator('#results [data-id]')
  assert((await reports.count()) > 1)
  await page.locator('#filters').click()
  await page.getByLabel('Exact date').fill('2009-01-01')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  assert.equal(await reports.count(), 1)
  assert.match(await reports.innerText(), /Blairgowrie/)
  assert.equal(await page.locator('#map-error').isVisible(), false)

  // The single pinned report is centered between the sidebar and the right edge.
  const map = page.locator('#map')
  const position = await map.evaluate((canvas) => ({
    x: (canvas.clientWidth + document.querySelector('#sidebar').getBoundingClientRect().right) / 2,
    y: (canvas.clientHeight - document.querySelector('#timeline').offsetHeight) / 2,
  }))
  await map.hover({ position })
  await page
    .locator('#map-tip')
    .getByText(/Blairgowrie/)
    .waitFor()
  await map.click({ position })
  await page
    .locator('#description')
    .getByText(/orange lights/i)
    .waitFor()
  const source = page.getByRole('link', { name: 'View original source' })
  assert.equal(new URL(await source.getAttribute('href')).hostname, 'assets.publishing.service.gov.uk')
  assert.equal(params(page).get('id'), 'mod-2009-01-15')
  await page.reload()
  await page.getByRole('button', { name: 'Reconstruct this sky' }).click()
  const sky = page.locator('.sky-output-top')
  assert.match(await sky.innerText(), /Blairgowrie/)
  assert.equal(await page.locator('#sky-date').inputValue(), '2009-01-01')
  assert.equal(await page.locator('#sky-zone').inputValue(), 'Europe/London')
  await page.getByRole('button', { name: 'Forward 30 minutes' }).click()
  assert.match(await sky.innerText(), /00:40 UTC\+00:00/)
  const city = page.getByRole('combobox', { name: 'City or town' })
  await city.fill('Sao Paulo')
  await page
    .getByRole('option', { name: /São Paulo, São Paulo/ })
    .first()
    .waitFor()
  await city.press('ArrowDown')
  await city.press('Enter')
  await page.locator('.sky-submit').click()
  assert.match(await sky.innerText(), /São Paulo/)
  assert.equal(await page.locator('#sky-zone').inputValue(), 'America/Sao_Paulo')
  await page.locator('#sky-date').fill('2150-06-15')
  await page.locator('.sky-submit').click()
  await page.getByText('Outside catalog dates').waitFor()
  assert.match(await sky.innerText(), /2150/)
  assert(!/2150|Paulo/.test(page.url()))
  await page.goBack()
  await page.locator('#back-list').click()
  assert.equal(await count(page), 1)
  await page.locator('#list-label').click()
  assert.equal(await count(page), total)

  await page.getByRole('button', { name: 'Analytics' }).click()
  assert.equal(await page.locator('.stats strong').first().innerText(), total.toLocaleString('en-US'))
  const country = page.locator('[data-field="country"]').first()
  const name = await country.getAttribute('data-value')
  await country.click()
  assert.equal(params(page).get('country'), name)
  assert((await count(page)) > 0 && (await count(page)) < total)
  await page.getByRole('button', { name: 'About & sources' }).click()
  const links = await page
    .getByRole('dialog')
    .getByRole('link')
    .evaluateAll((nodes) => nodes.map((a) => a.href))
  assert(
    links.length > 5 &&
      links.every((url) => url.startsWith('https://') || url.endsWith('/aliens/notices.txt')),
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Evidence', exact: true }).click()
  await page
    .locator('.artifact img')
    .evaluateAll((images) => Promise.all(images.map((image) => image.decode())))
  await page.getByRole('button', { name: 'Footage' }).click()
  await page.locator('.artifact').filter({ hasText: 'FLIR1' }).click()
  const viewer = page.getByRole('dialog')
  const film = await viewer.getByRole('link', { name: 'Watch at source' }).getAttribute('href')
  assert.match(film, /^https:\/\/www\.dvidshub\.net\/video\/955825\//)
  await viewer.getByRole('button', { name: 'Enlarge image' }).click()
  await viewer.getByRole('button', { name: 'Fit image' }).click()
  await page.keyboard.press('ArrowRight')
  assert.equal(await viewer.locator('h2').textContent(), 'Gimbal')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Images', exact: true }).click()
  await page.locator('.artifact').first().click()
  await viewer.getByRole('button', { name: 'Case file' }).click()
  await page.locator('.artifacts button').first().click()
  await viewer.locator('img').evaluate((img) => img.decode())
  await page.keyboard.press('Escape')
  await page.locator('#back-list').click()
  await page.getByRole('heading', { name: 'Evidence library' }).waitFor()
}

async function investigations(page, url, mobile = false) {
  const report = async (id) => {
    await page.goto(url + '#id=' + id)
    await page.locator('.story').waitFor()
    assert.equal(params(page).get('id'), id)
  }
  const unfiltered = await count(page)
  if (!mobile) {
    const search = page.getByRole('searchbox')
    await search.fill('USA 237UAP00148')
    assert.equal(await count(page), 1)
    await search.fill('US Blairgowrie')
    assert.equal(await count(page), 0)
  }
  await page.locator(mobile ? '#mobile-filter' : '#filters').click()
  await page.getByRole('button', { name: 'US sightings since 1996' }).click()
  assert.equal(params(page).get('country'), 'United States')
  assert.equal(params(page).get('start'), '1996')
  assert.equal(params(page).get('q'), null)
  const us = await count(page)
  assert(us >= 310 && us < unfiltered)
  await page.reload()
  await page.locator('#map').waitFor()
  assert.equal(await count(page), us)
  await page.goto(url + '#country=United+States&start=1996&end=2020')
  await page.waitForFunction(() => document.querySelector('#year-label')?.textContent.includes('2020'))
  assert.ok((await count(page)) >= 124 && (await count(page)) < us)
  await report('us-vbg-square')
  assert.match(await page.locator('.shape-line').innerText(), /Context pin/)
  assert.equal(await page.locator('#reconstruct').count(), 0)
  await report('us-la-2020-12-27')
  assert.match(await page.locator('.metadata').innerText(), /≈ 17:05 local/)
  await report('faa-237uap00148')
  assert.match(await page.locator('.metadata').innerText(), /≈ 04:07 local/)
  assert.match(await page.locator('.sources a').last().getAttribute('href'), /237UAP00447\.pdf$/)
  await page.locator('#reconstruct').click()
  await page
    .getByRole('region', { name: 'Reconstructed sky' })
    .getByText(/Estimated from the FAA operations clock/)
    .waitFor()
  assert.equal(await page.locator('#sky-date').inputValue(), '2023-02-01')
  assert.equal(await page.locator('#sky-zone').inputValue(), 'America/Chicago')
  await report('faa-237uap00340')
  assert.equal(await page.locator('#reconstruct').count(), 0)
  await report('mod-2000-02-28')
  const suggestion = page.locator('[data-related="mod-2000-02-29"]')
  assert.match(await suggestion.innerText(), /sphere, seahorse/)
  await suggestion.click()
  assert.equal(params(page).get('id'), 'mod-2000-02-29')
  await page.goBack()
  await suggestion.waitFor()
  await report('ciae-2023-144')
  await page.getByText(/40-minute local viewing/).waitFor()
  await page.locator('#reconstruct').click()
  const sky = page.locator('.sky-output-top')
  const slider = page.getByRole('slider', { name: 'Observation minute' })
  assert.match(await sky.innerText(), /04:03/)
  assert.equal(await slider.inputValue(), '23')
  await page
    .locator('.sky-events')
    .getByText(/full window/)
    .waitFor()
  await slider.press('Home')
  assert.match(await sky.innerText(), /03:40/)
  assert.ok(await page.locator('[data-min="-1"]').isDisabled())
  await slider.press('End')
  assert.match(await sky.innerText(), /04:20/)
  await page.getByRole('button', { name: /Photograph/ }).click()
  assert.match(await sky.innerText(), /04:03/)
  await page.getByRole('button', { name: 'Forward 1 minute' }).click()
  assert.match(await sky.innerText(), /04:04/)
  await page.locator('.sky-motion summary').click()
  await page.locator('.sky-motion tbody').waitFor()
  assert.equal(await page.locator('.sky-motion tbody tr').count(), 7)
  await page.locator('.sky-motion summary').click()
  assert(await page.locator('#page').evaluate((el) => el.scrollWidth <= el.clientWidth))
  if (mobile) return
  await report('mod-2008-03-03')
  await page.locator('#reconstruct').click()
  await page.locator('[data-clock="01:20"]').click()
  assert.match(await sky.innerText(), /01:20/)
  assert.equal(await slider.count(), 0)
  await page.locator('.sky-end button').click()
  await page.locator('#sky-time').fill('23:59')
  await page.locator('#sky-end').fill('00:01')
  await page.locator('.sky-submit').click()
  await slider.press('End')
  assert.match(await sky.innerText(), /Mar 24, 2008 · 00:01/)
  assert.ok(!page.url().includes('00:01'))
  await report('gep-20220803-a')
  assert.match(await page.locator('.shape-line').innerText(), /Burgdorf/)
  await page.locator('#reconstruct').click()
  assert.match(await sky.innerText(), /03:05 UTC\+02:00/)
  await report('gep-20160812-b')
  await page
    .locator('.review-basis')
    .getByText(/22:00 EEST/)
    .waitFor()
  assert.equal(await page.locator('#reconstruct').count(), 0)
  await page.locator('#back-list').click()
  await page.locator('#filters').click()
  await page.locator('[name="access"]').selectOption('window')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  assert.equal(params(page).get('access'), 'window')
  assert.ok((await count(page)) >= 19)
  await page.reload()
  await page.locator('#map').waitFor()
  assert.ok((await count(page)) >= 19)
  await page.locator('#list-label').click()
  await page.getByRole('button', { name: 'Analytics' }).click()
  const mapped = page.locator('.recent-metrics div:nth-child(2) strong')
  assert.ok(Number(await mapped.innerText()) >= 27)
  await page.locator('.recent summary').click()
  assert.match(await page.locator('.recent details').innerText(), /Switzerland/)
}

async function collections(page) {
  const total = await count(page)
  assert(total >= 15334)
  assert.equal(
    await page
      .locator('#bars .empty')
      .evaluateAll((bars) => bars.filter((bar) => +bar.dataset.year <= 2026).length),
    0,
  )
  await page.locator('#filters').click()
  await page.locator('select[name="source"]').selectOption('GEP')
  await page.locator('select[name="shape"]').selectOption('Triangle')
  await page.locator('select[name="phenomenon"]').selectOption('Hovering')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  assert.equal(params(page).get('phenomenon'), 'Hovering')
  const matches = await count(page)
  assert(matches > 0 && matches < total)
  await page.reload()
  await page.locator('#map').waitFor()
  assert.equal(await count(page), matches)
  await page.locator('#query').fill('20130725 A')
  await page.locator('[data-id="gep-20130725-a"]').click()
  await page.locator('#description[lang="de"]').waitFor()
  assert.match(await page.locator('.story').innerText(), /Unidentified/)
  assert.match(await page.locator('.phenomena').innerText(), /Light · Hovering/)
  assert.equal(new URL(await page.locator('.sources a').first().getAttribute('href')).host, 'zenodo.org')
  await page.locator('#back-list').click()
  await page.locator('#list-label').click()
  await page.getByRole('button', { name: 'Analytics' }).click()
  assert((await page.locator('.coverage-line[data-value="GEP"] .lit').count()) >= 68)
  await page.locator('[data-field="year"][data-value="1970"]').click()
  assert.equal(params(page).get('start'), '1970')
  assert.equal(params(page).get('end'), '1970')
  assert((await count(page)) > 0)
  await page.locator('[data-id="es-BMDB20160068870"]').click()
  await page
    .locator('#description')
    .getByText(/catalog/)
    .waitFor()
  const path = page.url().split('#')[0]
  for (const [id, pattern] of [
    ['ciae-2021-006', /2021|Tabossi|photograph/i],
    ['tna-24-1938-2', /Belfast/],
    ['airspace-rhine-1944', /foo fighters/],
    ['raaf-1973-41-1a', /observations/],
  ]) {
    await page.goto(path + '#id=' + id)
    await page.locator('#description').getByText(pattern).waitFor()
  }
  await page.goto(path + '#shape=Light')
  await page.waitForFunction(() => location.hash.includes('phenomenon=Light'))
  assert((await count(page)) > 1000)
  await page.close()
}

async function mobile(page) {
  await page.getByRole('button', { name: 'Analytics' }).tap()
  await page.locator('.coverage-line').first().waitFor()
  assert(await page.locator('#page').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.locator('[data-field="phenomenon"][data-value="Flash"]').tap()
  assert.equal(params(page).get('phenomenon'), 'Flash')
  await page.locator('#brand').tap()
  const sidebar = page.locator('#sidebar')
  assert.equal(await sidebar.isVisible(), false)
  await page.locator('#mobile-show').tap()
  await page.getByRole('searchbox').fill('Blairgowrie')
  await page.locator('#results [data-id]').first().tap()
  await page.locator('#close-detail').tap()
  await sidebar.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Case files' }).tap()
  const cards = page.locator('[data-case]')
  assert.equal(await cards.count(), 12)
  await cards.locator('img').evaluateAll((images) => Promise.all(images.map((image) => image.decode())))
  await page.getByRole('button', { name: 'Explained', exact: true }).tap()
  assert((await cards.count()) > 0 && (await cards.count()) < 12)
  const title = await cards.first().locator('h2').innerText()
  await cards.first().tap()
  assert.equal(await sidebar.locator('h2').innerText(), title)
  await sidebar.getByText('Evidence', { exact: true }).waitFor()
  await sidebar.locator('.artifacts button').first().tap()
  await page.locator('.scan img').evaluate((img) => img.decode())
  await page.getByRole('button', { name: 'Close', exact: true }).tap()
  await page.reload()
  assert.equal(await sidebar.locator('h2').innerText(), title)
  await page.getByRole('button', { name: 'What did I see?' }).tap()
  await page.getByText(/Falcon 9 · Inspiration4/).waitFor()
  assert(await page.locator('#page').evaluate((el) => el.scrollWidth <= el.clientWidth))
}

try {
  if (!process.env.BASE_URL) {
    assert(existsSync('dist/index.html'), 'Run npm run build first or set BASE_URL')
    server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  }
  const url = process.env.BASE_URL || server.resolvedUrls.local[0]
  browser = await chromium.launch(process.platform === 'darwin' ? { channel: 'chrome' } : {})
  await explorer(await open(url))
  await collections(await open(url))
  await mobile(await open(url, true))
  await investigations(await open(url), url)
  await investigations(await open(url, true), url, true)
  assert.deepEqual(errors, [])
  console.log('Desktop and mobile browser checks passed')
} finally {
  await browser?.close()
  await server?.close()
}
