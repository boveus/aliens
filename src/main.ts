import './style.css'
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowUpRight,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Dice5,
  FolderOpen,
  Globe2,
  Info,
  Layers,
  Link2,
  List,
  MapPin,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  Telescope,
  X,
  TriangleAlert,
  Radar,
  CalendarDays,
  Clock3,
  Images,
} from 'lucide'
import { Atlas } from './map'
import { $, all, data, esc, fmt, icon, logo, location as placeName, toast } from './ui'
import { locationBasis } from './review'
import { loadArchive } from './catalogs'
import { glyph } from './glyph'
import { cover, coverCredit } from './covers'
import {
  accessOptions,
  compare,
  primaryTag,
  tagSummary,
  tagLabel,
  phenomena,
  dateText,
  indexText,
  isCase,
  mapped,
  matches,
  normalized,
  periodFilter,
  validTime,
  year,
  type Filters,
  type Case,
  type Sighting,
  type EventPoint,
} from './model'
import { timeline } from './timeline'
import { renderAnalytics, renderCases, about } from './pages'
import { evidence, type Collection } from './evidence'

const explorer = $('#explorer')
const page = $('#page')
const modal = $<HTMLDialogElement>('#modal')
const header = $('#header')
const params = () => new URLSearchParams(location.hash.slice(1))
const btn = (id: string, label: string, svg: string, cls = 'icon-btn') =>
  `<button id="${id}" class="${cls}" title="${label}" aria-label="${label}">${svg}</button>`
const external = (url: string, title: string) =>
  `<a href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(title)} ${icon(ArrowUpRight, 14)}</a>`
const nav = (id: string, title: string, i: typeof Radar) =>
  `<button data-page="${id}">${icon(i, 17)}${title}</button>`
header.innerHTML = `<button id="brand" aria-label="Aliens home">${logo}<span>ALIENS</span></button>
<nav aria-label="Main">${nav('explore', 'Explorer', Globe2)}${nav('cases', 'Case files', FolderOpen)}${nav('evidence', 'Evidence', Images)}${nav('analytics', 'Analytics', ChartNoAxesColumn)}</nav>
<div class="actions">${btn('info', 'About & sources', icon(Info, 20))}<button class="primary" data-page="sky">${icon(Telescope, 18)}What did I see?</button></div>`
const modalShell = (label: string, content: string) => {
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(label)}</h2>${btn('close-modal', 'Close', icon(X))}</div>${content}`
  modal.setAttribute('aria-labelledby', 'dialog-title')
  $('#close-modal').onclick = () => modal.close()
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
modal.onclick = (e) => {
  if (e.target === modal) {
    const b = modal.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      modal.close()
  }
}
$('#info').onclick = () => modalShell('About the observatory', about())
const medium = () => matchMedia('(max-width: 760px)').matches
function layer(id: string, name: string, desc: string, checked: boolean) {
  return `<label class="layer"><i class="map-symbol ${id}"></i><span>${name}<small>${desc}</small></span><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}></label>`
}
function shell() {
  explorer.innerHTML = `
    <canvas id="map" role="img" aria-label="Interactive sightings map. Use the sightings list to explore the same records with the keyboard."></canvas>
    <div class="vignette"></div>
    <div id="map-tip" hidden></div>
    <div id="map-error" hidden>${icon(TriangleAlert)} Map unavailable. <button onclick="location.reload()">Reload</button></div>
    <div class="map-top">
      ${btn('show-panel', 'Show sightings', icon(PanelLeftOpen) + '<span>Sightings</span>', 'chip')}
      <div class="layer-box">
        <button id="layers" class="chip" aria-expanded="false">${icon(Layers, 17)} Layers ${icon(ChevronDown, 14)}</button>
        <div id="layers-menu" class="panel" hidden>
          ${layer('reports', 'Sightings', 'Archive locations', true)}
          ${layer('meteors', 'Fireballs', 'Sensor detections', false)}
          ${layer('launches', 'Launches', 'Launch sites', false)}
          <p>Comparison layers follow the selected years in UTC. Use the investigator for a local time.</p>
        </div>
      </div>
    </div>
    <div class="map-buttons">
      <div class="control-group">${btn('zoom-in', 'Zoom in', icon(Plus, 20))}${btn('zoom-out', 'Zoom out', icon(Minus, 20))}</div>
      <div class="control-group">${btn('reset-map', 'Reset map view', icon(Crosshair, 19))}${btn('world', 'World view', icon(Globe2, 19))}</div>
    </div>
    <div id="legend"><span><i class="map-symbol reports"></i>Sightings</span></div>
    <div id="coords"></div>
    <section id="timeline" class="panel" aria-label="Timeline"></section>
    <aside id="sidebar" class="panel" aria-label="Sightings">
      <div id="side-list">
        <div id="mobile-handle"></div>
        <div class="side-head"><h1>Sightings</h1><span class="count" id="total"></span>
          ${btn('hide-panel', 'Hide sightings', icon(PanelLeftClose, 18))}</div>
        <div class="search-line"><label class="search">${icon(Search, 17)}<input id="query" type="search" placeholder="Search sightings…" aria-label="Search sightings" autocomplete="off"><kbd>/</kbd></label>
          ${btn('filters', 'Filter sightings', icon(SlidersHorizontal, 18), 'square')}</div>
        <div class="list-tools"><button id="list-label" disabled>All reports</button>
          <label class="sort">${icon(ArrowDownWideNarrow, 15)}<span>Newest</span>${icon(ChevronDown, 13)}
          <select id="sort" aria-label="Sort sightings"><option value="new">Newest</option><option value="old">Oldest</option><option value="az">Place A–Z</option><option value="mapped">Mapped first</option></select></label>
        </div>
        <div id="results" tabindex="0" aria-label="Matching sightings"></div>
        <div class="side-foot"><button id="random">${icon(Dice5, 18)} Surprise me</button></div>
      </div>
      <div id="detail" hidden></div>
    </aside>
    <div class="mobile-actions">${btn('mobile-show', 'Sightings', icon(List, 17) + '<span>Sightings</span><span class="count" id="mobile-total"></span>', 'chip')}${btn('mobile-filter', 'Filter sightings', icon(SlidersHorizontal), 'chip')}</div>
  `
}
async function start() {
  const [archive, cases, snapshot, media] = await Promise.all([
    loadArchive(),
    data<Case[]>('data/cases.json'),
    data<{ archivedOn: string }>('data/snapshot.json'),
    data<Collection>('data/evidence.json'),
  ])
  const { records } = archive
  const library = evidence(media, cases, modal, modalShell, openFromPage)
  $('#info').onclick = () =>
    modalShell('About the observatory', about(dateText(snapshot.archivedOn), records))
  const rows = [...cases, ...records].sort(compare)
  for (const r of rows) if (archive.related[r.id]) r.related = archive.related[r.id]
  const byId = new Map(rows.map((r) => [r.id, r]))
  const textIndex = rows.map(indexText)
  const min = year(rows[rows.length - 1]),
    max = Math.max(year(rows[0]), Number(snapshot.archivedOn.slice(0, 4)))
  const empty: Filters = {
    q: '',
    country: '',
    source: '',
    shape: '',
    phenomenon: '',
    day: '',
    access: '',
    start: min,
    end: max,
  }
  const usSince1996 = { ...empty, country: 'United States', start: 1996 }
  const f: Filters = { ...empty }
  let current = 'explore'
  let group: Sighting[] | undefined, selected: Sighting | undefined
  let base = rows,
    results = rows
  let limit = 60
  let events: EventPoint[] = []
  let request = 0
  shell()
  $('#loading').hidden = true
  explorer.hidden = false

  const list = $('#results')
  const detail = $('#detail')
  const search = $<HTMLInputElement>('#query')
  const sort = $<HTMLSelectElement>('#sort')
  const cb = (id: string) => $<HTMLInputElement>('#' + id)
  const atlas = new Atlas($<HTMLCanvasElement>('#map'), pick)
  const enabledEvents = () =>
    events.filter((e) => cb(e.type === 'Launch' ? 'launches' : 'meteors').checked)
  const tl = timeline(
    $('#timeline'),
    min,
    max,
    f,
    () => {
      group = undefined
      clearDetail()
      refresh()
      if (!tl.playing() && !active()) atlas.home()
      else if (results.length && !atlas.visible(results)) atlas.fit(results, !tl.playing())
    },
    () => enabledEvents().map(year),
  )
  const sameFilters = (preset: Filters) =>
    (Object.keys(empty) as (keyof Filters)[]).every((k) => f[k] === preset[k])
  const active = () => !sameFilters(empty)
  function url(replace = true) {
    const p = new URLSearchParams()
    if (current !== 'explore') p.set('view', current)
    for (const k of Object.keys(f) as (keyof Filters)[]) if (f[k] !== empty[k]) p.set(k, String(f[k]))
    if (selected) p.set('id', selected.id)
    const hash = p.size ? '#' + p : ''
    if (hash !== location.hash)
      history[replace ? 'replaceState' : 'pushState']({}, '', location.pathname + hash)
  }
  function updateMap() {
    const layers = [
      ['reports', 'Sightings'],
      ['meteors', 'Fireballs'],
      ['launches', 'Launches'],
    ]
    $('#legend').innerHTML = layers
      .filter(([k]) => cb(k).checked)
      .map(([k, t]) => `<span><i class="map-symbol ${k}"></i>${t}</span>`)
      .join('')
    const extra = enabledEvents().filter((e) => year(e) >= f.start && year(e) <= f.end)
    atlas.setMarks([...(cb('reports').checked ? results : []), ...extra])
  }
  function refresh(fit = false) {
    const words = normalized(f.q).split(/\s+/)
    base = group ?? rows.filter((r, i) => matches(r, textIndex[i], f, words))
    results = periodFilter(base, f)
    if (sort.value === 'old') results.reverse()
    if (sort.value === 'az') results.sort((a, b) => a.place.localeCompare(b.place))
    if (sort.value === 'mapped') results.sort((a, b) => Number(mapped(b)) - Number(mapped(a)))
    limit = 60
    $('#total').textContent = $('#mobile-total').textContent = fmt(results.length)
    $('#filters').classList.toggle('active', active())
    $('#mobile-filter').classList.toggle('active', active())
    const label = $<HTMLButtonElement>('#list-label')
    label.disabled = !group && !active()
    label.title = group || label.disabled ? '' : 'Clear filters'
    label.innerHTML = group
      ? icon(ArrowLeft, 14) + ' All reports'
      : active()
        ? (sameFilters(usSince1996) ? 'US since 1996 ' : 'Clear filters ') + icon(X, 12)
        : 'All reports'
    $('.sort span').textContent = sort.selectedOptions[0].text
    $<HTMLButtonElement>('#random').disabled = !results.length
    list.scrollTop = 0
    renderList()
    tl.update(base)
    updateMap()
    if (fit) {
      if (!active()) atlas.home()
      else if (results.some(mapped)) atlas.fit(results)
    }
    url()
    if (current === 'analytics') analytics()
  }
  function renderList(append = false) {
    if (!results.length) {
      list.innerHTML = `<div class="no-results">${icon(Search, 26)}<strong>No sightings found</strong><p>Try another place or a wider date range.</p><button data-clear>Clear filters</button></div>`
      return
    }
    const html = results
      .slice(append ? limit - 60 : 0, limit)
      .map(
        (r) => `<button data-id="${r.id}" class="sighting">
      ${isCase(r) ? cover(r.id, true) : glyph(primaryTag(r))}
      <span class="row-content"><strong>${esc(placeName(r))}</strong><small>${dateText(r.date)}<b></b>${esc(tagSummary(r))}</small></span>
      ${icon(ChevronRight, 16)}</button>`,
      )
      .join('')
    if (append) list.insertAdjacentHTML('beforeend', html)
    else list.innerHTML = html
    if (results.length > limit)
      list.insertAdjacentHTML('beforeend', '<button id="more">Show more reports</button>')
  }
  function clearDetail() {
    selected = undefined
    detail.hidden = true
    $('#side-list').hidden = false
    atlas.focus()
  }
  function reset() {
    setFilters(empty)
  }
  function setFilters(preset: Filters) {
    tl.stop(false)
    clearDetail()
    group = undefined
    Object.assign(f, preset)
    search.value = f.q
    refresh(true)
  }
  function showSide(open = true) {
    explorer.classList.toggle('collapsed', !open)
    explorer.classList.toggle('sheet', open)
    atlas.centerPanel()
  }
  function hideDetail() {
    const id = selected?.id
    clearDetail()
    url()
    if (id) $<HTMLButtonElement>(`button[data-id="${id}"]`, list)?.focus({ preventScroll: true })
  }
  function pick(marks: (Sighting | EventPoint)[]) {
    tl.stop(false)
    if ('type' in marks[0]) {
      const ee = marks as EventPoint[]
      modalShell(
        ee.length === 1 ? ee[0].type : fmt(ee.length) + ' events in this area',
        `<div class="event-list">${ee
          .slice()
          .sort((a, b) => b.date.localeCompare(a.date))
          .map(
            (e) =>
              `<article><strong>${esc(e.name)}</strong><p>${dateText(e.date)} · ${e.time} UTC</p><p>${e.lat.toFixed(2)}°, ${e.lon.toFixed(2)}° · ${external(e.url, e.type === 'Launch' ? 'GCAT launch catalog' : 'NASA fireballs')}</p></article>`,
          )
          .join('')}</div>`,
      )
      return
    }
    if (marks.length === 1) {
      openRecord(marks[0])
      return
    }
    clearDetail()
    group = marks as Sighting[]
    showSide()
    refresh()
    atlas.fit(group)
  }
  function openFromPage(r: Case) {
    const origin = current
    history.pushState({}, '', location.pathname)
    Object.assign(f, empty)
    search.value = ''
    route('explore', false)
    openRecord(r, false, origin)
  }
  function openRecord(r: Sighting, push = true, origin = 'explore') {
    tl.stop(false)
    selected = r
    showSide()
    if (!cb('reports').checked) {
      cb('reports').checked = true
      updateMap()
    }
    $('#side-list').hidden = true
    detail.hidden = false
    detail.scrollTop = 0
    const featured = isCase(r)
    const where = placeName(r)
    const source = external(r.url, 'View original source')
    const account = archive.account(r)
    const indexNote =
      r.id.startsWith('bb-') || r.id.startsWith('es-')
        ? 'The catalog gives the place and date. Open the original file for the full report.'
        : 'Open the source at the linked page for the original observations.'
    const tags = r.phenomena?.map(esc).join(' · ')
    const clockLabel = r.window ? r.window.start + '–' + r.window.end : (r.times?.join(' & ') ?? r.time)
    const prior = r.original
    const sourceDate = prior && prior.date !== r.date ? 'Catalog date · ' + dateText(prior.date) : ''
    const links = (r.related ?? [])
      .map(({ id, reason }) => {
        const match = byId.get(id)!
        return `<button data-related="${id}"><strong>${esc(placeName(match))} ${icon(ChevronRight, 15)}</strong>
       <small>${esc(match.source)} · ${esc(match.reference ?? match.id)}<br>${dateText(match.date)} · ${match.estimatedTime ? '≈ ' : ''}${match.time} local</small>
       <span>${esc(reason)}</span></button>`
      })
      .join('')
    detail.innerHTML = `<div class="detail-head"><button id="back-list">${icon(ArrowLeft, 17)} ${origin === 'cases' ? 'Case files' : origin === 'evidence' ? 'Evidence' : 'Sightings'}</button>
      ${btn('copy', 'Copy link to report', icon(Link2, 17))}${btn('close-detail', 'Close report', icon(X))}</div>
      ${featured ? cover(r.id) : ''}
      <article class="story">
        <div class="kicker">${esc(r.source)}${r.reference ? ' · ' + esc(r.reference) : ''}</div>
        <h2>${esc(featured ? r.title : where)}</h2>
        ${featured ? `<p class="loc">${icon(MapPin, 15)} ${esc(where)}</p>` : ''}
        <div class="metadata"><span>${icon(CalendarDays, 15)}${dateText(r.date)}</span>${r.time ? `<span>${icon(Clock3, 15)}${r.estimatedTime ? '≈ ' : ''}${esc(clockLabel!)} local</span>` : ''}</div>
        <div class="shape-line">${glyph(primaryTag(r))}<div><strong>${r.shape === 'Unknown' ? 'Shape unspecified' : esc(tagLabel(r.shape))}</strong>
        ${tags ? '<div class="phenomena">' + tags + '</div>' : ''}<small>${r.contextOnly ? 'Context pin · ' : ''}${esc(locationBasis(r))}</small></div></div>
        ${
          featured
            ? `<p class="summary">${esc(r.summary)}</p><h3>Evidence</h3><p>${esc(r.evidence)}</p><div class="artifacts"></div><h3>${esc(r.status)}</h3><p>${esc(r.assessment)}</p>`
            : `${r.assessment ? '<p class="source-assessment">' + (r.source === 'GEP' ? 'GEP' : 'Source') + ' assessment · ' + esc(r.assessment) + '</p>' : ''}
              <p id="description">${account ? 'Loading account…' : esc(r.note ?? indexNote)}</p>`
        }
        ${account && r.note ? `<p class="review-note">${esc(r.note)}</p>` : ''}
        ${
          sourceDate || r.timeBasis || r.window
            ? `<div class="review-basis">${sourceDate ? `<small>${sourceDate}</small>` : ''}
          ${r.window ? `<strong>${r.window.kind === 'estimated' ? 'Estimated' : 'Reported'} window · ${r.window.start}–${r.window.end}</strong>` : ''}
          ${r.timeBasis ? `<span>${esc(r.timeBasis)}</span>` : ''}</div>`
            : ''
        }
        ${validTime(r) ? `<button class="primary" id="reconstruct">${icon(Telescope)}Reconstruct this sky</button>` : ''}
        <div class="sources">${source}${r.evidenceUrl && r.evidenceUrl !== r.url ? external(r.evidenceUrl, r.evidenceUrl.includes('geonames.org/') ? 'Check the location' : 'Review supporting evidence') : ''}${featured && r.further ? r.further.map((s) => external(s.url, s.label)).join('') : ''}</div>
        ${featured && r.released ? `<small>Government release · ${dateText(r.released)}</small>` : ''}
        ${featured ? coverCredit(r.id) : ''}
        ${
          links
            ? `<section class="connections"><h3>Possible connections</h3>
          <p>These reports may describe the same event. The number of independent witnesses is unknown.</p>${links}</section>`
            : ''
        }
        ${results.length > 1 ? '<button id="another">Another report ' + icon(Dice5, 16) + '</button>' : ''}
      </article>`
    account
      ?.then(({ text, language }) => {
        if (selected !== r) return
        const target = $('#description')
        target.textContent =
          text ||
          (r.source === 'GEP'
            ? 'Look up the case number in the original German catalog for available details.'
            : indexNote)
        if (language === 'de' && text) {
          target.lang = 'de'
          target.insertAdjacentHTML('beforebegin', '<small>Original account · German</small>')
        }
      })
      .catch(() => {
        if (selected === r)
          $('#description').textContent = 'Unable to load the account. Try the original source.'
      })
    for (const button of all('[data-related]', detail))
      button.onclick = () => {
        const next = byId.get(button.dataset.related!)!
        if (results.includes(next)) openRecord(next)
        else {
          history.pushState({}, '', location.pathname)
          reset()
          openRecord(next, false)
        }
      }
    if (featured) library.attach(detail, r.id)
    if (results.length > 1) $('#another').onclick = surprise
    $('#back-list').onclick = origin === 'explore' ? hideDetail : () => history.back()
    $('#close-detail').onclick = () => {
      hideDetail()
      if (medium()) showSide(false)
    }
    $('#copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(location.href)
        toast('Report link copied')
      } catch {
        modalShell(
          'Share report',
          `<input aria-label="Report link" readonly value="${esc(location.href)}">`,
        )
        $('input', modal).focus()
        $<HTMLInputElement>('input', modal).select()
      }
    }
    if (validTime(r)) $('#reconstruct').onclick = () => route('sky', true, r)
    if (mapped(r)) atlas.focus(r)
    else atlas.focus()
    url(!push)
    if (push || origin !== 'explore') $('#back-list').focus({ preventScroll: true })
  }
  function filters() {
    const values = (key: 'country' | 'source' | 'shape' | 'phenomenon') => {
      const choices = key === 'phenomenon' ? phenomena : [...new Set(rows.map((r) => r[key]))].sort()
      const any = { country: 'All countries', source: 'All sources', shape: 'Any', phenomenon: 'Any' }
      return `<label>${key[0].toUpperCase() + key.slice(1)}<select name="${key}"><option value="">${any[key]}</option>${choices.map((x) => `<option value="${esc(x)}"${x === f[key] ? ' selected' : ''}>${esc(key === 'shape' ? tagLabel(x) : x)}</option>`).join('')}</select></label>`
    }
    modalShell(
      'Filter sightings',
      `<form class="filter-form">
      <button type="button" id="us-since">${icon(MapPin, 16)}US sightings since 1996</button>
      ${values('country')}${values('source')}
      <div class="years tag-filters">${values('shape')}${values('phenomenon')}</div>
      <small class="filter-hint">Shape describes an object. Phenomena describe what people saw or heard. Choose both to narrow the results.</small>
      <div class="years"><label>From year<input required type="number" name="start" min="${min}" max="${max}" value="${f.start}"></label>
      <label>To year<input required type="number" name="end" min="${min}" max="${max}" value="${f.end}"></label></div>
      <label>Investigation<select name="access"><option value="">All sightings</option>${Object.entries(
        accessOptions,
      )
        .map(
          ([key, label]) =>
            `<option value="${key}"${key === f.access ? ' selected' : ''}>${label}</option>`,
        )
        .join('')}</select></label>
      <label>Exact date<input name="day" type="date" min="${min}-01-01" max="${max}-12-31" value="${f.day}"></label>
      <div class="form-buttons"><button type="button" id="reset-filters">Reset all</button><button class="primary">Apply filters</button></div></form>`,
    )
    $('#us-since').onclick = () => {
      modal.close()
      setFilters(usSince1996)
    }
    $('#reset-filters').onclick = () => {
      modal.close()
      reset()
    }
    const form = $<HTMLFormElement>('.filter-form')
    const end = form.elements.namedItem('end') as HTMLInputElement
    form.oninput = () => end.setCustomValidity('')
    form.onsubmit = (e) => {
      e.preventDefault()
      const entries = Object.fromEntries(new FormData(form))
      if (+entries.start > +entries.end) {
        end.setCustomValidity('Choose a year on or after the start year.')
        end.reportValidity()
        return
      }
      Object.assign(f, entries, { start: +entries.start, end: +entries.end })
      if (f.day) f.start = f.end = +f.day.slice(0, 4)
      group = undefined
      clearDetail()
      modal.close()
      refresh(true)
    }
  }
  function analytics() {
    renderAnalytics(page, results, f, active(), filters, reset, (key, v) => {
      if (key === 'year') f.start = f.end = Number(v)
      else f[key] = v
      group = undefined
      if (key === 'day') f.start = f.end = Number(v.slice(0, 4))
      route('explore')
      refresh(true)
    })
  }
  async function route(view: string, push = true, preset?: Sighting) {
    const prev = current
    const serial = ++request
    if (tl.playing()) {
      tl.stop()
      refresh()
    }
    current = view
    if (view !== 'explore' || prev !== 'explore') {
      clearDetail()
      group = undefined
    }
    if (push) url(false)
    for (const b of all('button[data-page]')) {
      const active = b.dataset.page === view
      b.classList.toggle('active', active)
      if (active) b.setAttribute('aria-current', 'page')
      else b.removeAttribute('aria-current')
    }
    explorer.hidden = view !== 'explore'
    page.hidden = !explorer.hidden
    page.innerHTML = ''
    page.scrollTop = 0
    page.className = 'view-' + view
    if (view !== 'explore') {
      refresh()
      if (medium()) showSide(false)
    }
    if (view === 'sky') {
      page.innerHTML = '<div class="loading">Preparing the sky…</div>'
      try {
        const { mountSky } = await import('./sky')
        if (serial !== request) return
        mountSky(
          page,
          preset && mapped(preset) && preset.time
            ? {
                place: placeName(preset),
                lat: preset.lat,
                lon: preset.lon,
                date: preset.date,
                time: preset.time,
                zone: preset.zone,
                window: preset.window,
                times: preset.times,
                timeBasis: preset.timeBasis,
                locationBasis: locationBasis(preset),
              }
            : undefined,
        )
      } catch (err) {
        console.error(err)
        if (serial === request)
          page.innerHTML = '<div class="loading">Unable to load the sky. Reload to try again.</div>'
      }
    } else if (view === 'cases') {
      renderCases(page, cases, openFromPage)
    } else if (view === 'evidence') {
      library.render(page)
    } else if (view === 'explore') {
      atlas.resize()
      if (prev !== 'explore') {
        refresh()
        if (active()) atlas.fit(results)
      }
    }
    document.title =
      (view === 'cases'
        ? 'Case files'
        : view === 'analytics'
          ? 'Analytics'
          : view === 'evidence'
            ? 'Evidence'
            : view === 'sky'
              ? 'What did I see?'
              : 'Explorer') + ' · Aliens'
  }
  function restore() {
    tl.stop(false)
    const p = params()
    Object.assign(f, empty)
    for (const k of ['q', 'country', 'source', 'shape', 'phenomenon', 'day'] as const)
      f[k] = (p.get(k) ?? '').slice(0, 160)
    const access = p.get('access')
    if (access && Object.hasOwn(accessOptions, access)) f.access = access
    // Older share links used shape for these observation types.
    if (phenomena.includes(f.shape)) {
      f.phenomenon ||= f.shape
      f.shape = ''
    }
    for (const k of ['start', 'end'] as const)
      if (p.has(k)) f[k] = Math.round(Math.max(min, Math.min(max, Number(p.get(k)) || empty[k])))
    if (f.start > f.end) [f.start, f.end] = [f.end, f.start]
    search.value = f.q
    const view = p.get('view') || 'explore'
    const r = byId.get(p.get('id') || '')
    group = undefined
    clearDetail()
    if (modal.open) modal.close()
    route(['sky', 'cases', 'analytics', 'evidence'].includes(view) ? view : 'explore', false)
    refresh(active())
    if (r && current === 'explore') openRecord(r, false)
    else if (medium()) showSide(false)
  }
  window.onpopstate = restore
  header.onclick = (e) => {
    const t = (e.target as HTMLElement).closest('button')
    if (t?.dataset.page && current !== t.dataset.page) route(t.dataset.page)
    if (t?.id === 'brand') {
      route('explore')
      reset()
      showSide(!medium())
    }
  }
  function surprise() {
    const candidates = results.filter((r) => r !== selected)
    const detailed = candidates.filter((r) => isCase(r) || r.note || archive.hasAccount(r))
    const pool = detailed.length ? detailed : candidates
    if (pool.length) openRecord(pool[Math.floor(Math.random() * pool.length)])
  }
  $('#random').onclick = surprise
  list.onclick = (e) => {
    const t = (e.target as HTMLElement).closest('button')
    if (t?.dataset.id) openRecord(byId.get(t.dataset.id)!)
    if (t?.hasAttribute('data-clear')) reset()
    if (t?.id === 'more') {
      t.remove()
      limit += 60
      renderList(true)
    }
  }
  list.onscroll = () => {
    if (results.length > limit && list.scrollHeight - list.scrollTop - list.clientHeight < 90)
      $('#more')?.click()
  }
  $('#list-label').onclick = () => {
    if (group) {
      group = undefined
      refresh(true)
    } else reset()
  }
  sort.onchange = () => refresh()
  search.oninput = () => {
    tl.stop(false)
    f.q = search.value
    group = undefined
    refresh(true)
  }
  $('#filters').onclick = $('#mobile-filter').onclick = () => {
    tl.stop(false)
    filters()
  }
  $('#hide-panel').onclick = () => showSide(false)
  $('#show-panel').onclick = $('#mobile-show').onclick = () => showSide(true)
  $('#mobile-handle').onclick = () => showSide(false)
  explorer.addEventListener('click', (e) => {
    if (e.target === explorer && medium()) showSide(false)
  })
  $('#zoom-in').onclick = () => atlas.step(1.6)
  $('#zoom-out').onclick = () => atlas.step(0.625)
  $('#world').onclick = () => atlas.global()
  $('#reset-map').onclick = () => atlas.home()
  const toggleLayers = (show: boolean) => {
    $('#layers-menu').hidden = !show
    $('#layers').setAttribute('aria-expanded', String(show))
  }
  $('#layers').onclick = () => toggleLayers(!!$('#layers-menu').hidden)
  document.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('.layer-box')) toggleLayers(false)
  })
  $('#layers-menu').onchange = async () => {
    if (!cb('reports').checked && !cb('meteors').checked && !cb('launches').checked)
      cb('reports').checked = true
    if (!events.length && (cb('meteors').checked || cb('launches').checked)) {
      try {
        events = await (await import('./sky')).loadEvents()
      } catch {
        toast('Could not load comparison records')
        cb('meteors').checked = cb('launches').checked = false
        cb('reports').checked = true
      }
    }
    updateMap()
  }
  document.addEventListener('keydown', (e) => {
    if (modal.open || current !== 'explore') return
    if (e.key === 'Escape') {
      if (!$('#layers-menu').hidden) toggleLayers(false)
      else if (selected) hideDetail()
      else if (medium()) showSide(false)
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if (e.key === '/') {
      e.preventDefault()
      hideDetail()
      showSide()
      search.focus()
    }
    if (e.key === '+' || e.key === '=') atlas.step(1.6)
    if (e.key === '-') atlas.step(0.625)
  })
  restore()
}
start().catch((err) => {
  console.error(err)
  $('#loading').hidden = false
  $('#loading').innerHTML =
    'The archive could not open. <button onclick="location.reload()">Try again</button>'
})
