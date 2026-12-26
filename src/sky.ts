import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  Clock3,
  Compass,
  Crosshair,
  LockKeyhole,
  MapPin,
  Orbit,
  Rocket,
  Search,
  Sparkles,
  Telescope,
} from 'lucide'
import { $, all, data, esc, icon } from './ui'
import { dateText, type ObservationWindow } from './model'
import {
  calculateSky,
  citySearch,
  compareEvents,
  expandEvents,
  launchSource,
  localTime,
  meteorSource,
  normalized,
  timesFor,
  resolveWindow,
  skyMotion,
  type EventSnapshot,
  type Location,
  type PlaceSnapshot,
  type SkyEvent,
  type StarRow,
} from './sky-core'
import { drawChart } from './sky-chart'
import './sky.css'

type Preset = Omit<Location, 'zone'> & {
  zone?: string
  date: string
  time: string
  window?: ObservationWindow
  times?: string[]
  timeBasis?: string
  locationBasis?: string
}
type Sky = ReturnType<typeof calculateSky>
const example = {
  place: 'Cocoa Beach, Florida',
  lat: 28.3206,
  lon: -80.6092,
  zone: 'America/New_York',
  date: '2021-09-15',
  time: '20:05',
}

function lazy<T>(fn: () => Promise<T>) {
  let promise: Promise<T> | undefined
  return () =>
    (promise ??= fn().catch((error) => {
      promise = undefined
      throw error
    }))
}

const catalog = lazy(() => data<EventSnapshot>('data/sky-events.json'))
const starChart = lazy(() => data<{ stars: StarRow[] }>('data/sky-stars.json'))
const cityIndex = lazy(async () => {
  const index = await data<PlaceSnapshot>('data/sky-places.json')
  return { index, keys: index.cities.map(([name]) => normalized(name)) }
})
export const loadEvents = lazy(async (): Promise<SkyEvent[]> => expandEvents(await catalog()))

function link(url: string, text: string) {
  return `<a href="${esc(url)}" target="_blank" rel="noreferrer noopener">${esc(text)} ${icon(ArrowUpRight, 14)}</a>`
}

function skyForm() {
  return `
    <div class="sky-shell">
      <div class="sky-intro">
        <h1>What did I see?</h1>
        <p>Recreate the sky at the time and place of your sighting.</p>
      </div>
      <div class="sky-layout">
        <form class="sky-controls sky-panel" autocomplete="off">
          <div class="sky-toggle">
            <button type="button" data-mode="place" aria-pressed="true">${icon(MapPin, 16)} City</button>
            <button type="button" data-mode="coords" aria-pressed="false">${icon(Crosshair, 16)} Coordinates</button>
          </div>
          <div class="sky-pick">
            <label for="sky-city">City or town</label>
            <div class="sky-input-icon">${icon(Search, 17)}
              <input id="sky-city" placeholder="Find a place" type="search" role="combobox" aria-autocomplete="list" aria-controls="sky-options" aria-expanded="false" spellcheck="false" required>
            </div>
            <div id="sky-options" role="listbox" aria-label="Matching places" hidden></div>
          </div>
          <div class="sky-coords sky-pair" hidden>
            <label>Latitude<input type="number" step="any" min="-90" max="90" id="sky-lat" required></label>
            <label>Longitude<input type="number" step="any" min="-180" max="180" id="sky-lon" required></label>
          </div>
          <div class="sky-zone">
            <label for="sky-zone">Time zone</label>
            <div class="sky-select"><select id="sky-zone" required></select>${icon(ChevronDown, 15)}</div>
          </div>
          <div class="sky-field-title"><label for="sky-date">Local date and time</label>
            <button type="button" class="sky-now">${icon(Clock3, 14)} Now</button>
          </div>
          <div class="sky-pair">
            <input type="date" id="sky-date" min="1600-01-01" max="2200-12-31" required>
            <input aria-label="Local time" type="time" id="sky-time" required>
          </div>
          <div class="sky-end">
            <button type="button" aria-expanded="false" aria-controls="sky-end">+ Add an end time</button>
            <label hidden>End time<input id="sky-end" type="time" disabled required></label>
            <small hidden>An earlier end time means the following day.</small>
          </div>
          <label class="sky-fold" hidden>This time occurs twice. Choose the offset.
            <select id="sky-offset"></select>
          </label>
          <div role="alert" class="sky-error"></div>
          <button class="sky-submit" type="submit">${icon(Telescope, 18)} Reconstruct sky</button>
          <p class="sky-private">${icon(LockKeyhole, 14)} Your location stays in this browser.</p>
        </form>
        <section class="sky-output sky-panel" aria-label="Reconstructed sky"><div class="sky-playback" hidden></div><div class="sky-display"></div></section>
        <section class="sky-events sky-panel" aria-label="Events around this time"></section>
      </div>
      <footer class="sky-notes">
        <details><summary>Sources &amp; accuracy ${icon(ChevronDown, 15)}</summary>
          <p>${link('https://github.com/cosinekitty/astronomy', 'Astronomy Engine')} computes apparent positions at sea level. Map symbols are enlarged. Horizon, weather, daylight and glare can obscure objects. Historical time zones, especially before 1970, can be uncertain.</p>
          <p>Places from ${link('https://www.geonames.org/', 'GeoNames')} (city and time zone subset, ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}). Stars from David Nash’s ${link('https://github.com/astronexus/HYG-Database', 'HYG v4.0')} (rounded positions for stars of magnitude 5.5 and brighter, ${link('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}). Star positions omit proper motion.</p>
          <p>Launch data from ${link(launchSource, 'GCAT by Jonathan McDowell')} (timed orbital and deep space attempts, ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}). Fireball data from ${link(meteorSource, 'NASA/JPL CNEOS')} (government sensor detections with coordinates). Catalog times are shown to the minute. Launch sites and meteor positions alone cannot establish visibility.</p>
        </details>
        <div>Still unsure? ${link('https://nuforc.org/report-a-ufo/', 'File a report with NUFORC')}</div>
      </footer>
    </div>`
}

function renderPositions(sky: Sky) {
  return [...sky.positions]
    .sort((a, b) => b.altitude - a.altitude)
    .map((p) => {
      const direction = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(p.azimuth / 45) % 8]
      return `<div class="sky-body ${p.altitude > 0 ? '' : 'is-below'}">
      <span style="--body-color:${p.color}">${p.name}</span>
      <span>${Math.round(p.azimuth) % 360}° ${direction}</span>
      <span aria-label="${Math.abs(Math.round(p.altitude))} degrees ${p.altitude > 0 ? 'above' : 'below'} horizon">${icon(p.altitude > 0 ? ArrowUp : ArrowDown, 12)}${Math.abs(Math.round(p.altitude))}°</span>
    </div>`
    })
    .join('')
}

function possiblePlanet(sky: Sky) {
  if (!sky.brightest) return ''
  const { name, azimuth, altitude } = sky.brightest
  const compass = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']
  const direction = compass[Math.round(azimuth / 45) % 8]
  return `<div class="sky-tip">${icon(Sparkles, 17)}
    <p>A steady light toward the ${direction} could match <strong>${name}</strong>, ${Math.round(altitude)}° above the horizon.
    Step through time to see how its position changes.</p></div>`
}

async function compare(el: HTMLElement, location: Location, start: number, end: number) {
  el.innerHTML = '<p role="status">Checking local catalogs…</p>'
  try {
    const [events, file] = await Promise.all([loadEvents(), catalog()])
    const matches = compareEvents(events, location, start, end)
    const from = new Date(start - 3600000).toISOString().slice(0, 16)
    const to = new Date(end + 3600000).toISOString().slice(0, 16)
    const coverage = [
      { title: 'Launches', rows: file.launches },
      { title: 'Fireballs', rows: file.fireballs },
    ].map(({ title, rows }) => ({
      title,
      first: rows[0][0],
      last: rows[rows.length - 1][0],
      outside: to < rows[0][0] || from > rows[rows.length - 1][0],
    }))
    const outside = coverage.filter((c) => c.outside)
    const title = matches.length
      ? 'Nearby events'
      : outside.length === 2
        ? 'Outside catalog dates'
        : 'No nearby events on record'
    const status =
      outside.length === 2
        ? 'The sky calculation still works. Neither catalog covers this time.'
        : start === end
          ? 'Within 1 hour and 1,500 km of your observation. Both catalogs have gaps.'
          : 'Checked the full window plus one hour on either side, within 1,500 km. Both catalogs have gaps.'
    el.innerHTML = `<div class="sky-events-top"><div>
        <h2>${title}</h2><p>${status}</p>
      </div><span>Updated ${dateText(file.updated, true)}</span></div>
      ${matches
        .map((ev) => {
          const diff = Math.abs(Math.round(ev.minutes))
          const offset = ev.inside
            ? start === end
              ? 'Same minute'
              : 'Inside window'
            : diff + ' min ' + (ev.minutes < 0 ? 'earlier' : 'later')
          const eventLabel = ev.type === 'Launch' ? 'launch site' : 'peak brightness'
          return `<article class="sky-event">
          <div class="sky-event-icon">${icon(ev.type === 'Launch' ? Rocket : Sparkles, 20)}</div>
          <div><h3>${esc(ev.name)}</h3>
            <p>${offset} · ${localTime(Date.parse(ev.date + 'T' + ev.time + ':00Z'), location.zone).time} local · ${Math.round(ev.km).toLocaleString('en-US')} km to ${eventLabel} · ${dateText(ev.date, true)} ${ev.time} UTC</p>
          </div>${link(ev.url, ev.type === 'Launch' ? 'GCAT' : 'NASA')}
        </article>`
        })
        .join('')}
      ${matches.length ? '<p>These events occurred around the same time. Their visibility depends on distance, direction and conditions.</p>' : ''}
      <div class="sky-range">${coverage.map((c) => `<span class="${c.outside ? 'out' : ''}">${c.title} · ${dateText(c.first.slice(0, 10), true)} – ${dateText(c.last.slice(0, 10), true)} UTC${c.outside ? ' · outside range' : ''}</span>`).join('')}</div>`
  } catch {
    el.innerHTML =
      '<p role="alert">Event records unavailable. The sky calculation still works. Try reconstructing again to retry.</p>'
  }
}

export function mountSky(el: HTMLElement, preset?: Preset) {
  el.innerHTML = skyForm()
  const form = $<HTMLFormElement>('form', el)
  const input = (name: string) => $<HTMLInputElement>('#sky-' + name, el)
  const city = input('city'),
    date = input('date'),
    time = input('time'),
    end = input('end'),
    lat = input('lat'),
    lon = input('lon')
  const zone = $<HTMLSelectElement>('#sky-zone', el)
  const fold = $<HTMLSelectElement>('#sky-offset', el)
  const error = $('.sky-error', el),
    options = $('#sky-options', el)
  const output = $('.sky-display', el),
    playback = $('.sky-playback', el),
    events = $('.sky-events', el)
  let manual = false
  const initial = preset ?? example
  let selected: Location | undefined = { ...initial, zone: initial.zone ?? '' }
  let choices: Location[] = []
  let active = -1

  const zoneIds = new Set(['UTC', ...Intl.supportedValuesOf('timeZone')])
  zone.add(new Option('Select a time zone', ''))
  for (const name of zoneIds) zone.add(new Option(name.replaceAll('_', ' '), name))

  function setZone(name: string) {
    if (name && !zoneIds.has(name)) {
      zoneIds.add(name)
      zone.add(new Option(name.replaceAll('_', ' '), name))
    }
    zone.value = name
  }

  function choose(value: Location) {
    selected = value
    city.value = value.place
    setZone(value.zone)
    lat.value = String(value.lat)
    lon.value = String(value.lon)
    closeChoices()
    resetFold()
  }

  function setMode(coords: boolean) {
    manual = coords
    $('.sky-pick', form).hidden = city.disabled = manual
    $('.sky-coords', form).hidden = lat.disabled = lon.disabled = !manual
    for (const control of all('[data-mode]', form)) {
      control.setAttribute('aria-pressed', String((control.dataset.mode === 'coords') === coords))
    }
    if (!manual && selected) choose(selected)
    closeChoices()
    resetFold()
  }

  function resetFold() {
    for (const button of all<HTMLButtonElement>('[data-min]', output)) button.disabled = true
    playback.hidden = true
    $('.sky-output', el).querySelector('.sky-motion')?.remove()
    error.textContent = ''
    fold.parentElement!.hidden = true
    fold.required = false
    fold.replaceChildren()
  }

  function closeChoices() {
    active = -1
    choices = []
    options.hidden = true
    city.setAttribute('aria-expanded', 'false')
    city.removeAttribute('aria-activedescendant')
  }

  function changeChoice(index: number) {
    active = index
    for (const [i, child] of Array.from(options.children).entries()) {
      child.setAttribute('aria-selected', String(i === index))
      if (i === index) {
        city.setAttribute('aria-activedescendant', child.id)
        child.scrollIntoView({ block: 'nearest' })
      }
    }
  }

  async function search() {
    const q = city.value.trim()
    closeChoices()
    selected = undefined
    if (!q) return
    options.hidden = false
    city.setAttribute('aria-expanded', 'true')
    options.textContent = 'Searching places…'
    try {
      const { index, keys } = await cityIndex()
      if (city.value.trim() !== q || options.hidden) return
      choices = citySearch(index, keys, q)
      if (!choices.length) {
        options.textContent = 'No match. Try a larger town or coordinates.'
        return
      }
      options.innerHTML = choices
        .map(
          (p, i) => `<div role="option" id="sky-place-${i}" aria-selected="false">${esc(p.place)}</div>`,
        )
        .join('')
      Array.from(options.children).forEach((node, i) => {
        node.addEventListener('mousedown', (e) => e.preventDefault())
        node.addEventListener('click', () => {
          if (choices[i]) choose(choices[i])
        })
      })
    } catch {
      options.textContent = 'Cities unavailable. Use coordinates instead.'
    }
  }

  function showEnd(active: boolean) {
    $('label[for="sky-date"]', form).textContent = active
      ? 'Local start date and time'
      : 'Local date and time'
    end.disabled = end.parentElement!.hidden = $('.sky-end small', form).hidden = !active
    const toggle = $('.sky-end button', form)
    toggle.setAttribute('aria-expanded', String(active))
    toggle.textContent = active ? '− Remove end time' : '+ Add an end time'
    resetFold()
  }
  $('.sky-end button', form).onclick = () => {
    showEnd(end.disabled)
    if (!end.disabled) end.focus()
  }

  function reconstruct(move = false, occurrence?: number) {
    if (!manual && !selected && choices.length) choose(choices[Math.max(0, active)])
    if (!form.reportValidity()) return
    if (!manual && !selected) {
      error.textContent = 'Choose a place from the search results.'
      city.focus()
      return
    }
    const location: Location = {
      place: manual ? `${lat.value}°, ${lon.value}°` : city.value,
      lat: Number(lat.value),
      lon: Number(lon.value),
      zone: zone.value,
    }
    try {
      const sameReport =
        preset &&
        !manual &&
        city.value === preset.place &&
        zone.value === preset.zone &&
        date.value === preset.date
      const reported =
        sameReport &&
        preset.window?.start === time.value &&
        preset.window?.end === end.value &&
        !end.disabled
          ? preset.window
          : undefined
      const separate =
        sameReport && end.disabled && preset.times?.includes(time.value) ? preset.times : undefined
      const span = end.disabled
        ? undefined
        : resolveWindow(date.value, time.value, end.value, location.zone, reported?.anchor)
      const times = timesFor(date.value, time.value, location.zone)
      if (!times.length) {
        error.textContent = 'Clocks skipped this local time. Choose an earlier or later time.'
        return
      }
      if (times.length > 1 && !fold.value) {
        fold.parentElement!.hidden = false
        fold.required = true
        fold.add(new Option('Select an occurrence', ''))
        times.forEach((t, i) =>
          fold.add(new Option((i ? 'Second' : 'First') + ' · UTC' + t.offset, String(i))),
        )
        if (occurrence === undefined) {
          fold.focus()
          return
        }
        fold.value = String(occurrence)
      }
      const initialMoment = span?.focus ?? times[Number(fold.value)]
      const step = span ? 1 : 30
      const sliderMarkup = span
        ? `
         <div class="sky-window-heading"><strong>${reported ? (reported.kind === 'observed' ? 'Reported' : 'Estimated') : 'Selected'} window</strong>
         <span>${span.duration} min</span></div>
         <input type="range" aria-label="Observation minute" min="0" max="${span.duration}" step="1">
         <div class="sky-jumps"><button data-jump="0">${time.value}</button>
         ${reported?.anchor ? `<button data-jump="${span.from.until(span.focus).total('minutes')}">${esc(reported.label ?? 'Evidence')} · ${reported.anchor}</button>` : ''}
         <button data-jump="${span.duration}">${end.value}${end.value < time.value ? ' +1d' : ''}</button></div>`
        : ''
      const splitMarkup = separate
        ? `<div class="sky-split">Separate sightings ${separate.map((t) => `<button data-clock="${t}" aria-pressed="${time.value === t}">${t}</button>`).join('')}</div>`
        : ''
      const explanation =
        sameReport && (reported || separate || (end.disabled && preset.time === time.value))
          ? preset.timeBasis
          : ''
      playback.innerHTML =
        sliderMarkup +
        splitMarkup +
        (explanation ? `<p>${esc(explanation)}</p>` : '') +
        (sameReport && preset.locationBasis ? `<p>${esc(preset.locationBasis)}</p>` : '')
      playback.hidden = !playback.innerHTML
      const slider = playback.querySelector<HTMLInputElement>('input')
      if (span && slider) {
        slider.oninput = () => renderMoment(span.from.add({ minutes: Number(slider.value) }))
        for (const b of all('[data-jump]', playback))
          b.onclick = () => renderMoment(span.from.add({ minutes: Number(b.dataset.jump) }))
      }
      for (const b of all('[data-clock]', playback))
        b.onclick = () => {
          time.value = b.dataset.clock!
          resetFold()
          reconstruct()
          $(`[data-clock="${time.value}"]`, playback).focus({ preventScroll: true })
        }
      function renderMoment(moment: typeof initialMoment) {
        const currentDate = moment.toPlainDate().toString()
        const currentClock = moment.toPlainTime().toString({ smallestUnit: 'minute' })
        if (span && slider) {
          slider.value = String(span.from.until(moment).total('minutes'))
          slider.setAttribute(
            'aria-valuetext',
            currentDate + ' ' + currentClock + ' UTC' + moment.offset,
          )
          for (const b of all('[data-jump]', playback))
            b.setAttribute('aria-pressed', String(slider.value === b.dataset.jump))
        }
        const instant = new Date(moment.epochMilliseconds)
        const sky = calculateSky(location, instant)
        const isExample =
          !span &&
          !preset &&
          city.value === example.place &&
          !manual &&
          date.value === example.date &&
          time.value === example.time &&
          zone.value === example.zone
        error.textContent = ''
        output.innerHTML = `
        <div class="sky-output-top">
          <div aria-live="polite">
            <h2>${esc(location.place)}${isExample ? ' <span class="sky-example">Example</span>' : ''}</h2>
            <p>${dateText(currentDate)} · ${esc(currentClock)} <span>UTC${moment.offset}</span></p>
          </div>
          <div class="sky-step">
            <button type="button" data-min="-${step}" aria-label="Back ${step} min${span ? 'ute' : 'utes'}" ${span && moment.equals(span.from) ? 'disabled' : ''}>${icon(ArrowLeft, 16)}</button>
            <span>${step} min</span>
            <button type="button" data-min="${step}" aria-label="Forward ${step} min${span ? 'ute' : 'utes'}" ${span && moment.equals(span.to) ? 'disabled' : ''}>${icon(ArrowRight, 16)}</button>
          </div>
        </div>
        <div class="sky-viz">
          <canvas role="img" aria-label="Overhead sky, north up and east left. Positions listed alongside." width="560" height="560"></canvas>
          <div class="sky-legend">
            <h3>${icon(Compass, 17)} ${sky.light} sky</h3>
            <div class="sky-body sky-key"><span>Object</span><span>Bearing</span><span>Height</span></div>
            ${renderPositions(sky)}
            <p>Look up facing north. The outer ring is the horizon. The center is directly overhead.</p>
            <p>↓ Below horizon${sky.light === 'Night' ? '' : ' · Daylight can hide faint objects.'}</p>
          </div>
        </div>
        ${possiblePlanet(sky)}`
        const canvas = $<HTMLCanvasElement>('canvas', output)
        drawChart(canvas, sky, instant, [])
        void starChart()
          .then((file) => drawChart(canvas, sky, instant, file.stars))
          .catch(() => {
            $('.sky-legend', output).insertAdjacentHTML('beforeend', '<p>Star catalog unavailable.</p>')
          })
        for (const button of all('[data-min]', output)) {
          button.onclick = () => {
            const next = moment.add({ minutes: Number(button.dataset.min) })
            if (span) renderMoment(next)
            else {
              resetFold()
              date.value = next.toPlainDate().toString()
              time.value = next.toPlainTime().toString({ smallestUnit: 'minute' })
              const choices = timesFor(date.value, time.value, location.zone)
              reconstruct(false, choices[0]?.equals(next) ? 0 : 1)
            }
            $<HTMLButtonElement>(`[data-min="${button.dataset.min}"]`, output)?.focus({
              preventScroll: true,
            })
          }
        }
      }
      renderMoment(initialMoment)
      output.parentElement!.querySelector('.sky-motion')?.remove()
      if (span) {
        const panel = document.createElement('details')
        panel.className = 'sky-motion'
        panel.innerHTML = '<summary>Compare altitudes across the window</summary>'
        panel.ontoggle = () => {
          if (!panel.open || panel.querySelector('table')) return
          const { step, bodies } = skyMotion(location, span)
          panel.insertAdjacentHTML(
            'beforeend',
            `<table><thead><tr><th>Body</th><th>${time.value}</th><th>High</th><th>${end.value}</th></tr></thead>
            <tbody>${bodies.map((b) => `<tr><th>${b.name}</th>${[b.start, b.highest, b.end].map((n) => `<td>${n.toFixed(1)}°</td>`).join('')}</tr>`).join('')}</tbody></table>
            <p>Degrees above the horizon, sampled every ${step === 1 ? 'minute' : step + ' minutes'} including both endpoints. High shows the greatest sampled altitude. Negative values are below the horizon.</p>`,
          )
        }
        output.after(panel)
      }
      const comparison = document.createElement('div')
      events.replaceChildren(comparison)
      void compare(
        comparison,
        location,
        (span?.from ?? initialMoment).epochMilliseconds,
        (span?.to ?? initialMoment).epochMilliseconds,
      )
      events.hidden = false
      if (move && matchMedia('(max-width: 980px)').matches)
        output.parentElement!.scrollIntoView({ block: 'start' })
    } catch (err) {
      if (err instanceof RangeError) {
        error.textContent = err.message
        return
      }
      error.textContent = 'Check your location, date, local time and time zone.'
      console.error(err)
    }
  }

  city.onfocus = () => {
    city.select()
    if (!selected) void search()
  }
  city.oninput = () => void search()
  city.onblur = () => setTimeout(closeChoices, 120)
  city.onkeydown = (e) => {
    if (e.key === 'Escape') closeChoices()
    if (!choices.length) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      changeChoice(
        active < 0 && e.key === 'ArrowUp'
          ? choices.length - 1
          : (active + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length,
      )
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      choose(choices[Math.max(0, active)])
    }
  }
  for (const control of all('[data-mode]', form))
    control.onclick = () => setMode(control.dataset.mode === 'coords')
  for (const control of [lat, lon, date, time, end, city, zone])
    control.addEventListener('input', resetFold)
  $('.sky-now', form).onclick = () => {
    if (!zone.value) {
      zone.reportValidity()
      return
    }
    showEnd(false)
    const now = localTime(Date.now(), zone.value)
    date.value = now.date
    time.value = now.time
    resetFold()
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    reconstruct(true)
  }

  choose(selected)
  setMode(!initial.zone)
  date.value = initial.date
  time.value = preset?.window?.start ?? initial.time
  if (preset?.window) {
    end.value = preset.window.end
    showEnd(true)
  }
  output.innerHTML = `<div class="sky-missing">${icon(Orbit, 40)}<p>Select a time zone to reconstruct this sky.</p></div>`
  events.hidden = true
  if (initial.zone) reconstruct(!!preset)
}
